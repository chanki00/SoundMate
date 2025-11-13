from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional

# ============================
# 핑거프린트 관련 스키마
# ============================

class FingerprintItem(BaseModel):
    """개별 핑거프린트 항목 - Spring Backend 호환"""
    stem_type: str = Field(..., description="Stem 타입 (harmonic or percussive)", serialization_alias="stemType")
    hash_value: str = Field(..., description="핑거프린트 해시 값 (예: 20_9_6)", serialization_alias="hashValue")
    time_offset: float = Field(..., ge=0, description="시간 오프셋 (초)", serialization_alias="timeOffset")
    
    model_config = ConfigDict(populate_by_name=True)

    # Python 내부:
    # {
    #     "stem_type": "harmonic",
    #     "hash_value": "20_9_6",
    #     "time_offset": 0.048
    # }
    # 
    # Spring Backend로 전송 시:
    # {
    #     "stemType": "harmonic",
    #     "hashValue": "20_9_6",
    #     "timeOffset": 0.048
    # }


class FingerprintRequest(BaseModel):
    """핑거프린트 저장 요청 스키마 - Spring Backend 호환"""
    sound_data_id: int = Field(..., ge=1, description="소음 데이터 ID", serialization_alias="soundDataId")
    fingerprints: List[FingerprintItem] = Field(..., description="핑거프린트 리스트")
    
    model_config = ConfigDict(populate_by_name=True)

    # Spring Backend로 전송 시:
    # {
    #     "soundDataId": 123,
    #     "fingerprints": [
    #         {
    #             "stemType": "harmonic",
    #             "hashValue": "20_9_6",
    #             "timeOffset": 0.048
    #         },
    #         {
    #             "stemType": "harmonic",
    #             "hashValue": "9_8_17",
    #             "timeOffset": 0.16
    #         },
    #         ...
    #     ]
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

