from pydantic import BaseModel, Field
from typing import List, Dict, Any

class NoiseClassifyRequest(BaseModel):
    """소음 분류 요청 스키마"""
    time: str = Field(..., description="녹음 시각 (예: 2025-10-28 13:00)")
    room: str = Field(..., description="호수 (예: 101호)")

class NoiseClassifyResult(BaseModel):
    """소음 분류 결과 스키마"""
    label: str = Field(..., description="소음 분류 라벨 (예: 발걸음소리, 피아노, 드럼)")
    score: float = Field(..., description="소음 분류 점수 (0.0 ~ 1.0)")

class NoiseClassifyResponse(BaseModel):
    """소음 분류 응답 스키마"""
    room: str = Field(..., description="호수 (예: 101호)")
    time: str = Field(..., description="녹음 시각 (예: 2025-10-28 13:00)")
    results: List[NoiseClassifyResult] = Field(..., description="소음 분류 결과 리스트")
