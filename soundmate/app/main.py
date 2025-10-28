from fastapi import FastAPI, UploadFile, File, Form
from fastapi.middleware.cors import CORSMiddleware

from app.core.config import settings
from app.schemas.noise_classify import NoiseClassifyResponse, NoiseClassifyResult
from app.inference.engine_h5 import H5AudioClassifier

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description=settings.DESCRIPTION,
)

# CORS 설정
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# 모델을 서버 기동 시 1회 로드
engine = H5AudioClassifier()

@app.get("/health")
async def health_check():
    return {"status": "healthy"}


@app.post("/ai/noise-classify", response_model=NoiseClassifyResponse, tags=["Noise Classification"])
async def noise_classify(
    file: UploadFile = File(..., description="분석할 오디오 파일"),
    time: str = Form(..., description="녹음 시각 (예: 2025-10-28 13:00)"),
    room: str = Form(..., description="호수 (예: 101호)")
):
    """
    학습된 모델을 사용해 소리 종류를 분류하는 API.
    - 입력: 파일, 시간, 호수
    - 출력: 예측된 소음 종류(label)와 확률(score)
    """
    audio_bytes = await file.read()
    results = engine.predict(audio_bytes, top_k=5)

    response = NoiseClassifyResponse(
        room=room,
        time=time,
        results=[NoiseClassifyResult(**r) for r in results]
    )
    return response


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "app.main:app",
        host="0.0.0.0",
        port=8000,
        reload=True
    )

