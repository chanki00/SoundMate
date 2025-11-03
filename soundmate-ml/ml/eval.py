# eval_validation_normal.py
# -*- coding: utf-8 -*-
import argparse
from pathlib import Path
import numpy as np
import tensorflow as tf
from sklearn.metrics import classification_report, confusion_matrix
import matplotlib.pyplot as plt
import matplotlib.font_manager as fm

# 한글 폰트 설정 (Linux 기준)
plt.rcParams['font.family'] = 'NanumGothic'  # 또는 'Malgun Gothic', 'AppleGothic'

# 음수 기호 깨짐 방지
plt.rcParams['axes.unicode_minus'] = False

# 선택 의존성: 없으면 시각화만 건너뜀
try:
    import pandas as pd
except Exception:
    pd = None

try:
    import matplotlib.pyplot as plt
    import seaborn as sns
except Exception:
    plt = None
    sns = None

# ✅ 학습 코드의 수집 함수 재사용
#   - 학습 파일명을 learn_normal.py로 저장했다면 아래 임포트를 우선 사용
#   - 그렇지 않으면 learn.py에서 가져오도록 폴백
try:
    from learn_normal import collect_segments_for_split
except Exception:
    from learn import collect_segments_for_split


# ==============================
# 폴더 자동 탐색 유틸
# ==============================
def load_latest_run_dir(base="saved_model_normal"):
    runs = sorted([p for p in Path(base).glob("*") if p.is_dir()], key=lambda p: p.name)
    assert runs, f"[!] '{base}' 폴더 안에 저장된 모델이 없습니다."
    latest = runs[-1]
    print(f"[Auto] 가장 최근 학습 결과 선택됨 → {latest.name}")
    return latest


def load_labels(run_dir: Path):
    labels_path = run_dir / "labels.txt"
    assert labels_path.exists(), f"[!] 라벨 파일이 없습니다: {labels_path}"
    id2lab = {}
    for line in labels_path.read_text(encoding="utf-8").splitlines():
        idx, name = line.split("\t", 1)
        id2lab[int(idx)] = name
    lab2id = {v: k for k, v in id2lab.items()}
    return id2lab, lab2id


# ==============================
# 시각화 (가능할 때만)
# ==============================
def plot_confusion_matrix(cm, labels, out_path: Path):
    if plt is None or sns is None:
        print("[i] matplotlib/seaborn이 없어 혼동행렬 이미지는 생략합니다.")
        return
    plt.figure(figsize=(12, 10))
    sns.heatmap(cm, annot=True, fmt="d", cmap="Blues",
                xticklabels=labels, yticklabels=labels)
    plt.xlabel("Predicted Label")
    plt.ylabel("True Label")
    plt.title("Confusion Matrix")
    plt.tight_layout()
    plt.savefig(out_path, dpi=300)
    plt.close()
    print(f"[+] 혼동행렬 이미지 저장: {out_path}")


# ==============================
# 평가 실행
# ==============================
def evaluate_model(run_dir: Path):
    print(f"\n[+] 평가 시작: {run_dir}")

    # ✅ 이 학습 코드 산출물: yamnet_head_segment.h5 (best 모델은 없음)
    model_path = run_dir / "yamnet_head_segment.h5"
    assert model_path.exists(), f"[!] 모델 파일이 없습니다: {model_path}"

    # Validation 임베딩 수집 (학습과 동일 파이프라인)
    X_val, ynames_val, _ = collect_segments_for_split("Validation")

    # 라벨 매핑
    id2lab, lab2id = load_labels(run_dir)

    # Validation 중 훈련에 없던 라벨 제거
    keep_X, keep_y = [], []
    dropped = 0
    for name, emb in zip(ynames_val, X_val):
        if name in lab2id:
            keep_X.append(emb)
            keep_y.append(lab2id[name])
        else:
            dropped += 1

    X_val = np.stack(keep_X) if keep_X else np.zeros((0, X_val.shape[1] if len(X_val) else 1024), dtype=np.float32)
    y_val = np.array(keep_y, dtype=np.int64)
    print(f"[+] Validation 샘플 수: {len(X_val)}개 (스킵된 라벨 {dropped}개)")

    # 모델 로드 & 평가
    model = tf.keras.models.load_model(model_path)
    loss, acc = model.evaluate(X_val, y_val, verbose=0)
    print(f"\n[Eval Summary]")
    print(f"  - val_loss = {loss:.4f}")
    print(f"  - val_acc  = {acc:.4f}")

    # 예측 & 리포트
    y_pred = model.predict(X_val, verbose=0).argmax(axis=1)
    used_targets = sorted(set(y_val.tolist()))
    used_names = [id2lab[i] for i in used_targets]

    report_txt = classification_report(y_val, y_pred, target_names=used_names, digits=4)
    print("\n[Classification Report]")
    print(report_txt)

    cm = confusion_matrix(y_val, y_pred, labels=used_targets)
    print("[Confusion Matrix]")
    print(cm)

    # 파일 저장
    report_path = run_dir / "eval_report.csv"
    cm_path = run_dir / "confusion_matrix.png"

    if pd is not None:
        report_dict = classification_report(y_val, y_pred, target_names=used_names, digits=4, output_dict=True)
        pd.DataFrame(report_dict).transpose().to_csv(report_path, encoding="utf-8-sig")
        print(f"[+] 평가 리포트 저장: {report_path}")
    else:
        # pandas 없으면 텍스트로라도 저장
        (run_dir / "eval_report.txt").write_text(report_txt, encoding="utf-8")
        print(f"[i] pandas 미설치 → eval_report.txt로 저장")

    plot_confusion_matrix(cm, used_names, cm_path)


# ==============================
# 메인
# ==============================
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="YAMNet head (saved_model_normal) 검증 스크립트")
    parser.add_argument("--run", type=str, default=None,
                        help="평가할 run 폴더 이름 (예: 20251103_123000). 생략 시 최신 폴더 자동 선택")
    args = parser.parse_args()

    base_dir = Path("saved_model_normal")

    if args.run:
        run_dir = base_dir / args.run
        if not run_dir.exists():
            raise FileNotFoundError(f"[!] 지정한 run 폴더가 없습니다: {run_dir}")
        print(f"[Manual] 지정된 학습 결과 사용 → {run_dir.name}")
    else:
        run_dir = load_latest_run_dir(base=base_dir)

    evaluate_model(run_dir)
