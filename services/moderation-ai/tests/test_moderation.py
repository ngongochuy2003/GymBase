"""Kiểm thử đơn vị cho dịch vụ moderation-ai (không cần mạng internet)."""

from __future__ import annotations

import io
import sys
from pathlib import Path

from PIL import Image

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.config import Settings
from app.image_moderator import ImageModerator, MediaValidationError, classify_score


def test_classify_score_thresholds() -> None:
    s_default = Settings(threshold_approve=0.30, threshold_high_risk=0.95, enable_auto_reject=False)
    assert classify_score(0.05, s_default) == ("APPROVED", "normal", None)
    assert classify_score(0.299, s_default) == ("APPROVED", "normal", None)
    assert classify_score(0.30, s_default) == ("REVIEW", "normal", "nsfw_borderline")
    assert classify_score(0.95, s_default) == ("REVIEW", "high", "nsfw_high_risk")

    s_auto_reject = Settings(threshold_approve=0.30, threshold_high_risk=0.95, enable_auto_reject=True)
    assert classify_score(0.96, s_auto_reject) == ("REJECTED", "high", "nsfw_explicit_high")


def test_decode_rejects_empty_and_corrupt() -> None:
    mod = ImageModerator(Settings())
    for payload, expected_code in [(b"", "EMPTY_FILE"), (b"not-an-image", "CORRUPT_IMAGE")]:
        try:
            mod.decode_and_validate_image(payload)
            assert False, f"Phải ném MediaValidationError({expected_code})"
        except MediaValidationError as ex:
            assert ex.code == expected_code


def test_decode_rejects_gif_and_accepts_jpeg() -> None:
    mod = ImageModerator(Settings())

    gif_buf = io.BytesIO()
    Image.new("RGB", (64, 64), color=(120, 120, 120)).save(gif_buf, format="GIF")
    try:
        mod.decode_and_validate_image(gif_buf.getvalue())
        assert False, "GIF phải bị từ chối ở kiểm duyệt ảnh tĩnh"
    except MediaValidationError as ex:
        assert ex.code == "UNSUPPORTED_IMAGE_FORMAT"

    jpg_buf = io.BytesIO()
    Image.new("RGB", (128, 96), color=(10, 200, 30)).save(jpg_buf, format="JPEG")
    img, w, h = mod.decode_and_validate_image(jpg_buf.getvalue())
    assert (w, h) == (128, 96)
    assert img.mode == "RGB"
