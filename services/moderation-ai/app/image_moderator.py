"""Bộ kiểm duyệt ảnh sử dụng Falconsai/nsfw_image_detection chạy offline trên CPU."""

from __future__ import annotations

import io
import json
import logging
import os
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable, List, Sequence, Tuple

import torch
from PIL import Image, ImageOps, UnidentifiedImageError
from transformers import AutoImageProcessor, AutoModelForImageClassification

from app.config import Settings

logger = logging.getLogger(__name__)


class MediaValidationError(ValueError):
    """Lỗi tệp hỏng, sai định dạng hoặc vượt giới hạn an toàn kỹ thuật."""

    def __init__(self, code: str, message: str) -> None:
        super().__init__(message)
        self.code = code
        self.message = message


@dataclass(frozen=True)
class ImageModerationResult:
    score_max: float
    decision: str          # APPROVED | REVIEW | REJECTED
    priority: str          # normal | high
    reason_code: str | None
    width: int
    height: int
    used_multicrop: bool
    crops_scanned: int
    model_version: str
    policy_version: str
    elapsed_ms: int


def classify_score(score: float, settings: Settings) -> Tuple[str, str, str | None]:
    """Ánh xạ điểm rủi ro NSFW thành quyết định và mức ưu tiên theo cấu hình hiện tại."""
    if score < settings.threshold_approve:
        return "APPROVED", "normal", None
    if score >= settings.threshold_high_risk:
        if settings.enable_auto_reject:
            return "REJECTED", "high", "nsfw_explicit_high"
        return "REVIEW", "high", "nsfw_high_risk"
    return "REVIEW", "normal", "nsfw_borderline"


