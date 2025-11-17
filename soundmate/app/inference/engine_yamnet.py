# app/inference/engine_yamnet.py
from __future__ import annotations
from typing import Any, Dict, List
import io, json
import numpy as np
from pathlib import Path
import librosa
import soundfile as sf


class NoiseClassifier:
    """
    - YAMNet(https://tfhub.dev/google/yamnet/1)에서 (scores, embeddings, spectrogram) 튜플 반환
    - embeddings(1024)을 시간 평균/표준편차로 집계 → (1024) or (2048)
    - .h5 분류기로 최종 확률 산출
    """

    def __init__(self, settings: Any):
        self.settings = settings
        self._yamnet = None
        self._head = None
        self._labels: List[str] = []

        self._sr: int = int(getattr(settings, "TARGET_SR", 16000))
        self._yamnet_url: str = getattr(settings, "YAMNET_URL", "https://tfhub.dev/google/yamnet/1")
        self._head_path: Path = Path(getattr(settings, "CLASSIFIER_PATH", "./models/best_val_loss.h5"))
        self._labels_path: Path = Path(getattr(settings, "LABELS_PATH", "./models/labels.txt"))
        self._use_mean_std: bool = bool(getattr(settings, "USE_MEAN_STD", False))

        # 모델 폴더의 config.json로 USE_MEAN_STD 오버라이드
        self._apply_config_from_using_model()

    def _apply_config_from_using_model(self) -> None:
        try:
            cfg_path = self._head_path.parent / "config.json"
            if not cfg_path.exists():
                return
            with cfg_path.open("r", encoding="utf-8") as f:
                cfg = json.load(f)
            if isinstance(cfg, dict) and "USE_MEAN_STD" in cfg:
                self._use_mean_std = bool(cfg["USE_MEAN_STD"])
        except Exception:
            pass

    # ---------- Public ----------
    def load(self) -> None:
        import tensorflow as tf
        import tensorflow_hub as hub

        # YAMNet 로드 (튜플 출력)
        self._yamnet = hub.load(self._yamnet_url)

        # 분류기(.h5) 로드
        self._head = tf.keras.models.load_model(self._head_path, compile=False)

        # 라벨 로드
        self._labels = self._load_labels(self._labels_path)

        # 입력 차원 검증 (1024 / 2048)
        if self._use_mean_std:
            test_dim = 2048
        else:
            test_dim = 1024
        dummy = np.zeros((1, test_dim), dtype=np.float32)
        _ = self._head(dummy, training=False)

    def close(self) -> None:
        self._yamnet = None
        self._head = None
        self._labels = []

    def predict(self, audio_bytes: bytes, top_k: int = 5) -> List[Dict[str, Any]]:
        """
        오디오 바이트 데이터로부터 소음 분류 예측
        
        Args:
            audio_bytes: 오디오 파일의 바이트 데이터
            top_k: 반환할 상위 예측 개수
            
        Returns:
            예측 결과 리스트 [{"label": str, "score": float}, ...]
        """
        if self._yamnet is None or self._head is None:
            raise RuntimeError("Model not loaded. Call load() first.")

        # 1) bytes → waveform(float32 mono, TARGET_SR)
        y = self._bytes_to_waveform(audio_bytes, target_sr=self._sr)  # (N,)
        
        # 2) waveform으로 예측
        return self.predict_from_waveform(y, top_k=top_k)
    
    def predict_from_waveform(self, waveform: np.ndarray, top_k: int = 5) -> List[Dict[str, Any]]:
        """
        이미 로드된 waveform으로부터 소음 분류 예측 (최적화된 버전)
        
        Args:
            waveform: 오디오 waveform (numpy array, mono, float32)
            top_k: 반환할 상위 예측 개수
            
        Returns:
            예측 결과 리스트 [{"label": str, "score": float}, ...]
        """
        if self._yamnet is None or self._head is None:
            raise RuntimeError("Model not loaded. Call load() first.")

        import tensorflow as tf

        # 1) waveform을 tensor로 변환
        wf = tf.convert_to_tensor(waveform, dtype=tf.float32)

        # 2) YAMNet 호출: (scores, embeddings, spectrogram)
        out = self._yamnet(wf)
        if not isinstance(out, (tuple, list)) or len(out) < 2:
            raise RuntimeError(f"Unexpected YAMNet output type/len: {type(out)}, len={len(out) if hasattr(out,'__len__') else 'NA'}")
        emb = out[1].numpy() if hasattr(out[1], "numpy") else np.asarray(out[1])
        if emb.ndim != 2 or emb.shape[1] != 1024:
            raise RuntimeError(f"Unexpected embedding shape: {emb.shape}")

        # 3) 임베딩 집계
        feat = self._aggregate_embeddings(emb, use_mean_std=self._use_mean_std)  # (1024,) or (2048,)
        feat = np.expand_dims(feat.astype(np.float32), axis=0)

        # 4) 분류기 통과 → 확률
        logits_or_probs = self._head(feat, training=False)
        probs = self._to_probabilities(logits_or_probs)

        # 5) top-k
        return self._topk(probs, self._labels, k=top_k)

    # ---------- helpers ----------
    @staticmethod
    def _load_labels(path: Path) -> List[str]:
        labels: List[str] = []
        with path.open("r", encoding="utf-8") as f:
            for line in f:
                s = line.strip()
                if not s:
                    continue
                parts = s.split()
                labels.append(parts[-1])
        if not labels:
            raise ValueError(f"No labels found in {path}")
        return labels

    @staticmethod
    def _resample(waveform: np.ndarray, sr_in: int, sr_out: int) -> np.ndarray:
        if sr_in == sr_out:
            return waveform.astype(np.float32, copy=False)
        return librosa.resample(waveform, orig_sr=sr_in, target_sr=sr_out, res_type="kaiser_best").astype(np.float32)

    def _bytes_to_waveform(self, audio_bytes: bytes, target_sr: int) -> np.ndarray:
        bio = io.BytesIO(audio_bytes)
        try:
            y, sr = sf.read(bio, dtype="float32", always_2d=False)
            if y.ndim == 2:
                y = y.mean(axis=1)
        except Exception:
            bio.seek(0)
            y, sr = librosa.load(bio, sr=None, mono=True)
            y = y.astype(np.float32, copy=False)

        if sr != target_sr:
            y = self._resample(y, sr_in=sr, sr_out=target_sr)

        peak = float(np.max(np.abs(y))) if y.size else 0.0
        if peak > 1.0:
            y = (y / (peak + 1e-9)).astype(np.float32, copy=False)
        return y.astype(np.float32, copy=False)

    @staticmethod
    def _aggregate_embeddings(emb: np.ndarray, use_mean_std: bool = False) -> np.ndarray:
        mean = emb.mean(axis=0)
        if not use_mean_std:
            return mean
        std = emb.std(axis=0)
        return np.concatenate([mean, std], axis=0)

    @staticmethod
    def _to_probabilities(logits_or_probs) -> np.ndarray:
        x = logits_or_probs.numpy() if hasattr(logits_or_probs, "numpy") else np.asarray(logits_or_probs)
        x = np.asarray(x, dtype=np.float32)
        if x.ndim == 2 and x.shape[0] == 1:
            x = x[0]
        s = float(x.sum()) if x.size else 0.0
        if 0.999 <= s <= 1.001 and np.all(x >= -1e-6) and np.all(x <= 1.0 + 1e-6):
            return x
        e = np.exp(x - np.max(x))
        return e / (e.sum() + 1e-9)

    @staticmethod
    def _topk(probs: np.ndarray, labels: List[str], k: int = 5) -> List[Dict[str, Any]]:
        k = int(max(1, min(k, len(labels))))
        idx = np.argsort(-probs)[:k]
        return [{"label": labels[i], "score": float(probs[i])} for i in idx]
