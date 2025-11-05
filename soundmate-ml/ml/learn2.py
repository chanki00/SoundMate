# -*- coding: utf-8 -*-
import os, json, csv, datetime, time, random
from pathlib import Path
from typing import Optional, Tuple, List

import numpy as np
import librosa
import tensorflow as tf
import tensorflow_hub as hub
import json
import datetime
import pytz
from tensorflow.keras import layers, models, regularizers, optimizers, losses
from tensorflow.keras.callbacks import CSVLogger, EarlyStopping, ReduceLROnPlateau, ModelCheckpoint

# 로그 소음 줄이기 (필요시)
os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

# tqdm (선택) : 없으면 진행바 없이 동작
try:
    from tqdm import tqdm
except Exception:
    tqdm = None
os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")

# ==============================
# 0) 전역 설정
# ==============================
ROOT = Path("/data/DL_data")   # DL_data 절대경로 루트
SR   = 16000
MODEL_URL = "https://tfhub.dev/google/yamnet/1"

# 데이터 처리/학습 하이퍼파라미터
USE_FIELD   = "labelText"   # 또는 "category"
MIN_DUR     = 0.50
MAX_DUR     = 5.00
EPOCHS      = 40
BATCH       = 64
SEED        = 42

# 임베딩/증강 옵션
USE_MEAN_STD   = True  # True면 mean+std(2048), False면 mean only(1024)
AUGMENT        = True  # Training에만 적용
AUG_PER_SEG    = 2     # 세그먼트당 증강본 추가 개수 (0이면 미적용)
AUG_PROB       = 0.8   # 각 증강 시도 확률
USE_CLASS_WEIGHT = True  # 라벨 불균형 보정

CONFIG = {
    "USE_FIELD": USE_FIELD,
    "MIN_DUR": MIN_DUR,
    "MAX_DUR": MAX_DUR,
    "EPOCHS": EPOCHS,
    "BATCH": BATCH,
    "SEED": SEED,
    "USE_MEAN_STD": USE_MEAN_STD,
    "AUGMENT": AUGMENT,
    "AUG_PER_SEG": AUG_PER_SEG,
    "AUG_PROB": AUG_PROB,
    "USE_CLASS_WEIGHT": USE_CLASS_WEIGHT,
}

# TensorFlow 설정
tf.random.set_seed(SEED)
np.random.seed(SEED)

# GPU 메모리 동적할당(안정성↑) - 병행 작업/서비스 계획 있으면 유지 권장
physical_devices = tf.config.list_physical_devices('GPU')
if physical_devices:
    try:
        for device in physical_devices:
            tf.config.experimental.set_memory_growth(device, True)
    except:
        pass

# ==============================
# 경로 유틸
# ==============================
def split_paths(split: str) -> Tuple[Path, Path, str, str]:
    """
    split: "Training" 또는 "Validation"
    각 폴더들의 경로 반환: (RAW_ROOT, LABEL_ROOT, label_prefix, source_prefix)
    ex) (
        "/data/DL_data/Training/01.source",
        "/data/DL_data/Training/02.labeling",
        "TL_",
        "TS_"
        )
    """
    base = ROOT / split
    raw_root   = base / "01.source"
    label_root = base / "02.labeling"
    if split == "Training":
        return raw_root, label_root, "TL_", "TS_"
    else:
        return raw_root, label_root, "VL_", "VS_"

# ==============================
# JSON → WAV 매칭
# ==============================
def json_to_wav_path(json_path: Path, label_root: Path, raw_root: Path,
                     expected_label_prefix: str, source_prefix: str):
    """
    json 파일과 wav 파일 매칭 -> 확장자를 제외한 파일명이 동일해야 함 ex) N-10_220825_A_1_a_00686.json == N-10_220825_A_1_a_00686.wav
    접두사 변경 및 접미사 제거 ex) TL_A.층간소음_1_label  →  TS_A.층간소음_1
    """

    # json 파일이 실제 label 폴더 아래에 있는지 확인
    try:
        rel = json_path.relative_to(label_root)
    except Exception:
        return None, "skip", "not_under_label_root"

    parts = list(rel.parts)
    if len(parts) < 2:
        return None, "skip", "unexpected_label_path"

    label_dir = parts[-2]           # 예: TL_A..._label / VL_A..._label
    base_stem = json_path.stem      # 예: N-10_220825_A_1_a_00686

    if not label_dir.startswith(expected_label_prefix) or not label_dir.endswith("_label"):
        return None, "skip", f"bad_label_dir:{label_dir}"

    # 접두사 변경 및 접미사 제거
    source_dir_name = label_dir.replace(expected_label_prefix, source_prefix, 1)
    source_dir_name = source_dir_name[:-6]  # "_label" 제거

    # json 파일 이름과 같은 wav 파일 찾기
    cand = raw_root / source_dir_name / f"{base_stem}.wav"
    if cand.exists():
        return cand, "exact", "ok"

    # wav 외 확장자도 체크
    for ext in [".flac", ".mp3", ".m4a", ".ogg", ".WAV", ".wav"]:
        p = raw_root / source_dir_name / f"{base_stem}{ext}"
        if p.exists():
            return p, "base+ext", f"found_{ext}"

    # 일치하는 wav 파일 없을 경우 로그 찍고 스킵
    wavs = sorted((raw_root / source_dir_name).glob("*.wav"))
    if wavs:
        return None, "fallback_skip", f"found_but_skipped_{wavs[0].name}"

    return None, "miss", "no_wav_in_dir"