class ImageModerator:
    """Nạp model Falconsai một lần vào RAM và chạy suy luận offline trên CPU."""

    def __init__(self, settings: Settings) -> None:
        self._settings = settings
        self._model = None
        self._processor = None
        self._nsfw_label_id: int | None = None
        self._model_version = settings.model_version

        # Giới hạn pixel ở mức PIL để chặn decompression bomb
        Image.MAX_IMAGE_PIXELS = settings.max_image_pixels

    @property
    def is_loaded(self) -> bool:
        return self._model is not None and self._processor is not None and self._nsfw_label_id is not None

    @property
    def model_version(self) -> str:
        return self._model_version

    def load(self) -> None:
        """Nạp trọng số safetensors từ thư mục local (không gọi mạng ra ngoài)."""
        model_path = Path(self._settings.model_dir).resolve()
        if not model_path.exists():
            raise FileNotFoundError(
                f"Không tìm thấy thư mục model tại '{model_path}'. "
                "Hãy chạy 'python scripts/download_model.py' trước."
            )

        # Kiểm tra manifest nếu có để gắn chính xác revision vào model_version
        manifest_file = model_path / "model_manifest.json"
        if manifest_file.exists():
            try:
                manifest = json.loads(manifest_file.read_text(encoding="utf-8"))
                rev = str(manifest.get("revision", ""))[:12]
                if rev:
                    self._model_version = f"{self._settings.model_version}@{rev}"
            except Exception as ex:  # pragma: no cover
                logger.warning("Không đọc được model_manifest.json: %s", ex)

        # Giới hạn số luồng CPU để không tranh tài nguyên với API/MySQL/MinIO
        torch.set_num_threads(max(1, self._settings.torch_num_threads))
        os.environ["OMP_NUM_THREADS"] = str(max(1, self._settings.torch_num_threads))

        logger.info("Đang nạp model offline từ %s (threads=%d)...", model_path, self._settings.torch_num_threads)
        t0 = time.perf_counter()

        self._processor = AutoImageProcessor.from_pretrained(
            str(model_path),
            local_files_only=True,
            use_fast=False,
        )
        self._model = AutoModelForImageClassification.from_pretrained(
            str(model_path),
            local_files_only=True,
            use_safetensors=True,
        )
        self._model.eval()
        self._model.to("cpu")

        # Xác định đúng chỉ số nhãn NSFW theo tên nhãn thực, không phụ thuộc thứ tự trả về
        id2label = getattr(self._model.config, "id2label", {}) or {}
        nsfw_id = None
        for idx, label in id2label.items():
            if str(label).strip().lower() == "nsfw":
                nsfw_id = int(idx)
                break
        if nsfw_id is None:
            raise RuntimeError(f"Model không có nhãn 'nsfw' trong id2label: {id2label}")
        self._nsfw_label_id = nsfw_id

        elapsed = (time.perf_counter() - t0) * 1000
        logger.info(
            "Đã nạp model %s (nsfw_label_id=%d) trong %.0f ms.",
            self._model_version,
            self._nsfw_label_id,
            elapsed,
        )

    def decode_and_validate_image(self, raw_bytes: bytes) -> Tuple[Image.Image, int, int]:
        """Giải mã ảnh an toàn, kiểm giới hạn kích thước/pixel, xoay đúng EXIF và chuyển sang RGB."""
        if not raw_bytes:
            raise MediaValidationError("EMPTY_FILE", "Tệp ảnh rỗng.")
        if len(raw_bytes) > self._settings.max_image_bytes:
            raise MediaValidationError(
                "IMAGE_TOO_LARGE",
                f"Ảnh vượt quá giới hạn {self._settings.max_image_bytes} bytes.",
            )

        try:
            with Image.open(io.BytesIO(raw_bytes)) as img:
                fmt = (img.format or "").upper()
                if fmt not in {"JPEG", "PNG", "WEBP"}:
                    raise MediaValidationError(
                        "UNSUPPORTED_IMAGE_FORMAT",
                        f"Định dạng ảnh '{fmt or 'unknown'}' không được hỗ trợ (chỉ nhận JPEG/PNG/WebP tĩnh).",
                    )
                if getattr(img, "is_animated", False):
                    raise MediaValidationError(
                        "ANIMATED_IMAGE_NOT_SUPPORTED",
                        "Ảnh động chưa được hỗ trợ ở chế độ kiểm duyệt ảnh tĩnh.",
                    )

                width, height = img.size
                if width <= 0 or height <= 0:
                    raise MediaValidationError("INVALID_IMAGE_DIMENSIONS", "Kích thước ảnh không hợp lệ.")
                if width > self._settings.max_image_side or height > self._settings.max_image_side:
                    raise MediaValidationError(
                        "IMAGE_SIDE_TOO_LARGE",
                        f"Cạnh ảnh {width}x{height} vượt giới hạn {self._settings.max_image_side}px.",
                    )
                if width * height > self._settings.max_image_pixels:
                    raise MediaValidationError(
                        "IMAGE_PIXELS_TOO_LARGE",
                        f"Tổng điểm ảnh {width * height} vượt giới hạn {self._settings.max_image_pixels} px.",
                    )

                # Xoay đúng hướng EXIF và chuyển sang RGB (tự loại bỏ metadata EXIF khỏi bản trong bộ nhớ)
                transposed = ImageOps.exif_transpose(img)
                rgb_img = transposed.convert("RGB")
                rgb_img.load()
                return rgb_img, rgb_img.width, rgb_img.height
        except MediaValidationError:
            raise
        except Image.DecompressionBombError as ex:
            raise MediaValidationError("IMAGE_DECOMPRESSION_BOMB", str(ex)) from ex
        except (UnidentifiedImageError, OSError, ValueError) as ex:
            raise MediaValidationError("CORRUPT_IMAGE", f"Không giải mã được ảnh: {ex}") from ex

    def score_pil_batch(self, images: Sequence[Image.Image]) -> List[float]:
        """Chấm điểm NSFW theo lô cho danh sách ảnh PIL đã chuẩn hóa RGB."""
        if not self.is_loaded:
            raise RuntimeError("Model chưa được nạp. Hãy gọi load() trước.")
        if not images:
            return []

        scores: List[float] = []
        bs = max(1, self._settings.batch_size)
        assert self._processor is not None
        assert self._model is not None
        assert self._nsfw_label_id is not None

        with torch.inference_mode():
            for i in range(0, len(images), bs):
                batch = list(images[i : i + bs])
                inputs = self._processor(images=batch, return_tensors="pt")
                outputs = self._model(**inputs)
                probs = torch.softmax(outputs.logits, dim=-1)
                nsfw_probs = probs[:, self._nsfw_label_id].tolist()
                scores.extend(float(p) for p in nsfw_probs)

        return scores

    @staticmethod
    def _generate_borderline_crops(img: Image.Image) -> List[Image.Image]:
        """Tạo vùng cắt trung tâm + 4 góc 2x2 có chồng lấn để không bỏ sót chi tiết nhỏ ở ảnh toàn thân."""
        w, h = img.size
        if w < 160 or h < 160:
            return []

        crops: List[Image.Image] = []
        # Vùng trung tâm 60%
        cx0, cy0 = int(w * 0.2), int(h * 0.2)
        cx1, cy1 = int(w * 0.8), int(h * 0.8)
        crops.append(img.crop((cx0, cy0, cx1, cy1)))

        # Lưới 2x2 có chồng lấn 15%
        mx_hi, my_hi = int(w * 0.575), int(h * 0.575)
        mx_lo, my_lo = int(w * 0.425), int(h * 0.425)
        boxes: Iterable[Tuple[int, int, int, int]] = [
            (0, 0, mx_hi, my_hi),
            (mx_lo, 0, w, my_hi),
            (0, my_lo, mx_hi, h),
            (mx_lo, my_lo, w, h),
        ]
        for box in boxes:
            crops.append(img.crop(box))
        return crops

    def moderate_bytes(self, raw_bytes: bytes) -> ImageModerationResult:
        """Kiểm duyệt một tệp ảnh từ bytes và trả về kết quả kèm điểm rủi ro."""
        t0 = time.perf_counter()
        rgb_img, width, height = self.decode_and_validate_image(raw_bytes)

        base_score = self.score_pil_batch([rgb_img])[0]
        score_max = base_score
        used_multicrop = False
        crops_scanned = 1

        # Quét thêm multi-crop khi điểm rơi vào vùng biên để nâng Recall mà không ảnh hưởng tốc độ ảnh sạch rõ ràng
        if (
            self._settings.enable_borderline_multicrop
            and self._settings.borderline_low <= base_score < self._settings.borderline_high
        ):
            crops = self._generate_borderline_crops(rgb_img)
            if crops:
                crop_scores = self.score_pil_batch(crops)
                score_max = max(score_max, max(crop_scores))
                used_multicrop = True
                crops_scanned += len(crops)

        decision, priority, reason_code = classify_score(score_max, self._settings)
        elapsed_ms = int((time.perf_counter() - t0) * 1000)

        return ImageModerationResult(
            score_max=round(score_max, 5),
            decision=decision,
            priority=priority,
            reason_code=reason_code,
            width=width,
            height=height,
            used_multicrop=used_multicrop,
            crops_scanned=crops_scanned,
            model_version=self._model_version,
            policy_version=self._settings.policy_version,
            elapsed_ms=elapsed_ms,
        )
