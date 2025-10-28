import numpy as np
import tensorflow as tf
import tensorflow_hub as hub
import librosa, csv

MODEL_URL = "https://tfhub.dev/google/yamnet/1"
TARGET_SR = 16000

def load_audio_16k(path):
    y, _ = librosa.load(path, sr=TARGET_SR, mono=True)
    return y.astype(np.float32)

def load_class_names(model):
    class_map_path = model.class_map_path().numpy().decode("utf-8")
    with tf.io.gfile.GFile(class_map_path, "r") as f:
        reader = csv.reader(f); next(reader)
        return [row[-1] for row in reader]

def predict(audio_path, top_k=5):
    print("[+] 모델 로드…")
    model = hub.load(MODEL_URL)
    labels = load_class_names(model)

    print(f"[+] 오디오 로드: {audio_path}")
    wav = load_audio_16k(audio_path)
    scores, embeddings, spectrogram = model(tf.convert_to_tensor(wav, tf.float32))
    mean_scores = tf.reduce_mean(scores, axis=0)
    top_idx = tf.argsort(mean_scores, direction="DESCENDING")[:top_k]

    print("\n🎧 예측 결과")
    for i in top_idx.numpy().tolist():
        print(f"{labels[i]}: {float(mean_scores[i]):.4f}")

if __name__ == "__main__":
    path = input("테스트할 오디오 경로 입력: ").strip()
    predict(path or "sample.wav")
