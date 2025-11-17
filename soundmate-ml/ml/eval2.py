# eval_validation.py
# -*- coding: utf-8 -*-
import argparse
from pathlib import Path
import numpy as np
import tensorflow as tf
import pandas as pd
import matplotlib.pyplot as plt
import seaborn as sns
from sklearn.metrics import classification_report, confusion_matrix
from learn2 import collect_segments_for_split  # learn2 기반
import matplotlib.pyplot as plt
import matplotlib.font_manager as fm

# 한글 폰트 설정 (Linux 기준)
plt.rcParams['font.family'] = 'NanumGothic'  # 또는 'Malgun Gothic', 'AppleGothic'

# 음수 기호 깨짐 방지
plt.rcParams['axes.unicode_minus'] = False

# ==============================
# 폴더 자동 탐색 유틸
# ==============================
def load_latest_run_dir(base="saved_model"):
    runs = sorted(Path(base).glob("*"), key=lambda p: p.name)
    assert runs, f"[!] '{base}' 폴더 안에 저장된 모델이 없습니다."
    latest = runs[-1]
    print(f"[Auto] 가장 최근 학습 결과 선택됨 → {latest.name}")
    return latest

def load_labels(run_dir: Path):
    id2lab = {}
    for line in (run_dir / "labels.txt").read_text(encoding="utf-8").splitlines():
        idx, name = line.split("\t", 1)
        id2lab[int(idx)] = name
    lab2id = {v:k for k,v in id2lab.items()}
    return id2lab, lab2id

# ==============================
# 시각화 함수
# ==============================
def plot_confusion_matrix(cm, labels, out_path: Path):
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

    model_path = run_dir / "best_val_loss.h5"
    assert model_path.exists(), f"[!] 모델 파일이 없습니다: {model_path}"

    # Validation 데이터 수집
    X_val, ynames_val, _ = collect_segments_for_split("Validation")

    # 라벨 매핑 로드
    id2lab, lab2id = load_labels(run_dir)

    # Validation에서 훈련에 없던 라벨은 제거
    keep_X, keep_y = [], []
    dropped = 0
    for name, emb in zip(ynames_val, X_val):
        if name in lab2id:
            keep_X.append(emb)
            keep_y.append(lab2id[name])
        else:
            dropped += 1

    X_val = np.stack(keep_X)
    y_val = np.array(keep_y, dtype=np.int64)
    print(f"[+] Validation 샘플 수: {len(X_val)}개 (스킵된 라벨 {dropped}개)")

    # 모델 로드
    model = tf.keras.models.load_model(model_path)

    # 평가
    loss, acc = model.evaluate(X_val, y_val, verbose=0)
    print(f"\n[Eval Summary]")
    print(f"  - val_loss = {loss:.4f}")
    print(f"  - val_acc  = {acc:.4f}")

    # 상세 분석
    y_pred = model.predict(X_val, verbose=0).argmax(axis=1)
    used_targets = sorted(set(y_val.tolist()))
    used_names = [id2lab[i] for i in used_targets]

    # 📊 classification report
    report = classification_report(y_val, y_pred, target_names=used_names, digits=4, output_dict=True)
    report_df = pd.DataFrame(report).transpose()

    # 🔢 confusion matrix
    cm = confusion_matrix(y_val, y_pred, labels=used_targets)

    # 📁 결과 저장
    report_path = run_dir / "eval_report.csv"
    cm_path = run_dir / "confusion_matrix.png"
    report_df.to_csv(report_path, encoding="utf-8-sig")
    plot_confusion_matrix(cm, used_names, cm_path)

    # 콘솔 출력
    print(f"[+] 평가 리포트 저장: {report_path}")
    print(f"[+] 혼동행렬 이미지 저장: {cm_path}")
    print("\n[Classification Report]")
    print(classification_report(y_val, y_pred, target_names=used_names, digits=4))
    print("[Confusion Matrix]")
    print(cm)

# ==============================
# 메인 진입점
# ==============================
if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="YAMNet fine-tune 검증 스크립트")
    parser.add_argument("--run", type=str, default=None,
                        help="평가할 run 폴더 이름 (예: 20251103_041300). 생략 시 최신 폴더 자동 선택")
    args = parser.parse_args()

    base_dir = Path("saved_model")

    # ① 특정 run 지정 시
    if args.run:
        run_dir = base_dir / args.run
        if not run_dir.exists():
            raise FileNotFoundError(f"[!] 지정한 run 폴더가 없습니다: {run_dir}")
        print(f"[Manual] 지정된 학습 결과 사용 → {run_dir.name}")

    # ② 인자 없으면 자동으로 최신 run 선택
    else:
        run_dir = load_latest_run_dir(base_dir)

    evaluate_model(run_dir)
