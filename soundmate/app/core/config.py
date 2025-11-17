# app/core/config.py
from __future__ import annotations
from pathlib import Path
from pydantic import Field
from pydantic_settings import BaseSettings, SettingsConfigDict  # ✅ v2 전용

class Settings(BaseSettings):
    PROJECT_NAME: str = "Noise Service"
    VERSION: str = "1.0.0"
    DESCRIPTION: str = "Noise classification API (YAMNet + .h5 head)"

    # CORS 설정
    ALLOWED_ORIGINS: list[str] = ["*"]  # 개발용, 프로덕션에서는 특정 도메인으로 제한

    # YAMNet/분류기 설정
    YAMNET_URL: str = "https://tfhub.dev/google/yamnet/1"
    CLASSIFIER_PATH: str = "./models/best_val_loss.h5"
    LABELS_PATH: str = "./models/labels.txt"
    USE_MEAN_STD: bool = False
    TARGET_SR: int = 16000

    # ✅ v2 방식: Config → model_config
    model_config = SettingsConfigDict(
        env_prefix="NOISE_",
        case_sensitive=False,
    )

    def resolve_paths(self) -> None:
        self.CLASSIFIER_PATH = str(Path(self.CLASSIFIER_PATH).resolve())
        self.LABELS_PATH = str(Path(self.LABELS_PATH).resolve())

settings = Settings()
settings.resolve_paths()
