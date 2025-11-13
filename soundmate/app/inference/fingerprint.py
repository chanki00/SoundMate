#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Audio Fingerprint Hash Generator
wav 파일에서 핑거프린트 해시값을 생성하는 모듈 (fingerprint_util.py 기반)
"""

from typing import Dict, List
from datetime import datetime
from io import BytesIO

# fingerprint_util.py에서 필요한 함수들 import
from .fingerprint_util import (
    load_mono,
    separate_hpss,
    fingerprint,
    CONFIG
)


def generate_fingerprint_hash(audio_bytes: bytes) -> Dict:
    """
    wav 파일(bytes)에서 핑거프린트 해시값 생성
    
    Args:
        audio_bytes: 오디오 파일의 바이트 데이터 (UploadFile.read() 결과)
    
    Returns:
        {
            "success": bool,
            "timestamp": str,  # 처리 시간
            "fingerprints": {
                "harmonic": {
                    "hash_count": int,      # unique 해시 개수
                    "total_hashes": int,    # 총 해시 개수
                    "hashes": {
                        "20_9_6": [0.048, 0.5],  # 해시: [시간들]
                        ...
                    }
                },
                "percussive": {
                    "hash_count": int,
                    "total_hashes": int,
                    "hashes": {...}
                }
            }
        }
    
    Example:
        >>> # main.py에서 사용
        >>> audio_bytes = await file.read()
        >>> result = generate_fingerprint_hash(audio_bytes)
        >>> result["success"]
        True
        >>> result["fingerprints"]["harmonic"]["hash_count"]
        49
    """
    try:
        # 1. 오디오 로드 (bytes를 BytesIO로 감싸서 전달)
        audio_io = BytesIO(audio_bytes)
        y, sr = load_mono(audio_io, CONFIG["sr"])
        
        # 2. HPSS 분리
        stems = separate_hpss(y, sr)
        
        # 3. 각 stem에 대해 Fingerprint 생성
        fingerprints = {}
        
        for stem_name, stem_audio in stems.items():
            fp = fingerprint(stem_audio, sr)
            fp_index = fp.get("index", {})
            
            hash_count = len(fp_index)  # unique 해시 개수
            total_hashes = sum(len(times) for times in fp_index.values())  # 총 해시 개수
            
            fingerprints[stem_name] = {
                "hash_count": hash_count,
                "total_hashes": total_hashes,
                "hashes": fp_index  # {"20_9_6": [0.048, 0.5], ...}
            }
        
        # 4. 결과 반환
        return {
            "success": True,
            "timestamp": datetime.now().isoformat(),
            "fingerprints": fingerprints
        }
        
    except Exception as e:
        return {
            "success": False,
            "timestamp": datetime.now().isoformat(),
            "error": str(e)
        }


def get_flat_fingerprint_list(audio_bytes: bytes) -> list[tuple]:
    """
    핑거프린트를 평면화된 리스트로 반환 (DB 저장용)
    
    Args:
        audio_bytes: 오디오 파일의 바이트 데이터
    
    Returns:
        [(stem_type, hash_value, time_offset), ...]
        
    Example:
        >>> audio_bytes = await file.read()
        >>> fp_list = get_flat_fingerprint_list(audio_bytes)
        >>> fp_list[0]
        ('harmonic', '20_9_6', 0.048)
        >>> fp_list[1]
        ('harmonic', '20_9_6', 0.5)
    """
    result = generate_fingerprint_hash(audio_bytes)
    
    if not result["success"]:
        return []
    
    flat_list = []
    
    for stem_name, stem_data in result["fingerprints"].items():
        for hash_str, time_list in stem_data["hashes"].items():
            for time_offset in time_list:
                flat_list.append((stem_name, hash_str, float(time_offset)))
    
    return flat_list


def get_flat_fingerprint_list_from_waveform(y: 'np.ndarray', sr: int) -> list[tuple]:
    """
    이미 로드된 waveform으로부터 핑거프린트를 생성 (최적화된 버전)
    
    Args:
        y: 오디오 waveform (numpy array)
        sr: 샘플링 레이트
    
    Returns:
        [(stem_type, hash_value, time_offset), ...]
        
    Example:
        >>> y, sr = load_audio_from_bytes(audio_bytes)
        >>> fp_list = get_flat_fingerprint_list_from_waveform(y, sr)
        >>> fp_list[0]
        ('harmonic', '20_9_6', 0.048)
    """
    import numpy as np
    
    try:
        # 1. HPSS 분리
        stems = separate_hpss(y, sr)
        
        # 2. 각 stem에 대해 Fingerprint 생성
        flat_list = []
        
        for stem_name, stem_audio in stems.items():
            fp = fingerprint(stem_audio, sr)
            fp_index = fp.get("index", {})
            
            # 평면화
            for hash_str, time_list in fp_index.items():
                for time_offset in time_list:
                    flat_list.append((stem_name, hash_str, float(time_offset)))
        
        return flat_list
        
    except Exception as e:
        print(f"⚠️ Fingerprint 생성 실패 (waveform): {e}")
        return []


def create_fingerprint_items(fp_list: list[tuple]):
    """
    평면 리스트를 stem별로 그룹화된 FingerprintItem 딕셔너리로 변환
    
    Args:
        fp_list: [(stem_type, hash_value, time_offset), ...] 형식의 리스트
    
    Returns:
        Dict[str, List[FingerprintItem]]: Stem 타입별로 그룹화된 핑거프린트
        
    Example:
        >>> fp_list = get_flat_fingerprint_list(audio_bytes)
        >>> grouped = create_fingerprint_items(fp_list)
        >>> grouped['harmonic'][0].hash_value
        '20_9_6'
    """
    from ..schemas.fingerprint import FingerprintItem
    from collections import defaultdict
    
    # Stem 타입별로 그룹화
    grouped = defaultdict(list)
    
    for stem_type, hash_value, time_offset in fp_list:
        item = FingerprintItem(
            hash_value=hash_value,
            time_offset=time_offset
        )
        grouped[stem_type].append(item)
    
    return dict(grouped)