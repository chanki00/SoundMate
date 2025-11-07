import os
import time
import queue
import threading
from collections import deque
from datetime import datetime, timedelta, timezone  # ← timezone 추가

import numpy as np
import sounddevice as sd
import soundfile as sf
import requests

# =========================
# 타임존 설정 (Asia/Seoul)
# =========================
KST = timezone(timedelta(hours=9))

def now_kst():
    """한국 시간 기준 현재 시각 반환"""
    return datetime.now(KST)

# =========================
# 설정값
# =========================
INPUT_DEVICE_INDEX = None   # 장치 인덱스(정수). None이면 기본 입력 장치
SAMPLE_RATE = 48000         # 16 kHz 권장
BLOCK_SIZE = 4096           # 콜백당 샘플 수
CHANNELS = 1                # 모노

# 앞/뒤로 저장 시간 (초)
PRE_ROLL_SEC = 3.0
POST_ROLL_SEC = 3.0

# 이벤트 길이 강제 컷(초). 0이면 제한 없음.
MAX_EVENT_SEC = 20.0

# 실시간 표시 주기(초)
PRINT_INTERVAL_SEC = 0.2

# 저장 폴더
CLIP_DIR = "clips"

# =========================
# [추가] 업로드 설정(서버는 AI팀이 제공)
# =========================
# AI팀이 제공할 엔드포인트 URL/토큰을 환경변수나 .env로 넣어서 구동하면 됨.
ROOM_ID     = int(os.getenv("ROOM_ID", "1"))  # 예시 기본값
API_ENDPOINT = os.getenv("NOISE_API_ENDPOINT", "http://111.237.107.89:51445/api/ai/noise-classify")
API_KEY      = os.getenv("INGEST_API_KEY")   # 없으면 전송 안 함
DEVICE_ID    = os.getenv("DEVICE_ID", "rpi-01")
REQUEST_TIMEOUT = 10  # seconds
RETRY_ON_FAIL = True  # 실패 시 로컬에 실패표시 파일 남김

# =========================
# 내부 상태
# =========================
pre_roll_frames = int(SAMPLE_RATE * PRE_ROLL_SEC)
post_roll_frames = int(SAMPLE_RATE * POST_ROLL_SEC)
max_event_frames = int(SAMPLE_RATE * MAX_EVENT_SEC) if MAX_EVENT_SEC > 0 else None

ring = deque(maxlen=pre_roll_frames)  # 사전 버퍼(앞 구간)
event_q = queue.Queue()
trigger_active = False
post_frames_left = 0
total_event_frames = 0
_last_print = 0.0
lock = threading.Lock()

# =========================
# 보정 파라미터 (dBFS → 추정 dBSPL)
# =========================
CAL_MODE   = "offset"  # "offset" | "affine"
CAL_OFFSET = 100.0     # 예: 휴대폰 60 dB, 프로그램 -40 dBFS → +100
CAL_A = 1.0
CAL_B = 100.0

def to_estimated_spl(dbfs: float) -> float:
    if dbfs == float("-inf"):
        return float("-inf")
    if CAL_MODE == "offset":
        return dbfs + CAL_OFFSET
    return CAL_A * dbfs + CAL_B

# =========================
# 트리거 기준 (SPL만 사용)
# =========================
THRESHOLD_SPL      = 70.0    # 트리거 기준 (보정된 dB)
RELEASE_MARGIN_SPL = 3.0     # 해제 히스테리시스(트리거 해제는 70-3=67 이하 유지)

# 센티널
END  = object()
QUIT = object()

def to_iso8601_z(dt: datetime) -> str:
    """Python datetime → ISO 8601(KST, ms 단위)"""
    # 이미 KST timezone aware이므로 그대로 포맷 (타임존 정보 포함)
    return dt.strftime("%Y-%m-%dT%H:%M:%S.%f")[:-3]

def fmt(t: datetime) -> str:
    # 화면용 시각 포맷 (현지 시간)
    return t.strftime("%H:%M:%S.%f")[:-3]

def rms_dbfs(x: np.ndarray) -> float:
    """float32(-1..1) 신호의 dBFS 계산"""
    x = x.astype(np.float32)
    rms = np.sqrt(np.mean(x * x) + 1e-12)
    return -np.inf if rms == 0 else 20.0 * np.log10(rms)

