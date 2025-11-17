#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Noise linkage pipeline (101호→102호) — HPSS 분리 → 지문 생성/매칭 → 프레임 비교 → 가해/피해 판단
Usage:
  python noise_linkage.py --clip101 /path/101.wav --clip102 /path/102.wav --outdir /path/out
Requires: numpy, scipy, librosa, soundfile
"""

from pathlib import Path
import json
import math
import argparse
from dataclasses import dataclass, asdict
from typing import Dict, List, Tuple, Optional
from datetime import datetime

import numpy as np
import soundfile as sf
import librosa

# JSON 직렬화를 위한 커스텀 인코더 (NumPy 2.0 호환)
class NumpyEncoder(json.JSONEncoder):
    def default(self, obj):
        if isinstance(obj, np.integer):
            return int(obj)
        elif isinstance(obj, np.floating):
            return float(obj)
        elif isinstance(obj, np.ndarray):
            return obj.tolist()
        elif isinstance(obj, np.bool_):
            return bool(obj)
        return super(NumpyEncoder, self).default(obj)

# ========================================
# 파일 경로 설정 (여기서 직접 수정하세요)
# ========================================
FILE_CONFIG = {
    # 입력 파일 (비교할 두 파일의 이름을 입력하세요)
    "file1": "wav/phone.wav",
    # "file2": "foot_101_modified_white.wav",
    # "file2": "foot_101_modified_pink.wav",
    "file2": "wav/record.wav",
    
    # 출력 설정
    "output_dir": "./noise_outputs",      # 결과 저장 기본 폴더 (자동으로 YYMMDD_HHmmss 폴더 생성됨)
}

# ========================================
# 분석 설정
# ========================================
CONFIG = {
    "sr": 16000,
    "frame_sec": 0.2,
    "hop_sec": 0.05,
    "n_mels": 64,
    "mfcc_n": 13,
    "stft_nfft": 1024,
    "stft_hop": 256,
    "hpss_margin": (1.0, 1.0),
    "fp_peak_neighborhood": (12, 4),  # (15, 5) → (20, 6): 약한 신호에서 더 많은 피크 포착
    "fp_target_time_window": (0.05, 0.35),
    "fp_target_freq_window": (0, 2000),  # (0, 4000) → (0, 3500) -> (0, 2000): 고주파 감쇠 고려하여 저주파 중심
    "fp_top_peaks_per_frame": 8,  # 5 → 8: 약한 신호에서도 더 많은 피크 검출
    "fp_hash_time_quant": 0.025,  # 0.02 → 0.025: 시간 변화에 더 관대하게
    "fp_freq_quant": 40.0, # 20.0 → 40.0: 고주파 해시 필터링 강화
    "match_min_hashes": 10,  # 80 → 50: 약한 신호 환경 고려하여 임계값 완화
    "match_precision_min": 0.3,  # 0.6 → 0.5 -> 0.3: 매칭 정밀도 임계값 완화
    "match_offset_std_max": 0.4,  # 0.03 → 0.04 -> 0.4: 시간 오프셋 변화 허용 범위 확대
    "decision_db_margin": 5.0,
}

def load_mono(path, sr: int) -> Tuple[np.ndarray, int]:
    """
    오디오 파일을 모노로 로드
    
    Args:
        path: Path 객체, 파일 경로 문자열, 또는 바이트 데이터
        sr: 목표 샘플링 레이트
    
    Returns:
        (오디오 배열, 샘플링 레이트)
    """
    # Path 또는 문자열이면 str로 변환, bytes면 그대로 전달
    if isinstance(path, (Path, str)):
        y, sr_orig = sf.read(str(path), dtype="float32", always_2d=False)
    else:
        # bytes인 경우 (또는 BytesIO 같은 file-like object)
        y, sr_orig = sf.read(path, dtype="float32", always_2d=False)
    
    if y.ndim > 1:
        y = np.mean(y, axis=1)
    if sr_orig != sr:
        y = librosa.resample(y, orig_sr=sr_orig, target_sr=sr, res_type="kaiser_fast")
        return y.astype(np.float32), sr
    return y.astype(np.float32), sr_orig

def save_wav(path: Path, y: np.ndarray, sr: int):
    path.parent.mkdir(parents=True, exist_ok=True)
    sf.write(str(path), y, sr)

def rms_dbfs(y: np.ndarray, eps: float = 1e-12) -> float:
    r = np.sqrt(np.mean(np.square(y) + eps))
    return 20.0 * np.log10(max(r, eps))

def frame_indices(n_samples: int, sr: int, frame_sec: float, hop_sec: float) -> List[Tuple[int, int]]:
    frame_len = int(round(frame_sec * sr))
    hop_len = int(round(hop_sec * sr))
    idx = []
    start = 0
    while start + frame_len <= n_samples:
        idx.append((start, start + frame_len))
        start += hop_len
    return idx

def band_energy_ratio(S: np.ndarray, sr: int) -> Dict[str, float]:
    freqs = np.linspace(0, sr/2, S.shape[0], endpoint=True)
    low_mask  = freqs < 500
    mid_mask  = (freqs >= 500) & (freqs < 2000)
    high_mask = freqs >= 2000
    total = np.sum(S) + 1e-9
    return {
        "low":  float(np.sum(S[low_mask])  / total),
        "mid":  float(np.sum(S[mid_mask])  / total),
        "high": float(np.sum(S[high_mask]) / total),
    }

def spectral_centroid_hz(y: np.ndarray, sr: int, n_fft: int, hop: int) -> np.ndarray:
    cent = librosa.feature.spectral_centroid(y=y, sr=sr, n_fft=n_fft, hop_length=hop)
    return cent.squeeze()

def mfcc_mean(y: np.ndarray, sr: int, n_mfcc: int, n_mels: int, n_fft: int, hop: int) -> Tuple[np.ndarray, np.ndarray]:
    M = librosa.feature.mfcc(y=y, sr=sr, n_mfcc=n_mfcc, n_mels=n_mels, n_fft=n_fft, hop_length=hop)
    return np.mean(M, axis=1), np.std(M, axis=1)

def cosine_sim(a: np.ndarray, b: np.ndarray, eps: float = 1e-9) -> float:
    na = np.linalg.norm(a) + eps
    nb = np.linalg.norm(b) + eps
    return float(np.dot(a, b) / (na * nb))

@dataclass
class StemResult:
    name: str
    path: str
    mask_snr_db: float
    frames: Dict
    fingerprint: Dict

@dataclass
class ClipAnalysis:
    clip_id: str
    sensor_id: str
    sr: int
    duration_sec: float
    stems: List[StemResult]

def separate_hpss(y: np.ndarray, sr: int) -> Dict[str, np.ndarray]:
    S = np.abs(librosa.stft(y, n_fft=CONFIG["stft_nfft"], hop_length=CONFIG["stft_hop"]))
    H, P = librosa.decompose.hpss(S, margin=CONFIG["hpss_margin"])
    phase = np.angle(librosa.stft(y, n_fft=CONFIG["stft_nfft"], hop_length=CONFIG["stft_hop"]))
    Hc = librosa.istft(H * np.exp(1j*phase), hop_length=CONFIG["stft_hop"], length=len(y))
    Pc = librosa.istft(P * np.exp(1j*phase), hop_length=CONFIG["stft_hop"], length=len(y))
    return {"harmonic": Hc.astype(np.float32), "percussive": Pc.astype(np.float32)}

def mask_snr(orig: np.ndarray, recon: np.ndarray) -> float:
    num = np.sum(np.square(recon)) + 1e-9
    den = np.sum(np.square(orig - recon)) + 1e-9
    return 10.0 * np.log10(num / den)

def _local_peaks(S_db: np.ndarray, time_neigh: int, freq_neigh: int, top_k_per_col: int) -> List[Tuple[int,int,float]]:
    T = S_db.shape[1]
    peaks = []
    for t in range(T):
        col = S_db[:, t]
        idxs = np.argpartition(col, -top_k_per_col)[-top_k_per_col:]
        for f in idxs:
            f0 = max(0, f - freq_neigh); f1 = min(S_db.shape[0], f + freq_neigh + 1)
            t0 = max(0, t - time_neigh); t1 = min(T, t + time_neigh + 1)
            local = S_db[f0:f1, t0:t1]
            if col[f] >= np.max(local):
                peaks.append((f, t, float(col[f])))
    peaks.sort(key=lambda x: (x[1], x[0]))
    return peaks

def _quantize_freq(freq_hz: float) -> int:
    return int(round(freq_hz / CONFIG["fp_freq_quant"]))

def _quantize_dt(dt_sec: float) -> int:
    return int(round(dt_sec / CONFIG["fp_hash_time_quant"]))

def fingerprint(y: np.ndarray, sr: int) -> Dict:
    S = np.abs(librosa.stft(y, n_fft=CONFIG["stft_nfft"], hop_length=CONFIG["stft_hop"])) + 1e-9
    S_db = librosa.amplitude_to_db(S, ref=np.max)
    t_neigh, f_neigh = CONFIG["fp_peak_neighborhood"]
    peaks = _local_peaks(S_db, t_neigh, f_neigh, CONFIG["fp_top_peaks_per_frame"])
    hop_t = CONFIG["stft_hop"] / sr
    freqs = librosa.fft_frequencies(sr=sr, n_fft=CONFIG["stft_nfft"])
    t_min, t_max = CONFIG["fp_target_time_window"]
    f_lo, f_hi = CONFIG["fp_target_freq_window"]
    if f_hi <= 0 or f_hi > sr/2:
        f_hi = sr/2
    index: Dict[Tuple[int,int,int], List[float]] = {}
    count_pairs = 0
    for i, (fa, ta, _) in enumerate(peaks):
        ta_sec = ta * hop_t
        j = i + 1
        while j < len(peaks) and (peaks[j][1] - ta) * hop_t <= t_max:
            ft, tt, _ = peaks[j]
            dt = (tt - ta) * hop_t
            if dt >= t_min:
                fa_hz = freqs[fa]; ft_hz = freqs[ft]
                if f_lo <= fa_hz <= f_hi and f_lo <= ft_hz <= f_hi:
                    h = (_quantize_freq(fa_hz), _quantize_freq(ft_hz), _quantize_dt(dt))
                    index.setdefault(h, []).append(ta_sec); count_pairs += 1
            j += 1
    return {"hash_count": count_pairs, "index": {f"{k[0]}_{k[1]}_{k[2]}": v for k, v in index.items()}}

def _index_to_dict(index_json: Dict[str, List[float]]) -> Dict[Tuple[int,int,int], List[float]]:
    out = {}
    for k, v in index_json.items():
        a, b, c = k.split("_")
        out[(int(a), int(b), int(c))] = v
    return out

@dataclass
class MatchCandidate:
    clip_id: str
    stem: str
    fp_id: str
    offset_sec: Optional[float]
    offset_std_sec: Optional[float]
    matched_hashes: int
    precision: float
    same_source: bool
    score: float

def match_fingerprints(query_fp: Dict, cand_fp: Dict, clip_id: str, stem_name: str, fp_id: str) -> MatchCandidate:
    A = _index_to_dict(query_fp["index"])
    B = _index_to_dict(cand_fp["index"])
    commons = set(A.keys()).intersection(B.keys())
    if not commons:
        return MatchCandidate(clip_id, stem_name, fp_id, None, None, 0, 0.0, False, 0.0)
    offsets = []; matches = 0
    for h in commons:
        ta_list = A[h]; tb_list = B[h]
        for ta in ta_list:
            for tb in tb_list:
                offsets.append(tb - ta)
        matches += min(len(ta_list) * len(tb_list), 32)
    if len(offsets) == 0:
        return MatchCandidate(clip_id, stem_name, fp_id, None, None, 0, 0.0, False, 0.0)
    offsets = np.array(offsets, dtype=np.float32)
    bins = max(20, int(np.sqrt(len(offsets))))
    hist, edges = np.histogram(offsets, bins=bins)
    best_bin = np.argmax(hist)
    offset_lo, offset_hi = edges[best_bin], edges[best_bin+1]
    chosen = offsets[(offsets >= offset_lo) & (offsets < offset_hi)]
    offset_est = float(np.mean(chosen))
    offset_std = float(np.std(chosen))
    precision = len(chosen) / max(len(offsets), 1)
    same_source = (matches >= CONFIG["match_min_hashes"] and precision >= CONFIG["match_precision_min"] and offset_std <= CONFIG["match_offset_std_max"])
    score = float(0.5 * min(1.0, matches / (CONFIG["match_min_hashes"]*1.5)) + 0.3 * min(1.0, precision / 0.9) + 0.2 * max(0.0, 1.0 - (offset_std / CONFIG["match_offset_std_max"])))
    return MatchCandidate(clip_id, stem_name, fp_id, offset_est, offset_std, int(matches), float(precision), bool(same_source), score)

def extract_frames(y: np.ndarray, sr: int) -> Dict:
    idx = frame_indices(len(y), sr, CONFIG["frame_sec"], CONFIG["hop_sec"])
    dbfs = []; centroids = []; band_energies = []
    for (s, e) in idx:
        seg = y[s:e]
        dbfs.append(rms_dbfs(seg))
        S = np.abs(librosa.stft(seg, n_fft=CONFIG["stft_nfft"], hop_length=CONFIG["stft_hop"])) + 1e-9
        band_energies.append(band_energy_ratio(S, sr))
        cent = spectral_centroid_hz(seg, sr, CONFIG["stft_nfft"], CONFIG["stft_hop"])
        centroids.append(float(np.mean(cent)) if cent.size else 0.0)
    mfcc_mu, mfcc_sd = mfcc_mean(y, sr, CONFIG["mfcc_n"], CONFIG["n_mels"], CONFIG["stft_nfft"], CONFIG["stft_hop"])
    return {
        "frame_sec": CONFIG["frame_sec"],
        "hop_sec": CONFIG["hop_sec"],
        "count": len(idx),
        "dbfs": dbfs,
        "band_energy": band_energies,
        "centroid_hz": centroids,
        "mfcc_mu": mfcc_mu.tolist(),
        "mfcc_sd": mfcc_sd.tolist(),
    }

def align_and_compare(frames_A: Dict, frames_B: Dict, offset_sec: float) -> Dict:
    hop = frames_A["hop_sec"]
    shift = int(round(offset_sec / hop))
    nA = frames_A["count"]; nB = frames_B["count"]
    a_start = max(0, -shift); b_start = max(0, shift)
    n_overlap = min(nA - a_start, nB - b_start)
    if n_overlap <= 1:
        return {"offset_sec": offset_sec, "overlap_sec": 0.0, "mean_abs_dbfs_diff": None, "mfcc_cosine_mean": None, "band_energy_l1_mean": None}
    db_diffs = []; be_diffs = []
    for i in range(n_overlap):
        a_i = a_start + i; b_i = b_start + i
        db_a = frames_A["dbfs"][a_i]; db_b = frames_B["dbfs"][b_i]
        db_diffs.append(abs(db_a - db_b))
        be_a = frames_A["band_energy"][a_i]; be_b = frames_B["band_energy"][b_i]
        be_diffs.append(abs(be_a["low"]-be_b["low"]) + abs(be_a["mid"]-be_b["mid"]) + abs(be_a["high"]-be_b["high"]))
    muA = np.array(frames_A["mfcc_mu"]); muB = np.array(frames_B["mfcc_mu"])
    sdA = np.array(frames_A["mfcc_sd"]); sdB = np.array(frames_B["mfcc_sd"])
    def cosine_sim(a, b, eps=1e-9):
        na = np.linalg.norm(a) + eps; nb = np.linalg.norm(b) + eps
        return float(np.dot(a, b) / (na * nb))
    mfcc_cos = 0.5 * (cosine_sim(muA, muB) + cosine_sim(sdA, sdB))
    return {
        "offset_sec": offset_sec,
        "overlap_sec": n_overlap * hop,
        "mean_abs_dbfs_diff": float(np.mean(db_diffs)),
        "mfcc_cosine_mean": float(mfcc_cos),
        "band_energy_l1_mean": float(np.mean(be_diffs)),
    }

def analyze_clip(clip_path: Path, clip_id: str, sensor_id: str, outdir: Path) -> ClipAnalysis:
    sr = CONFIG["sr"]
    y, sr = load_mono(clip_path, sr)
    dur = len(y) / sr
    stems = separate_hpss(y, sr)
    results: List[StemResult] = []
    # Windows 파일명에 사용할 수 없는 문자 제거
    safe_clip_id = clip_id.replace(":", "-").replace("/", "-").replace("\\", "-")
    for name, sig in stems.items():
        stem_path = outdir / f"{safe_clip_id}_{name}.wav"
        save_wav(stem_path, sig, sr)
        snr = mask_snr(y, sig)
        fr = extract_frames(sig, sr)
        fp = fingerprint(sig, sr)
        fp_id = f"fp_{clip_id}_{name}"
        results.append(StemResult(
            name=name,
            path=str(stem_path),
            mask_snr_db=float(snr),
            frames=fr,
            fingerprint={"hash_count": fp["hash_count"], "index_id": fp_id, "index": fp["index"]}
        ))
    return ClipAnalysis(clip_id=clip_id, sensor_id=sensor_id, sr=sr, duration_sec=dur, stems=results)

def build_match_json(query_clip: ClipAnalysis, cand_clip: ClipAnalysis, query_stem_name="harmonic") -> Dict:
    qstem = next(s for s in query_clip.stems if s.name == query_stem_name)
    out = {
        "match_id": f"{query_clip.clip_id}{query_stem_name}_vs_{cand_clip.clip_id}_stems",
        "query": {"clip_id": query_clip.clip_id, "stem": qstem.name, "fp": qstem.fingerprint["index_id"]},
        "candidates": []
    }
    for s in cand_clip.stems:
        mc = match_fingerprints(qstem.fingerprint, s.fingerprint, cand_clip.clip_id, s.name, s.fingerprint["index_id"])
        out["candidates"].append(asdict(mc))
    return out

def decide_aggressor_victim(query_clip: ClipAnalysis, cand_clip: ClipAnalysis, match_json: Dict) -> Optional[Dict]:
    cands = match_json["candidates"]
    if not cands: return None
    good = [c for c in cands if c["same_source"]]
    if not good: return None
    best = max(good, key=lambda x: x["score"])
    qstem = next(s for s in query_clip.stems if s.name == match_json["query"]["stem"])
    bstem = next(s for s in cand_clip.stems if s.name == best["stem"])
    cmpm = align_and_compare(qstem.frames, bstem.frames, best["offset_sec"])
    hop = qstem.frames["hop_sec"]
    shift = int(round(best["offset_sec"] / hop))
    a_start = max(0, -shift); b_start = max(0, shift)
    n_overlap = min(qstem.frames["count"] - a_start, bstem.frames["count"] - b_start)
    if n_overlap <= 1: return None
    diffs = []
    for i in range(n_overlap):
        a_i = a_start + i; b_i = b_start + i
        diffs.append(qstem.frames["dbfs"][a_i] - bstem.frames["dbfs"][b_i])
    mean_diff = float(np.mean(diffs))
    if mean_diff > CONFIG["decision_db_margin"]:
        aggressor = query_clip.sensor_id; victim = cand_clip.sensor_id
    elif mean_diff < -CONFIG["decision_db_margin"]:
        aggressor = cand_clip.sensor_id; victim = query_clip.sensor_id
    else:
        aggressor = None; victim = None
    decision = {
        "comparison_id": f"cmp_{query_clip.clip_id}{qstem.name}_{cand_clip.clip_id}{bstem.name}",
        "aligned": {"offset_sec": cmpm["offset_sec"], "overlap_sec": cmpm["overlap_sec"]},
        "frame_metrics": {
            "mean_abs_dbfs_diff": cmpm["mean_abs_dbfs_diff"],
            "mfcc_cosine_mean": cmpm["mfcc_cosine_mean"],
            "band_energy_l1_mean": cmpm["band_energy_l1_mean"]
        },
        "decision": {
            "same_source": True,
            "aggressor": aggressor,
            "victim": victim,
            "rationale": [
                f"fingerprint_score>={round(best['score'],2)}",
                f"dbfs_diff_mean(101-102)={round(mean_diff,2)} dB",
                f"offset={round(best['offset_sec'], 3)}s (std={round(best['offset_std_sec'],3)}s)"
            ],
            "confidence": round(min(0.99, 0.5 + 0.5*best["score"]), 2)
        }
    }
    return decision

def main():
    ap = argparse.ArgumentParser(description="층간 소음 분석 파이프라인 - 코드 상단 FILE_CONFIG에서 파일 설정")
    ap.add_argument("--file1", default=FILE_CONFIG["file1"], help="첫 번째 파일")
    ap.add_argument("--file2", default=FILE_CONFIG["file2"], help="두 번째 파일")
    ap.add_argument("--outdir", default=FILE_CONFIG["output_dir"], help="출력 폴더")
    args = ap.parse_args()

    # 현재 시간 기준으로 YYMMDD_HHmmss 폴더 자동 생성
    now = datetime.now()
    session_folder = now.strftime("%y%m%d_%H%M%S")
    outdir = Path(args.outdir) / session_folder
    outdir.mkdir(parents=True, exist_ok=True)
    
    # 파일명에서 확장자 제거하여 ID로 사용
    file1_name = Path(args.file1).stem
    file2_name = Path(args.file2).stem
    
    print(f"=== 층간 소음 분석 시작 ===")
    print(f"세션 폴더: {session_folder}")
    print(f"파일 1: {args.file1}")
    print(f"파일 2: {args.file2}")
    print(f"출력 폴더: {outdir}")
    
    clip1 = analyze_clip(Path(args.file1), f"clip_{file1_name}", file1_name, outdir)
    clip2 = analyze_clip(Path(args.file2), f"clip_{file2_name}", file2_name, outdir)

    j1 = {"clip_id": clip1.clip_id, "sensor_id": clip1.sensor_id, "sr": clip1.sr, "duration_sec": clip1.duration_sec, "stems": [asdict(s) for s in clip1.stems]}
    j2 = {"clip_id": clip2.clip_id, "sensor_id": clip2.sensor_id, "sr": clip2.sr, "duration_sec": clip2.duration_sec, "stems": [asdict(s) for s in clip2.stems]}
    
    out_file1 = outdir / f"{file1_name}_analysis.json"
    out_file2 = outdir / f"{file2_name}_analysis.json"
    out_match = outdir / "fingerprint_match.json"
    out_decision = outdir / "comparison_decision.json"
    
    with open(out_file1, "w", encoding="utf-8") as f: json.dump(j1, f, ensure_ascii=False, indent=2, cls=NumpyEncoder)
    with open(out_file2, "w", encoding="utf-8") as f: json.dump(j2, f, ensure_ascii=False, indent=2, cls=NumpyEncoder)

    mjson = build_match_json(clip1, clip2, query_stem_name="harmonic")
    with open(out_match, "w", encoding="utf-8") as f: json.dump(mjson, f, ensure_ascii=False, indent=2, cls=NumpyEncoder)

    djson = decide_aggressor_victim(clip1, clip2, mjson)
    if djson is None: djson = {"decision": "insufficient_evidence"}
    with open(out_decision, "w", encoding="utf-8") as f: json.dump(djson, f, ensure_ascii=False, indent=2, cls=NumpyEncoder)

    print(f"\n=== 분석 완료 ===")
    print(f"결과 파일:")
    print(f"  - {out_file1}")
    print(f"  - {out_file2}")
    print(f"  - {out_match}")
    print(f"  - {out_decision}")

if __name__ == "__main__":
    main()
