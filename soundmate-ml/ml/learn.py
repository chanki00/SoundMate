import os, json, csv, datetime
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

os.environ.setdefault("TF_CPP_MIN_LOG_LEVEL", "2")
try:
    from tqdm import tqdm
except Exception:
    tqdm = None

# ==============================
# 0) 경로/하이퍼파라미터
# ==============================
ROOT = Path("/data/DL_data")
SR   = 16000    # Sampling Rate -> YAMNet 모델에 맞춤
MODEL_URL  = "https://tfhub.dev/google/yamnet/1"

USE_FIELD  = "labelText"
MIN_DUR    = 0.50   # 최소 길이
MAX_DUR    = 5.00   # 최대 길이
EPOCHS     = 40
BATCH      = 64
SEED       = 42

CONFIG = {
    "USE_FIELD": USE_FIELD,
    "MIN_DUR": MIN_DUR,
    "MAX_DUR": MAX_DUR,
    "EPOCHS": EPOCHS,
    "BATCH": BATCH,
    "SEED": SEED
}
tf.random.set_seed(SEED)    # 텐서플로우 내부 연산에서 쓰이는 값 고정
np.random.seed(SEED)    # numpy에서 사용하는 난수 순서 고정

# ==============================
# 공통: split별 폴더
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
# 1) JSON → WAV 매칭 (split별)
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

    label_dir  = parts[-2]         # 예: TL_A...._label / VL_A...._label
    base_stem  = json_path.stem    # 예: N-10_220825_A_1_a_00686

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
# 2) 오디오/세그먼트 유틸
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

# ==============================
# 3) split별: JSON 구간 → YAMNet 임베딩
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
        # YAMNet: (scores, embeddings, spectrogram)
        _, embeds, _ = yamnet(tf.convert_to_tensor(seg, tf.float32))
        return tf.reduce_mean(embeds, axis=0).numpy()  # (1024,)

    X, y_names = [], [] # X: 오디오 임베딩 벡터 데이터, y_names: 각 벡터의 라벨 이름
    log_rows: List[List[str]] = [] # log_rows: 로그 데이터

    iterator = json_files
    if tqdm is not None:
        iterator = tqdm(json_files, desc=f"{split} JSON", unit="json")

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
            X.append(emb)
            y_names.append(label)
            used_cnt += 1

        log_rows.append([str(jf), str(wav_path), match_status, reason, f"used={used_cnt}", "", ""])

    X = np.stack(X) if len(X) > 0 else np.zeros((0, 1024), dtype=np.float32)
    return X, y_names, log_rows

# ==============================
# 4) 학습 (Training + Validation 분리)
# ==============================
def train():
    # 버전 디렉터리 생성 (날짜-시간)
    KST = pytz.timezone('Asia/Seoul')
    run_id = datetime.datetime.now(KST).strftime("%Y%m%d_%H%M%S")
    out = Path("saved_model_normal") / run_id
    out.mkdir(parents=True, exist_ok=True)

    with open(out / "config.json", "w", encoding="utf-8") as f:
        json.dump(CONFIG, f, indent=4, ensure_ascii=False)

    print("GPU 사용 가능 여부:", tf.config.list_physical_devices('GPU'))
    print("[+] 수집/전처리 시작…")

    # 임베딩 수집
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
    X_val = np.stack(X_val_kept) if len(X_val_kept) > 0 else np.zeros((0, 1024), dtype=np.float32)
    y_val = np.array(y_val_kept, dtype=np.int64)

    print(f"[+] 클래스({len(labels)}): {labels}")
    print(f"[+] 임베딩 shape: train={X_tr.shape}, val={X_val.shape}, (val_skipped={skipped_val})")

    # 로그 저장
    with open(out / "train_match_log.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(["json_path","wav_path","match_status","reason","note","seg_start","seg_end"]); w.writerows(log_tr)
    with open(out / "val_match_log.csv", "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f); w.writerow(["json_path","wav_path","match_status","reason","note","seg_start","seg_end"]); w.writerows(log_val)
    with open(out / "labels.txt", "w", encoding="utf-8") as f:
        for i, n in enumerate(labels):
            f.write(f"{i}\t{n}\n")

    # 빈 데이터 방지
    if X_tr.shape[0] == 0 or X_val.shape[0] == 0:
        print("[!] 학습/검증에 사용할 샘플이 부족합니다. 데이터/매칭 로그를 확인하세요.")
        return

    # 모델
    model = models.Sequential([
        layers.Input(shape=(X_tr.shape[1],)),
        layers.Dense(256, activation="relu"),
        layers.Dropout(0.3),
        layers.Dense(128, activation="relu"),
        layers.Dropout(0.3),
        layers.Dense(len(labels), activation="softmax"),
    ])
    model.compile(optimizer="adam",
                  loss="sparse_categorical_crossentropy",
                  metrics=["accuracy"])

    # 콜백
    csv_logger = CSVLogger(str(out / "train_log.csv"), append=False)
    ckpt_path = out / "best_val_loss.h5"
    callbacks = [
        ModelCheckpoint(str(ckpt_path), monitor="val_loss", save_best_only=True, verbose=1),
        EarlyStopping(monitor="val_loss", patience=3, restore_best_weights=True, verbose=1),
        ReduceLROnPlateau(monitor="val_loss", factor=0.5, patience=2, min_lr=1e-6, verbose=1),
        csv_logger
    ]

    # 학습
    model.fit(
        X_tr, y_tr,
        batch_size=BATCH,
        epochs=EPOCHS,
        validation_data=(X_val, y_val),
        verbose=1,
        callbacks=callbacks
    )

    # 최종 모델도 별도로 저장(참고용)
    model.save(out / "yamnet_head_segment.h5")

    print("[+] 저장 완료:")
    print("   -", out / "yamnet_head_segment.h5")      # 마지막 epoch 기준
    print("   -", out / "best_val_loss.h5")            # 가장 좋은 val_loss 가중치
    print("   -", out / "labels.txt")
    print("   -", out / "train_log.csv")
    print("   -", out / "train_match_log.csv")
    print("   -", out / "val_match_log.csv")
    print("   -", out / "config.json")


if __name__ == "__main__":
    train()
