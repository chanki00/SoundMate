# app/main.py
from datetime import datetime
from fastapi import FastAPI, UploadFile, File, Form, HTTPException
from app.core.config import settings
from app.core.middleware import setup_middlewares
from app.core.startup import register_startup_events
from app.schemas.noise_classify import NoiseClassifyResponse, NoiseClassification
from app.schemas.fingerprint import FingerprintRequest
from app.inference.fingerprint import get_flat_fingerprint_list, create_fingerprint_items
import httpx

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

@app.post("/api/ai/noise-classify", tags=["Noise Classification"])
async def noise_classify(
    file: UploadFile = File(...),
    avg_db: int = Form(..., ge=0, le=200),
    max_db: int = Form(..., ge=0, le=200),
    start_time: datetime = Form(...),
    room_id: int = Form(...)
):
    # 분류기 가져오기
    model = getattr(app.state, "model", None)
    if model is None:
        raise HTTPException(status_code=500, detail="Model not loaded")

    if avg_db > max_db:
        raise HTTPException(status_code=422, detail="avg_db는 max_db 이하여야 합니다.")

    audio_bytes = await file.read()
    
    # 1. 소음 분류 예측
    try:
        predictions = model.predict(audio_bytes, top_k=5)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Model prediction failed: {e}")

    # 2. 핑거프린트 추출
    try:
        fp_list = get_flat_fingerprint_list(audio_bytes)
        print(f"✅ Fingerprint 생성 성공: {len(fp_list)}개")
    except Exception as e:
        print(f"⚠️ Fingerprint 생성 실패: {e}")
        fp_list = []  # 실패해도 계속 진행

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
    try:
        async with httpx.AsyncClient(timeout=10.0) as client:
            # 첫 번째 API 호출 - noise-event
            resp1 = await client.post(noise_event_url, json=noise_event_payload)
            if resp1.status_code >= 400:
                raise HTTPException(status_code=resp1.status_code, detail=f"Noise event API 오류: {resp1.text}")
            
            # 204 No Content - 임계값 미만인 경우
            if resp1.status_code == 204:
                return {"message": "소음이 임계값 미만입니다."}
            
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
            resp2 = await client.post(noise_type_url, json=noise_type_payload)
            if resp2.status_code >= 400:
                raise HTTPException(status_code=resp2.status_code, detail=f"Noise type API 오류: {resp2.text}")
            
            # 세 번째 API - 핑거프린트 정보 전송 (있는 경우에만)
            resp3_data = None
            if fp_list:
                try:
                    fingerprint_url = f"{BE_BASE_URL}/api/sound/fingerprint"
                    
                    # FingerprintItem 리스트 생성 (변환 함수 사용)
                    fingerprint_items = create_fingerprint_items(fp_list)
                    
                    # FingerprintRequest 객체 생성
                    fingerprint_request = FingerprintRequest(
                        sound_data_id=sound_data_id,
                        fingerprints=fingerprint_items
                    )
                    
                    # JSON으로 변환 (camelCase 자동 변환)
                    fingerprint_payload = fingerprint_request.model_dump(mode='json', by_alias=True)
                    
                    # 세 번째 API 호출 - fingerprint
                    resp3 = await client.post(fingerprint_url, json=fingerprint_payload)
                    if resp3.status_code >= 400:
                        print(f"⚠️ Fingerprint API 오류: {resp3.text}")
                        # 핑거프린트 실패는 치명적이지 않으므로 계속 진행
                    else:
                        resp3_data = resp3.json()
                        print(f"✅ Fingerprint 저장 성공: {len(fp_list)}개")
                
                except Exception as e:
                    print(f"⚠️ Fingerprint 전송 실패: {e}")
                    # 핑거프린트 실패는 치명적이지 않으므로 계속 진행
            else:
                print("ℹ️ Fingerprint 없음 - 전송 스킵")
            
    except httpx.RequestError as e:
        raise HTTPException(status_code=502, detail=f"Backend API 연결 실패: {e!s}")

    return {
        "noise_event": resp1_data,
        "noise_type": resp2.json(),
        "fingerprint": resp3_data if resp3_data else {"message": "fingerprint not available"},
        "fingerprint_count": len(fp_list)
    }

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("app.main:app", host="0.0.0.0", port=8000, reload=True)

# uvicorn app.main:app --reload