# ==============================
# 오디오/세그먼트 유틸 + 증강
# ==============================
def load_audio_16k(path: Path) -> np.ndarray:
    """
    YAMNet 규격에 맞춰 16kHz 모노로 로드
    """
    y, _ = librosa.load(str(path), sr=SR, mono=True)
    return y.astype(np.float32)

def slice_wave(y: np.ndarray, st: float, ed: float) -> Optional[np.ndarray]:
    """
    json에 적힌 startTime, endTime을 기준으로 오디오 자르기
    MIN_DUR, MAX_DUR 범위 초과시 자르기 -> 너무 길면 노이즈를 학습할 수 있음
    """
    dur = float(ed - st)
    if dur < MIN_DUR:
        return None
    if dur > MAX_DUR:
        ed = st + MAX_DUR
    i0 = max(0, int(st * SR))
    i1 = min(len(y), int(ed * SR))
    if i1 <= i0:
        return None
    return y[i0:i1]

def db2lin(db):
    return 10 ** (db / 20.0)

def rand_time_shift(seg, max_ratio=0.05):
    max_shift = int(len(seg) * max_ratio)
    if max_shift <= 0: return seg
    shift = np.random.randint(-max_shift, max_shift+1)
    return np.roll(seg, shift)

def rand_gain(seg, db_range=(-6, 6)):
    gain = db2lin(np.random.uniform(*db_range))
    out = seg * gain
    m = np.max(np.abs(out)) + 1e-9
    if m > 1.0: out = out / m
    return out

def rand_noise(seg, snr_db_range=(15, 30)):
    p_sig = np.mean(seg**2) + 1e-12
    snr_db = np.random.uniform(*snr_db_range)
    p_noise = p_sig / db2lin(snr_db)
    noise = np.random.normal(0, np.sqrt(p_noise), size=seg.shape)
    out = seg + noise
    m = np.max(np.abs(out)) + 1e-9
    if m > 1.0: out = out / m
    return out

