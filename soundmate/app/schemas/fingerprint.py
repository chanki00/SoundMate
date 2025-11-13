from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional, Dict

# ============================
# 핑거프린트 관련 스키마
# ============================

class FingerprintItem(BaseModel):
    """개별 핑거프린트 항목 (stem 타입 없음) - Spring Backend 호환"""
    hash_value: str = Field(..., description="핑거프린트 해시 값 (예: 20_9_6)", serialization_alias="hashValue")
    time_offset: float = Field(..., ge=0, description="시간 오프셋 (초)", serialization_alias="timeOffset")
    
    model_config = ConfigDict(populate_by_name=True)

    # Spring Backend로 전송 시:
    # {
    #     "hashValue": "20_9_6",
    #     "timeOffset": 0.048
    # }


class StemFingerprints(BaseModel):
    """Stem별 핑거프린트 그룹"""
    harmonic: List[FingerprintItem] = Field(default_factory=list, description="Harmonic 핑거프린트")
    percussive: List[FingerprintItem] = Field(default_factory=list, description="Percussive 핑거프린트")
    
    model_config = ConfigDict(populate_by_name=True)


class FingerprintRequest(BaseModel):
    """핑거프린트 저장 요청 스키마 (가해자용) - Spring Backend 호환"""
    sound_data_id: int = Field(..., ge=1, description="소음 데이터 ID", serialization_alias="soundDataId")
    stems: StemFingerprints = Field(..., description="Stem별 핑거프린트")
    
    model_config = ConfigDict(populate_by_name=True)

    # Spring Backend로 전송 시:
    # {
    #     "soundDataId": 123,
    #     "stems": {
    #         "harmonic": [
    #             {
    #                 "hashValue": "20_9_6",
    #                 "timeOffset": 0.048
    #             },
    #             {
    #                 "hashValue": "9_8_17",
    #                 "timeOffset": 0.16
    #             }
    #         ],
    #         "percussive": [
    #             {
    #                 "hashValue": "15_12_8",
    #                 "timeOffset": 0.24
    #             }
    #         ]
    #     }
    # }


class FingerprintResponse(BaseModel):
    """핑거프린트 저장 응답 스키마"""
    success: bool = Field(..., description="저장 성공 여부")
    count: int = Field(..., ge=0, description="저장된 핑거프린트 개수")
    sound_data_id: Optional[int] = Field(None, description="소음 데이터 ID", serialization_alias="soundDataId")
    
    model_config = ConfigDict(populate_by_name=True)

    # 예시 응답:
    # {
    #     "success": true,
    #     "count": 267,
    #     "soundDataId": 123
    # }

