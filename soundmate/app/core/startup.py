# app/core/startup.py
from __future__ import annotations
from fastapi import FastAPI
from app.core.config import settings
from app.inference.engine_yamnet import NoiseClassifier

def register_startup_events(app: FastAPI) -> None:
    @app.on_event("startup")
    async def _on_startup():
        # 모델 로드
        model = NoiseClassifier(settings)
        model.load()
        app.state.model = model

    @app.on_event("shutdown")
    async def _on_shutdown():
        model = getattr(app.state, "model", None)
        if model is not None:
            try:
                model.close()
            except Exception:
                pass
            finally:
                app.state.model = None
