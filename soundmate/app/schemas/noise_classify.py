from pydantic import BaseModel, Field
from datetime import datetime
from typing import List

# ============================
# 소음 분류 결과
# ============================
class NoiseClassification(BaseModel):
    """개별 소음 분류 결과"""
    label: str = Field(..., description="소음 종류 (예: 발걸음, 대화, 문소리 등)")
    score: float = Field(..., ge=0, le=1, description="확률 점수 (0~1)")

    # 예시
    # {
    #     "label": "발걸음",
    #     "score": 0.85
    # }


# ============================
# 요청 (Request)
# ============================
class NoiseClassifyRequest(BaseModel):
    """소음 분석 요청 스키마"""

    avg_db: float = Field(..., ge=0, le=200, description="평균 dB(A)")
    max_db: float = Field(..., ge=0, le=200, description="최대 dB(A)")
    start_time: datetime = Field(..., description="녹음 시작 시각 (ms 단위까지 포함)")
    room_id: int = Field(..., ge=1, description="호실/방 식별자 (roomId)")

    # 예시
    # {
    #     "avg_db": 68.5,
    #     "max_db": 75.2,
    #     "start_time": "2025-11-05T13:02:17.123+09:00",
    #     "room_id": 101
    # }


# ============================
# 응답 (Response) - 기본
# ============================
class NoiseClassifyResponse(BaseModel):
    """소음 분석 결과 응답 스키마 (기본)"""

    avg_db: float = Field(..., ge=0, le=200, description="평균 dB(A)")
    max_db: float = Field(..., ge=0, le=200, description="최대 dB(A)")
    start_time: datetime = Field(..., description="녹음 시작 시각 (ms 단위까지 포함)")
    room_id: int = Field(..., ge=1, description="호실/방 식별자 (roomId)")

    # 예시
    # {
    #     "avg_db": 68.5,
    #     "max_db": 75.2,
    #     "start_time": "2025-11-05T13:02:17.123+09:00",
    #     "room_id": 101
    # }


# ============================
# 응답 (Response) - 분류 결과 포함
# ============================
class NoiseClassifyWithResult(BaseModel):
    """소음 분석 결과 응답 스키마 (분류 결과 포함)"""

    avg_db: float = Field(..., ge=0, le=200, description="평균 dB(A)")
    max_db: float = Field(..., ge=0, le=200, description="최대 dB(A)")
    start_time: datetime = Field(..., description="녹음 시작 시각 (ms 단위까지 포함)")
    room_id: int = Field(..., ge=1, description="호실/방 식별자 (roomId)")
    classifications: List[NoiseClassification] = Field(..., description="소음 분류 결과 (확률 높은 순)")

    # 예시
    # {
    #     "avg_db": 68.5,
    #     "max_db": 75.2,
    #     "start_time": "2025-11-05T13:02:17.123+09:00",
    #     "room_id": 101,
    #     "classifications": [
    #         {"label": "발걸음", "score": 0.85},
    #         {"label": "대화", "score": 0.75},
    #         {"label": "문소리", "score": 0.60}
    #     ]
    # }
