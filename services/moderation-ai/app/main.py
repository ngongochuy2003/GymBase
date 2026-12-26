"""FastAPI nội bộ cung cấp API kiểm duyệt ảnh và video cho .NET worker."""

from __future__ import annotations

import logging
import secrets
from contextlib import asynccontextmanager
from dataclasses import asdict
from typing import Annotated

from fastapi import Depends, FastAPI, File, Header, HTTPException, UploadFile, status

from app.config import settings
from app.image_moderator import ImageModerator, MediaValidationError
from app.video_moderator import VideoModerator

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [%(levelname)s] %(name)s: %(message)s",
)
logger = logging.getLogger(__name__)

image_moderator = ImageModerator(settings)
video_moderator = VideoModerator(image_moderator, settings)


@asynccontextmanager
async def lifespan(_app: FastAPI):
    image_moderator.load()
    yield


app = FastAPI(
    title="GymBase Moderation AI (Internal)",
    version="1.0.0",
    docs_url=None,
    redoc_url=None,
    openapi_url=None,
    lifespan=lifespan,
)


def verify_internal_key(
    x_internal_api_key: Annotated[str | None, Header()] = None,
) -> None:
    """Xác thực giao tiếp nội bộ giữa .NET API/Worker và dịch vụ AI."""
    if not x_internal_api_key or not secrets.compare_digest(x_internal_api_key, settings.internal_api_key):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Khóa xác thực nội bộ không hợp lệ.",
        )


@app.get("/health")
def health() -> dict:
    return {
        "status": "ok" if image_moderator.is_loaded else "loading",
        "model_version": image_moderator.model_version,
        "policy_version": settings.policy_version,
        "threads": settings.torch_num_threads,
    }


@app.post("/internal/moderate/image", dependencies=[Depends(verify_internal_key)])
async def moderate_image(file: UploadFile = File(...)) -> dict:
    raw = await file.read(settings.max_image_bytes + 1)
    if len(raw) > settings.max_image_bytes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"code": "IMAGE_TOO_LARGE", "message": "Ảnh vượt quá giới hạn dung lượng."},
        )
    try:
        result = image_moderator.moderate_bytes(raw)
        return asdict(result)
    except MediaValidationError as ex:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"code": ex.code, "message": ex.message},
        ) from ex


@app.post("/internal/moderate/video", dependencies=[Depends(verify_internal_key)])
async def moderate_video(file: UploadFile = File(...)) -> dict:
    raw = await file.read(settings.max_video_bytes + 1)
    if len(raw) > settings.max_video_bytes:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"code": "VIDEO_TOO_LARGE", "message": "Video vượt quá giới hạn dung lượng."},
        )
    try:
        result = video_moderator.moderate_bytes(raw)
        return asdict(result)
    except MediaValidationError as ex:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail={"code": ex.code, "message": ex.message},
        ) from ex
