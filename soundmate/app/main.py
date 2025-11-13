# app/main.py
from datetime import datetime
from fastapi import FastAPI, UploadFile, File, Form, HTTPException, Query
from app.core.config import settings
from app.core.middleware import setup_middlewares
from app.core.startup import register_startup_events
from app.schemas.noise_classify import NoiseClassifyResponse, NoiseClassification
from app.schemas.fingerprint import FingerprintRequest
from app.inference.fingerprint import get_flat_fingerprint_list_from_waveform, create_fingerprint_items
from app.utils.audio import load_audio_from_bytes
import httpx
import time
import json
from pathlib import Path

BE_BASE_URL = getattr(settings, "BE_BASE_URL", "http://k13b106.p.ssafy.io:8080")

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=settings.DESCRIPTION,
)

setup_middlewares(app)
register_startup_events(app)

@app.get("/health")
async def health_check():
    return {"status": "healthy"}

@app.post("/api/ai/victim-check", tags=["Victim Check"])
async def victim_check(
    file: UploadFile = File(...),
    avg_db: int = Form(..., ge=0, le=200),
    max_db: int = Form(..., ge=0, le=200),
    start_time: datetime = Form(...),
    room_id: int = Form(...)
):
    """
    피해자 체크 API - 소음 분류 없이 핑거프린트만 생성하여 전송
    """
    # ⏱️ 전체 시작 시간
    total_start = time.time()
    timings = {}
    
    if avg_db > max_db:
        raise HTTPException(status_code=422, detail="avg_db는 max_db 이하여야 합니다.")

    audio_bytes = await file.read()
    
    # 1. 오디오 로딩
    load_start = time.time()
    try:
        y, sr = load_audio_from_bytes(audio_bytes, target_sr=16000)
        timings["audio_loading"] = round(time.time() - load_start, 3)
        print(f"🎵 [피해자] 오디오 로딩 완료: {len(y)/sr:.2f}초, {sr}Hz ({timings['audio_loading']}s)")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Audio loading failed: {e}")
    
    # 2. 핑거프린트 추출 (소음 분류 생략)
    fp_start = time.time()
    try:
        fp_list = get_flat_fingerprint_list_from_waveform(y, sr)
        timings["fingerprint_generation"] = round(time.time() - fp_start, 3)
        print(f"✅ [피해자] Fingerprint 생성 성공: {len(fp_list)}개 ({timings['fingerprint_generation']}s)")
        
        # 처음 10개 핑거프린트 로그 출력 (디버깅용)
        if fp_list:
            print("=" * 50)
            print("📌 [피해자] Fingerprint 샘플 (처음 10개):")
            for i, fp in enumerate(fp_list[:10], 1):
                print(f"  [{i}] {fp}")
            print("=" * 50)
    except Exception as e:
        print(f"⚠️ [피해자] Fingerprint 생성 실패: {e}")
        fp_list = []

    # 마이크로세컨드 -> 밀리세컨드
    def to_ms(dt: datetime) -> datetime:
        return dt.replace(microsecond=(dt.microsecond // 1000) * 1000)

    # 3. 백엔드 API로 데이터 전송 (핑거프린트 + 소음 정보 통합)
    api_start = time.time()
    
    if not fp_list:
        timings["total"] = round(time.time() - total_start, 3)
        return {
            "message": "핑거프린트가 생성되지 않았습니다.",
            "fingerprint_count": 0,
            "timings": timings
        }
    
    # Fingerprint를 hash별로 그룹화 (백엔드 형식)
    from collections import defaultdict
    
    fingerprints_dict = {
        "harmonic": {"hashes": defaultdict(list)},
        "percussive": {"hashes": defaultdict(list)}
    }
    
    # fp_list: [(stem_type, hash_value, time_offset), ...]
    for stem_type, hash_value, time_offset in fp_list:
        if stem_type in fingerprints_dict:
            fingerprints_dict[stem_type]["hashes"][hash_value].append(time_offset)
    
    # defaultdict를 일반 dict로 변환
    fingerprints_dict["harmonic"]["hashes"] = dict(fingerprints_dict["harmonic"]["hashes"])
    fingerprints_dict["percussive"]["hashes"] = dict(fingerprints_dict["percussive"]["hashes"])
    
    harmonic_count = sum(len(times) for times in fingerprints_dict['harmonic']['hashes'].values())
    percussive_count = sum(len(times) for times in fingerprints_dict['percussive']['hashes'].values())
    
    # 전송될 payload 확인
    harmonic_hash_count = len(fingerprints_dict['harmonic']['hashes'])
    percussive_hash_count = len(fingerprints_dict['percussive']['hashes'])
    
    print("=" * 50)
    print(f"📤 [피해자] Victim Search API 전송")
    print(f"📤 victimRoomId: {room_id}, victimTime: {to_ms(start_time).isoformat()}")
    print(f"📤 avgDb: {avg_db}, maxDb: {max_db}")
    print(f"📤 Harmonic: {harmonic_hash_count}개 hash, {harmonic_count}개 fingerprint")
    print(f"📤 Percussive: {percussive_hash_count}개 hash, {percussive_count}개 fingerprint")
    print("📤 Harmonic 샘플 (처음 3개 hash):")
    for i, (hash_key, times) in enumerate(list(fingerprints_dict['harmonic']['hashes'].items())[:3], 1):
        print(f"  [{i}] {hash_key}: {times}")
    print("📤 Percussive 샘플 (처음 3개 hash):")
    for i, (hash_key, times) in enumerate(list(fingerprints_dict['percussive']['hashes'].items())[:3], 1):
        print(f"  [{i}] {hash_key}: {times}")
    print("=" * 50)
    
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            fingerprint_url = f"{BE_BASE_URL}/api/sound/victim-search"
            
            # 피해자용 핑거프린트 payload (소음 정보 포함)
            victim_payload = {
                "victimRoomId": room_id,
                "victimTime": to_ms(start_time).isoformat(),
                "avgDb": avg_db,
                "maxDb": max_db,
                "fingerprints": fingerprints_dict
            }
            
            # API 호출 - victim-search
            resp = await client.post(fingerprint_url, json=victim_payload)
            timings["api_victim_search"] = round(time.time() - api_start, 3)
            
            if resp.status_code >= 400:
                print(f"⚠️ [피해자] Victim Search API 오류: {resp.text}")
                raise HTTPException(status_code=resp.status_code, detail=f"Victim search API 오류: {resp.text}")
            
            resp_data = resp.json()
            print(f"✅ [피해자] Victim Search 완료: Harmonic {harmonic_hash_count}개 hash ({harmonic_count}개), Percussive {percussive_hash_count}개 hash ({percussive_count}개)")
            
    except httpx.RequestError as e:
        raise HTTPException(status_code=502, detail=f"Backend API 연결 실패: {e!s}")
    
    # 전체 처리 시간
    timings["total"] = round(time.time() - total_start, 3)
    
    print("=" * 50)
    print(f"⏱️ [피해자] 처리 시간 요약:")
    print(f"  - 오디오 로딩: {timings['audio_loading']}s")
    print(f"  - 핑거프린트: {timings['fingerprint_generation']}s")
    print(f"  - API 호출: {timings['api_victim_search']}s")
    print(f"  - 전체: {timings['total']}s")
    print("=" * 50)
    
    return {
        "result": resp_data,
        "fingerprint_count": len(fp_list),
        "timings": timings
    }

@app.post("/api/ai/noise-classify", tags=["Noise Classification"])
async def noise_classify(
    file: UploadFile = File(...),
    avg_db: int = Form(..., ge=0, le=200),
    max_db: int = Form(..., ge=0, le=200),
    start_time: datetime = Form(...),
    room_id: int = Form(...)
):
    # ⏱️ 전체 시작 시간
    total_start = time.time()
    timings = {}
    
    # 분류기 가져오기
    model = getattr(app.state, "model", None)
    if model is None:
        raise HTTPException(status_code=500, detail="Model not loaded")

    if avg_db > max_db:
        raise HTTPException(status_code=422, detail="avg_db는 max_db 이하여야 합니다.")

    audio_bytes = await file.read()
    
    # 0. 오디오 로딩 (한 번만 수행) ⚡ 최적화
    load_start = time.time()
    try:
        y, sr = load_audio_from_bytes(audio_bytes, target_sr=16000)
        timings["audio_loading"] = round(time.time() - load_start, 3)
        print(f"🎵 오디오 로딩 완료: {len(y)/sr:.2f}초, {sr}Hz ({timings['audio_loading']}s)")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Audio loading failed: {e}")
    
    # 1. 소음 분류 예측 (waveform 재사용)
    classify_start = time.time()
    try:
        predictions = model.predict_from_waveform(y, top_k=5)
        timings["noise_classification"] = round(time.time() - classify_start, 3)
        print(f"🔍 소음 분류 완료 ({timings['noise_classification']}s)")
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Model prediction failed: {e}")

    # 2. 핑거프린트 추출 (waveform 재사용)
    fp_start = time.time()
    try:
        fp_list = get_flat_fingerprint_list_from_waveform(y, sr)
        timings["fingerprint_generation"] = round(time.time() - fp_start, 3)
        print(f"✅ Fingerprint 생성 성공: {len(fp_list)}개 ({timings['fingerprint_generation']}s)")
        
        # 처음 10개 핑거프린트 로그 출력 (디버깅용)
        if fp_list:
            print("=" * 50)
            print("📌 Fingerprint 샘플 (처음 10개):")
            for i, fp in enumerate(fp_list[:10], 1):
                print(f"  [{i}] {fp}")
            print("=" * 50)
    except Exception as e:
        print(f"⚠️ Fingerprint 생성 실패: {e}")
        fp_list = []  # 실패해도 계속 진행
        timings["fingerprint_generation"] = round(time.time() - fp_start, 3)

    # 마이크로세컨드 -> 밀리세컨드
    def to_ms(dt: datetime) -> datetime:
        return dt.replace(microsecond=(dt.microsecond // 1000) * 1000)

    # 소음 분류 결과를 NoiseClassification 객체로 변환
    classifications = [
        NoiseClassification(label=pred["label"], score=pred["score"])
        for pred in predictions
    ]

    # NoiseClassifyResponse 객체 생성
    noise_response = NoiseClassifyResponse(
        room_id=room_id,
        started_at=to_ms(start_time),
        avg_db=avg_db,
        max_db=max_db,
        # fingerprint=fingerprint
    )

    # 첫 번째 API - 소음 이벤트 정보 전송
    noise_event_url = f"{BE_BASE_URL}/api/sound/noise-event"
    noise_event_payload = noise_response.model_dump(mode='json', by_alias=True)
    # print("=" * 50)
    # print("noise_event_payload:")
    # print(noise_event_payload)
    # print("=" * 50)

    # 비동기 HTTP 호출
    api_start = time.time()
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            # 첫 번째 API 호출 - noise-event
            api1_start = time.time()
            resp1 = await client.post(noise_event_url, json=noise_event_payload)
            timings["api_noise_event"] = round(time.time() - api1_start, 3)
            
            if resp1.status_code >= 400:
                raise HTTPException(status_code=resp1.status_code, detail=f"Noise event API 오류: {resp1.text}")
            
            # 204 No Content - 임계값 미만인 경우
            if resp1.status_code == 204:
                timings["total"] = round(time.time() - total_start, 3)
                return {
                    "message": "소음이 임계값 미만입니다.",
                    "timings": timings
                }
            
            # 첫 번째 API 응답에서 soundDataId 추출
            resp1_data = resp1.json()
            sound_data_id = resp1_data.get("soundDataId")
            if sound_data_id is None:
                raise HTTPException(status_code=500, detail="soundDataId를 응답에서 찾을 수 없습니다.")
            
            # 두 번째 API - 분류 타입 정보 전송
            noise_type_url = f"{BE_BASE_URL}/api/sound/noise-type"
            # Spring Backend 형식으로 변환: score(0~1) → predictedValue(0~100%)
            noise_type_payload = {
                "soundDataId": sound_data_id,
                "items": [c.to_spring_format() for c in classifications]
            }
            # print("=" * 50)
            # print("noise_type_payload:")
            # print(noise_type_payload)
            # print("=" * 50)
            
            # 두 번째 API 호출 - noise-type
            api2_start = time.time()
            resp2 = await client.post(noise_type_url, json=noise_type_payload)
            timings["api_noise_type"] = round(time.time() - api2_start, 3)
            
            if resp2.status_code >= 400:
                raise HTTPException(status_code=resp2.status_code, detail=f"Noise type API 오류: {resp2.text}")
            
            # 세 번째 API - 핑거프린트 정보 전송 (있는 경우에만)
            resp3_data = None
            if fp_list:
                try:
                    fingerprint_url = f"{BE_BASE_URL}/api/sound/fingerprint"
                    
                    # FingerprintItem을 stem별로 그룹화 (변환 함수 사용)
                    grouped_items = create_fingerprint_items(fp_list)
                    
                    # StemFingerprints 객체 생성
                    from app.schemas.fingerprint import StemFingerprints
                    stems = StemFingerprints(
                        harmonic=grouped_items.get('harmonic', []),
                        percussive=grouped_items.get('percussive', [])
                    )
                    
                    # FingerprintRequest 객체 생성
                    fingerprint_request = FingerprintRequest(
                        sound_data_id=sound_data_id,
                        stems=stems
                    )
                    
                    # JSON으로 변환 (camelCase 자동 변환)
                    fingerprint_payload = fingerprint_request.model_dump(mode='json', by_alias=True)
                    
                    # 전송될 payload 확인
                    print("=" * 50)
                    print(f"📤 Fingerprint API 전송 - soundDataId: {sound_data_id}")
                    harmonic_count = len(fingerprint_payload.get('stems', {}).get('harmonic', []))
                    percussive_count = len(fingerprint_payload.get('stems', {}).get('percussive', []))
                    print(f"📤 Harmonic: {harmonic_count}개, Percussive: {percussive_count}개")
                    print("📤 Harmonic 샘플 (처음 3개):")
                    for i, item in enumerate(fingerprint_payload.get('stems', {}).get('harmonic', [])[:3], 1):
                        print(f"  [{i}] {item}")
                    print("📤 Percussive 샘플 (처음 3개):")
                    for i, item in enumerate(fingerprint_payload.get('stems', {}).get('percussive', [])[:3], 1):
                        print(f"  [{i}] {item}")
                    print("=" * 50)
                    
                    # 세 번째 API 호출 - fingerprint
                    api3_start = time.time()
                    resp3 = await client.post(fingerprint_url, json=fingerprint_payload)
                    timings["api_fingerprint"] = round(time.time() - api3_start, 3)
                    
                    if resp3.status_code >= 400:
                        print(f"⚠️ Fingerprint API 오류: {resp3.text}")
                        # 핑거프린트 실패는 치명적이지 않으므로 계속 진행
                    else:
                        resp3_data = resp3.json()
                        print(f"✅ Fingerprint 저장 성공: Harmonic {harmonic_count}개, Percussive {percussive_count}개")
                
                except Exception as e:
                    print(f"⚠️ Fingerprint 전송 실패: {e}")
                    # 핑거프린트 실패는 치명적이지 않으므로 계속 진행
            else:
                print("ℹ️ Fingerprint 없음 - 전송 스킵")
                timings["api_fingerprint"] = 0.0
            
    except httpx.RequestError as e:
        raise HTTPException(status_code=502, detail=f"Backend API 연결 실패: {e!s}")
    
    # 전체 API 호출 시간
    timings["api_total"] = round(time.time() - api_start, 3)
    
    # 전체 처리 시간
    timings["total"] = round(time.time() - total_start, 3)
    
    print("=" * 50)
    print(f"⏱️ 처리 시간 요약:")
    print(f"  - 오디오 로딩: {timings['audio_loading']}s")
    print(f"  - 소음 분류: {timings['noise_classification']}s")
    print(f"  - 핑거프린트: {timings['fingerprint_generation']}s")
    print(f"  - API 호출: {timings['api_total']}s")
    print(f"  - 전체: {timings['total']}s")
    print("=" * 50)
    
    return {
        "noise_event": resp1_data,
        "noise_type": resp2.json(),
        "fingerprint": resp3_data if resp3_data else {"message": "fingerprint not available"},
        "fingerprint_count": len(fp_list),
        "timings": timings
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)

# uvicorn app.main:app --reload