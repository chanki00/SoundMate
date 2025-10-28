from typing import List, Optional
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    """애플리케이션 설정"""
    
    # 프로젝트 정보
    PROJECT_NAME: str = "SoundMate"
    VERSION: str = "0.1.0"
    DESCRIPTION: str = "SoundMate - AI 기반 음향 분석 서비스"
    
    # CORS 설정
    ALLOWED_ORIGINS: List[str] = [
    ]
    
    # 모델 설정
    MODEL_PATH: str = "models" # 모델 경로
    
    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        case_sensitive=True
    )


settings = Settings()