def compute_stats(audio: np.ndarray):
    """
    오디오(float32, -1..1) 전체에 대해:
      - peak dBFS (샘플 최대치 기반) → est.SPL
      - RMS dBFS (평균 제곱근) → est.SPL
    반환: (max_spl, avg_spl)
    """
    eps = 1e-12
    # 평균(RMS)
    rms = float(np.sqrt(np.mean(np.square(audio)) + eps))
    avg_dbfs = -float("inf") if rms == 0.0 else 20.0 * np.log10(rms + eps)
    avg_spl  = to_estimated_spl(avg_dbfs)

    # 최대(피크)
    peak = float(np.max(np.abs(audio)))
    peak_dbfs = -float("inf") if peak == 0.0 else 20.0 * np.log10(peak + eps)
    max_spl   = to_estimated_spl(peak_dbfs)

    return (max_spl, avg_spl)

def on_audio(indata, frames, time_info, status):
    """
    PortAudio 콜백: 실시간으로 레벨 측정 및 트리거 처리 (SPL 기준)
    """
    global trigger_active, post_frames_left, total_event_frames, _last_print
    if status:
        print(status)

    # 모노 추출
    mono = indata[:, 0].astype(np.float32)

    # 사전 버퍼 누적
    with lock:
        ring.extend(mono)

    # 보정된 SPL 계산
    level_dbfs = rms_dbfs(mono)
    level_spl  = to_estimated_spl(level_dbfs)

    # 실시간 표시
    now = time.monotonic()
    if now - _last_print >= PRINT_INTERVAL_SEC:
        print(
            f"est.SPL: {level_spl:6.2f} dB | state={'TRIG' if trigger_active else 'IDLE'}",
            end="\r"
        )
        _last_print = now

    threshold         = THRESHOLD_SPL
    release_threshold = THRESHOLD_SPL - RELEASE_MARGIN_SPL

    # 트리거 로직 (SPL 기준)
    with lock:
        if not trigger_active:
            if level_spl >= threshold:
                trigger_active     = True
                post_frames_left   = post_roll_frames
                total_event_frames = 0

                # 메타데이터(트리거/클립 시작 시각) 먼저 전달
                trigger_ts = now_kst()
                clip_start_ts = trigger_ts - timedelta(seconds=PRE_ROLL_SEC)
                event_q.put({
                    "type": "META",
                    "trigger_start": trigger_ts,
                    "clip_start": clip_start_ts,
                })

                pre = np.array(ring, dtype=np.float32)
                event_q.put(pre)           # 앞 구간
                event_q.put(mono.copy())   # 현재 블록
                total_event_frames += len(pre) + len(mono)
        else:
            event_q.put(mono.copy())
            total_event_frames += len(mono)

            if level_spl >= threshold:
                post_frames_left = post_roll_frames
            else:
                if level_spl <= release_threshold:
                    post_frames_left -= frames
                if post_frames_left < 0:
                    post_frames_left = 0

            # 최대 길이 초과 시 컷
            if max_event_frames is not None and total_event_frames >= max_event_frames:
                event_q.put(END)
                trigger_active = False
                return

            # post-roll 소진 시 종료
            if post_frames_left == 0:
                event_q.put(END)
                trigger_active = False

def clamp_int_db(x: float) -> int:
    # 0~200 사이 정수로 보정
    try:
        v = int(round(x))
    except Exception:
        v = 0
    return max(0, min(200, v))

def to_iso_ms(dt: datetime) -> str:
    """전송용: ISO-8601 UTC(ms) + 'Z'"""
    return to_iso8601_z(dt)

def send_event(path: str, avg_spl: float, max_spl: float, start_dt: datetime):
    """
    AI 스펙에 맞춰 전송:
      file: UploadFile
      avg_db: int (0~200)
      max_db: int (0~200)
      start_time: datetime (ISO-8601)
      room_id: int
    """
    if not API_ENDPOINT or API_ENDPOINT.startswith("http://AI_TEAM_SERVER"):
        print("[UPLOAD-SKIP] API_ENDPOINT 미설정")
        return

    files = {
        "file": (os.path.basename(path), open(path, "rb"), "audio/wav")  # ← 키 이름 'file'
    }
    data = {
        "avg_db":   str(clamp_int_db(avg_spl)),
        "max_db":   str(clamp_int_db(max_spl)),
        "start_time": to_iso_ms(start_dt),  # ← 자동으로 2025-..Z 형식
        "room_id":  str(ROOM_ID),
    }
    headers = {}
    if API_KEY:
        headers["Authorization"] = f"Bearer {API_KEY}"

    try:
        r = requests.post(API_ENDPOINT, data=data, files=files, headers=headers, timeout=REQUEST_TIMEOUT)
        print(f"[UPLOAD] {r.status_code} {r.text[:120]}...")
        if r.status_code >= 400 and RETRY_ON_FAIL:
            mark_failed_copy(path)
    except Exception as e:
        print(f"[UPLOAD-ERROR] {e}")
        if RETRY_ON_FAIL:
            mark_failed_copy(path)
    finally:
        try:
            files["file"][1].close()
        except Exception:
            pass

