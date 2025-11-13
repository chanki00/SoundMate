"""
공통 오디오 처리 유틸리티
중복되는 오디오 로딩 로직을 통합하여 성능 개선
"""
from io import BytesIO
from typing import Tuple
import numpy as np
import soundfile as sf
import librosa


def load_audio_from_bytes(
    audio_bytes: bytes, 
    target_sr: int = 16000,
    mono: bool = True,
    normalize: bool = True
) -> Tuple[np.ndarray, int]:
    """
    오디오 바이트 데이터를 numpy array로 변환 (공통 로직)
    
    Args:
        audio_bytes: 오디오 파일의 바이트 데이터
        target_sr: 목표 샘플링 레이트
        mono: 모노로 변환할지 여부
        normalize: 피크 정규화 여부 (최대값 1.0으로)
    
    Returns:
        (waveform, sample_rate): numpy array와 샘플링 레이트
        
    Example:
        >>> audio_bytes = await file.read()
        >>> y, sr = load_audio_from_bytes(audio_bytes, target_sr=16000)
        >>> y.shape, sr
        ((160000,), 16000)
    """
    bio = BytesIO(audio_bytes)
    
    try:
        # soundfile로 먼저 시도 (빠름)
        y, sr = sf.read(bio, dtype="float32", always_2d=False)
        
        # 스테레오 -> 모노
        if mono and y.ndim == 2:
            y = np.mean(y, axis=1)
            
    except Exception:
        # soundfile 실패 시 librosa로 fallback
        bio.seek(0)
        y, sr = librosa.load(bio, sr=None, mono=mono)
        y = y.astype(np.float32, copy=False)
    
    # 리샘플링 (필요한 경우)
    if sr != target_sr:
        y = librosa.resample(
            y, 
            orig_sr=sr, 
            target_sr=target_sr, 
            res_type="kaiser_fast"
        )
        sr = target_sr
    
    # 정규화 (피크가 1.0을 넘으면)
    if normalize:
        peak = float(np.max(np.abs(y))) if y.size else 0.0
        if peak > 1.0:
            y = (y / (peak + 1e-9)).astype(np.float32, copy=False)
    
    return y.astype(np.float32, copy=False), sr