def rand_time_stretch(seg, rate_range=(0.94, 1.06)):
    rate = np.random.uniform(*rate_range)
    # librosa 0.11.0 이상에서는 rate을 keyword 인자로 전달해야 함
    y = librosa.effects.time_stretch(y=seg, rate=rate)

    # 길이 맞춰주기 (길이가 달라질 수 있음)
    if len(y) > len(seg):
        start = (len(y) - len(seg)) // 2
        y = y[start:start + len(seg)]
    elif len(y) < len(seg):
        pad = len(seg) - len(y)
        y = np.pad(y, (pad // 2, pad - pad // 2))
    return y.astype(np.float32)

def rand_pitch_shift(seg, sr=SR, steps_range=(-0.8, 0.8)):
    steps = np.random.uniform(*steps_range)
    return librosa.effects.pitch_shift(seg, sr=sr, n_steps=steps).astype(np.float32)

def random_augment(seg, prob=AUG_PROB):
    """여러 증강을 1~3개 조합 적용(확률적으로 생략)"""
    if np.random.rand() > prob:
        return seg
    ops = [
        lambda x: rand_time_shift(x, max_ratio=0.05),
        lambda x: rand_gain(x, (-6, 6)),
        lambda x: rand_noise(x, (15, 30)),
    ]
    # 약한 템포/피치 조합은 확률적으로 추가
    if np.random.rand() < 0.5:
        ops.append(lambda x: rand_time_stretch(x, (0.94, 1.06)))
    if np.random.rand() < 0.5:
        ops.append(lambda x: rand_pitch_shift(x, sr=SR, steps_range=(-0.8, 0.8)))

    k = np.random.randint(1, min(4, len(ops)+1))
    for op in random.sample(ops, k=k):
        seg = op(seg)
    return seg

# ==============================
# split별 임베딩 수집
# ==============================
def collect_segments_for_split(split: str):
    """
    학습을위한 데이터셋 전처리
    json 파일에 따라 오디오 임베딩 벡터(1024) 생성 및 라벨 매핑
    """

    raw_root, label_root, label_prefix, source_prefix = split_paths(split)
    print(f"[dbg] {split} RAW_ROOT   = {raw_root} (exists={raw_root.exists()})")
    print(f"[dbg] {split} LABEL_ROOT = {label_root} (exists={label_root.exists()})")

    json_files = sorted(label_root.rglob("*.json")) + sorted(label_root.rglob("*.JSON"))
    assert json_files, f"{split}: 라벨 JSON이 없습니다: {label_root}"

    yamnet = hub.load(MODEL_URL)

    def to_embed(seg: np.ndarray) -> np.ndarray:
        # YAMNet 출력: (scores, embeddings, spectrogram)
        _, embeds, _ = yamnet(tf.convert_to_tensor(seg, tf.float32))  # (T, 1024)
        if USE_MEAN_STD:
            m = tf.reduce_mean(embeds, axis=0)
            s = tf.math.reduce_std(embeds, axis=0)
            return tf.concat([m, s], axis=0).numpy()  # (2048,)
        else:
            return tf.reduce_mean(embeds, axis=0).numpy()  # (1024,)

    X, y_names = [], [] # X: 오디오 임베딩 벡터 데이터, y_names: 각 벡터의 라벨 이름
    log_rows: List[List[str]] = []  # log_rows: 로그 데이터

    iterator = json_files
    if tqdm is not None:
        iterator = tqdm(json_files, desc=f"{split} JSON", unit="json")

    seg_count = 0
    for jf in iterator:
        wav_path, match_status, reason = json_to_wav_path(
            jf, label_root, raw_root, label_prefix, source_prefix
        )
        if wav_path is None or not wav_path.exists():
            log_rows.append([str(jf), "", match_status, reason, "", "", ""])
            continue

        # 오디오 로드
        try:
            y = load_audio_16k(wav_path)
        except Exception as e:
            log_rows.append([str(jf), str(wav_path), "skip", f"audio_load_fail:{e}", "", "", ""])
            continue

        # JSON 파싱
        try:
            data = json.loads(Path(jf).read_text(encoding="utf-8"))
        except Exception as e:
            log_rows.append([str(jf), str(wav_path), "skip", f"json_load_fail:{e}", "", "", ""])
            continue

        # json 파일의 annotation 부분 추출
        anns = data.get("annotation", [])
        if not anns:
            log_rows.append([str(jf), str(wav_path), "skip", "no_annotation", "", "", ""])
            continue

        used_cnt = 0
        for it in anns:
            label = it.get(USE_FIELD, None)
            st = float(it.get("startTime", 0.0))
            ed = float(it.get("endTime", 0.0))
            if label is None:
                continue

            seg = slice_wave(y, st, ed)
            if seg is None:
                log_rows.append([str(jf), str(wav_path), "skip_seg", "length_filter", label, f"{st}", f"{ed}"])
                continue

            # 오디오 임베딩 벡터 생성
            emb = to_embed(seg)
            X.append(emb); y_names.append(label); used_cnt += 1; seg_count += 1

            # Training일 때만 증강 추가
            if split == "Training" and AUGMENT and AUG_PER_SEG > 0:
                for _ in range(AUG_PER_SEG):
                    seg_aug = random_augment(seg, prob=AUG_PROB)
                    emb_aug = to_embed(seg_aug)
                    X.append(emb_aug); y_names.append(label); seg_count += 1

        log_rows.append([str(jf), str(wav_path), match_status, reason, f"used={used_cnt}", "", ""])

    X = np.stack(X) if len(X) > 0 else np.zeros((0, 2048 if USE_MEAN_STD else 1024), dtype=np.float32)
    return X, y_names, log_rows

# ==============================
# 학습 (Training + Validation 분리)
# ==============================
def train():
    # 버전 디렉터리
    KST = pytz.timezone('Asia/Seoul')
    run_id = datetime.datetime.now(KST).strftime("%Y%m%d_%H%M%S")
    out = Path("saved_model") / run_id
    out.mkdir(parents=True, exist_ok=True)

    with open(out / "config.json", "w", encoding="utf-8") as f:
        json.dump(CONFIG, f, indent=4, ensure_ascii=False)

    print("GPU 사용 가능 여부:", tf.config.list_physical_devices('GPU'))
    print("[+] 수집/전처리 시작…")

    # 수집
    X_tr, ynames_tr, log_tr = collect_segments_for_split("Training")
    print(f"[+] (Training) 세그먼트 수: {len(X_tr)}")

    X_val, ynames_val, log_val = collect_segments_for_split("Validation")
    print(f"[+] (Validation) 세그먼트 수: {len(X_val)}")

    # 라벨 인덱스 (Training 기준)
    labels = sorted(set(ynames_tr))
    lab2id = {n: i for i, n in enumerate(labels)}
    y_tr = np.array([lab2id[n] for n in ynames_tr], dtype=np.int64)

    # Validation 라벨 정리 (훈련에 없는 라벨은 스킵)
    X_val_kept, y_val_kept, skipped_val = [], [], 0
    for n, emb in zip(ynames_val, X_val):
        if n in lab2id:
            X_val_kept.append(emb)
            y_val_kept.append(lab2id[n])
        else:
            skipped_val += 1

    X_val = np.stack(X_val_kept) if len(X_val_kept) > 0 else np.zeros_like(X_tr[:0])
    y_val = np.array(y_val_kept, dtype=np.int64)

    print(f"[+] 클래스({len(labels)}): {labels}")
    print(f"[+] 임베딩 shape: train={X_tr.shape}, val={X_val.shape}, (val_skipped={skipped_val})")

    # 로그 저장
    with open(out / "train_match_log.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(["json_path", "wav_path", "match_status", "reason", "note", "seg_start", "seg_end"]); w.writerows(log_tr)
    with open(out / "val_match_log.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(["json_path", "wav_path", "match_status", "reason", "note", "seg_start", "seg_end"]); w.writerows(log_val)
    with open(out / "labels.txt", "w", encoding="utf-8") as f:
        for i, n in enumerate(labels):
            f.write(f"{i}\t{n}\n")

    # 빈 데이터 방지
    if X_tr.shape[0] == 0 or X_val.shape[0] == 0:
        print("[!] 학습/검증 샘플이 부족합니다. 매칭 로그를 확인하세요.")
        return

    input_dim = X_tr.shape[1]

    # 모델 정의 (정규화 강화 + Dropout + L2)
    inp = layers.Input(shape=(input_dim,))
    x = layers.BatchNormalization()(inp)
    x = layers.Dense(256, activation="relu",
                     kernel_regularizer=regularizers.l2(1e-4))(x)
    x = layers.Dropout(0.4)(x)
    x = layers.BatchNormalization()(x)
    x = layers.Dense(128, activation="relu",
                     kernel_regularizer=regularizers.l2(1e-4))(x)
    x = layers.Dropout(0.4)(x)
    outp = layers.Dense(len(labels), activation="softmax")(x)
    model = models.Model(inp, outp)

    opt = optimizers.Adam(learning_rate=3e-4)
    model.compile(optimizer=opt, loss="sparse_categorical_crossentropy", metrics=["accuracy"])

    # 클래스 가중치 (선택)
    class_weight = None
    if USE_CLASS_WEIGHT:
        from collections import Counter
        counts = Counter(ynames_tr)
        total = sum(counts.values())
        class_weight = { lab2id[k]: total/(len(counts)*v) for k, v in counts.items() }

    # 콜백
    csv_logger = CSVLogger(str(out / "train_log.csv"), append=False)
    ckpt_path = out / "best_val_loss.h5"
    callbacks = [
        ModelCheckpoint(str(ckpt_path), monitor="val_loss", save_best_only=True, verbose=1),
        EarlyStopping(monitor="val_loss", patience=3, restore_best_weights=True, verbose=1),
        ReduceLROnPlateau(monitor="val_loss", factor=0.5, patience=2, min_lr=1e-6, verbose=1),
        csv_logger,
    ]

    # 학습
    hist = model.fit(
        X_tr, y_tr,
        batch_size=BATCH,
        epochs=EPOCHS,
        validation_data=(X_val, y_val),
        class_weight=class_weight,
        callbacks=callbacks,
        verbose=1
    )

    # 최종 모델 저장
    final_path = out / "yamnet_head_segment.h5"
    model.save(final_path)

    print("[+] 저장 완료:")
    print("   -", final_path)
    print("   -", out / "best_val_loss.h5") # 마지막 epoch 기준
    print("   -", out / "labels.txt")       # 가장 좋은 val_loss 가중치
    print("   -", out / "train_log.csv")
    print("   -", out / "train_match_log.csv")
    print("   -", out / "val_match_log.csv")
    print("   -", out / "config.json")

if __name__ == "__main__":
    train()