def mark_failed_copy(path: str):
    failed_dir = os.path.join(CLIP_DIR, "failed")
    os.makedirs(failed_dir, exist_ok=True)
    base = os.path.basename(path)
    dst = os.path.join(failed_dir, base)
    if not os.path.exists(dst):
        with open(path, "rb") as src, open(dst, "wb") as out:
            out.write(src.read())
        print(f"[UPLOAD-RETRY-QUEUED] {dst}")

def writer_worker():
    os.makedirs(CLIP_DIR, exist_ok=True)
    chunks = []
    meta = None  # {"trigger_start": datetime, "clip_start": datetime}

    while True:
        item = event_q.get()

        if item is QUIT:
            break

        if item is END:
            if chunks:
                audio = np.concatenate(chunks).astype(np.float32)
                # 종료 시각 (End)
                clip_end_ts = now_kst()

                # 통계 계산 (보정된 SPL 기준)
                max_spl, avg_spl = compute_stats(audio)

                # 파일 저장
                path, dur = save_clip(audio)

                # 메타 꺼내기
                trigger_ts    = meta.get("trigger_start") if meta else None
                clip_start_ts = meta.get("clip_start") if meta else None

                # 원하는 순서 + 통계 출력
                print(
                    f"\n[CLIP INFO] "
                    f"Start={to_iso8601_z(clip_start_ts) if clip_start_ts else 'N/A'} | "
                    f"TriggerStart={to_iso8601_z(trigger_ts) if trigger_ts else 'N/A'} | "
                    f"End={to_iso8601_z(clip_end_ts)} | "
                    f"Max={max_spl:4.1f} dB | Avg={avg_spl:4.1f} dB"
                )
                print(f"[SAVED] {path} ({dur:.2f}s)")

                # ---- 이벤트 종료 시 서버 전송 (AI팀 스펙) ----
                # start_time은 이벤트 시작 시점으로 해석 → trigger_start 우선
                start_for_api = (meta.get("trigger_start") if meta else None) or clip_start_ts
                if start_for_api is None:
                    start_for_api = clip_end_ts  # 최후의 보정(없을 리는 거의 없지만 방어)

                # AI팀 스펙: send_event(path, avg_spl, max_spl, start_time)
                send_event(path, avg_spl, max_spl, start_for_api)

                # 초기화
                chunks = []
                meta = None
            continue

        if isinstance(item, dict) and item.get("type") == "META":
            meta = item
            continue

        if isinstance(item, np.ndarray):
            chunks.append(item)
            continue

        # 기타 타입은 무시


def save_clip(audio: np.ndarray):
    ts = now_kst().strftime("%Y%m%d_%H%M%S_%f")
    path = os.path.join(CLIP_DIR, f"clip_{ts}.wav")
    sf.write(path, audio, SAMPLE_RATE, subtype="PCM_16")
    dur = len(audio) / float(SAMPLE_RATE)
    return path, dur

def main():
    print("🎤 실시간 트리거 녹음 시작 (Ctrl+C로 종료)")
    print("   - 기준(SPL):", THRESHOLD_SPL, "dB")
    print("   - 앞/뒤 저장(초):", PRE_ROLL_SEC, "/", POST_ROLL_SEC)
    print("   - 장치:", INPUT_DEVICE_INDEX, "(None=기본 입력)")

    t = threading.Thread(target=writer_worker, daemon=True)
    t.start()

    try:
        with sd.InputStream(
            device=INPUT_DEVICE_INDEX,
            samplerate=SAMPLE_RATE,
            blocksize=BLOCK_SIZE,
            channels=CHANNELS,
            dtype="float32",
            callback=on_audio,
            latency=0.15,
        ):
            while True:
                time.sleep(0.5)
    except KeyboardInterrupt:
        print("\n정리 중...")
    finally:
        event_q.put(QUIT)
        t.join(timeout=2)

if __name__ == "__main__":
    main()
