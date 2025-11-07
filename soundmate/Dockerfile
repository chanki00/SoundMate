# =============================================================================
# Stage 1: Base - Python + CUDA 관련 시스템 설정
# =============================================================================
FROM python:3.10-slim AS base

# 기본 환경 설정
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1

# curl 설치 (healthcheck용)
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app

# =============================================================================
# Stage 2: Dependencies - Python 패키지 설치
# =============================================================================
FROM base AS deps

COPY requirements.txt ./

RUN pip install --no-cache-dir -r requirements.txt


# =============================================================================
# Stage 3: Runtime - 실행 환경
# =============================================================================
FROM deps AS runtime

# 코드 복사
COPY app/ ./app/
COPY models/ ./models/

# 비root 사용자 생성 및 권한 설정 (보안 강화)
RUN useradd -m -u 1000 appuser && \
    chown -R appuser:appuser /app

# 비root 사용자로 전환
USER appuser

# CUDA 관련 so 라이브러리 경로를 LD_LIBRARY_PATH에 추가
# TensorFlow GPU가 NVIDIA 라이브러리를 찾을 수 있도록 설정
# ENV LD_LIBRARY_PATH="/usr/local/lib/python3.10/site-packages/nvidia/cudnn/lib:\
# /usr/local/lib/python3.10/site-packages/nvidia/cublas/lib:\
# /usr/local/lib/python3.10/site-packages/nvidia/cufft/lib:\
# /usr/local/lib/python3.10/site-packages/nvidia/curand/lib:\
# /usr/local/lib/python3.10/site-packages/nvidia/cusolver/lib:\
# /usr/local/lib/python3.10/site-packages/nvidia/cusparse/lib:\
# /usr/local/lib/python3.10/site-packages/nvidia/cuda_runtime/lib:\
# /usr/local/lib/python3.10/site-packages/nvidia/cuda_nvjitlink/lib:\
# /usr/local/lib/python3.10/site-packages/nvidia/cuda_cupti/lib:\
# /usr/local/lib/python3.10/site-packages/nvidia/nccl/lib:${LD_LIBRARY_PATH}"

# 포트 노출
EXPOSE 8000

# 환경 변수 (기본값, 실행 시 오버라이드 가능)
ENV WEB_CONCURRENCY=2 \
    WORKER_CLASS="uvicorn.workers.UvicornWorker" \
    TIMEOUT=90

# 헬스체크
HEALTHCHECK --interval=30s --timeout=5s --start-period=40s --retries=3 \
    CMD curl -fsS http://localhost:8000/health || exit 1

# Gunicorn + Uvicorn Worker로 실행
# CMD ["sh", "-c", "gunicorn app.main:app -k $WORKER_CLASS -w $WEB_CONCURRENCY -b 0.0.0.0:8000 --timeout $TIMEOUT"]

# Uvicorn으로 FastAPI 실행 (timeout 120초)
CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "34210", "--timeout-keep-alive", "120"]

# docker build -t soundmate-api:latest .
# docker run -d --gpus all --name soundmate-ai -p 34210:34210 soundmate-api