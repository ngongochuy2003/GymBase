"""Bộ kiểm duyệt video: ffprobe xác minh, FFmpeg lấy mẫu lai (2 fps + chuyển cảnh + đầu/cuối),
khử trùng dHash, 2-pass zoom-in và tổng hợp bằng max(score)."""

from __future__ import annotations

import json
import logging
import re
import subprocess
import tempfile
import time
from dataclasses import dataclass
from pathlib import Path
from typing import List, Tuple

import imagehash
from PIL import Image

from app.config import Settings
from app.image_moderator import ImageModerator, MediaValidationError, classify_score

logger = logging.getLogger(__name__)

_PTS_TIME_RE = re.compile(r"pts_time:([0-9]+(?:\.[0-9]+)?)")


@dataclass(frozen=True)
class VideoProbeInfo:
    duration_sec: float
    width: int
    height: int
    codec_name: str
    format_name: str


@dataclass(frozen=True)
class FlaggedOffset:
    offset_sec: float
    score: float


@dataclass(frozen=True)
class VideoModerationResult:
    score_max: float
    decision: str
    priority: str
    reason_code: str | None
    duration_sec: float
    width: int
    height: int
    frames_extracted: int
    frames_scanned: int
    used_zoomin: bool
    flagged_offsets: List[FlaggedOffset]
    model_version: str
    policy_version: str
    elapsed_ms: int


class VideoModerator:
    """Quét video bằng FFmpeg/ffprobe kết hợp lại ImageModerator (Falconsai CPU)."""

    def __init__(self, image_moderator: ImageModerator, settings: Settings) -> None:
        self._image_moderator = image_moderator
        self._settings = settings

    def probe_video(self, video_path: Path) -> VideoProbeInfo:
        """Xác minh container, codec, độ phân giải và thời lượng bằng ffprobe."""
        cmd = [
            "ffprobe",
            "-v",
            "error",
            "-show_entries",
            "format=format_name,duration:stream=codec_type,codec_name,width,height,duration",
            "-of",
            "json",
            str(video_path),
        ]
        try:
            proc = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=15,
                check=False,
            )
        except subprocess.TimeoutExpired as ex:
            raise MediaValidationError("VIDEO_PROBE_TIMEOUT", "Quá thời gian đọc metadata video.") from ex
        except FileNotFoundError as ex:
            raise RuntimeError("Không tìm thấy ffprobe trong PATH.") from ex

        if proc.returncode != 0:
            raise MediaValidationError("CORRUPT_VIDEO", f"ffprobe thất bại: {proc.stderr.strip()[:200]}")

        try:
            data = json.loads(proc.stdout)
        except json.JSONDecodeError as ex:
            raise MediaValidationError("CORRUPT_VIDEO", "Metadata ffprobe không hợp lệ.") from ex

        fmt = data.get("format") or {}
        format_name = str(fmt.get("format_name", "")).lower()
        allowed_containers = ("mp4", "mov", "m4a", "3gp", "isom")
        if not any(c in format_name for c in allowed_containers):
            raise MediaValidationError(
                "UNSUPPORTED_VIDEO_FORMAT",
                f"Container video '{format_name}' không được hỗ trợ (V1 chỉ nhận MP4).",
            )

        video_streams = [s for s in (data.get("streams") or []) if s.get("codec_type") == "video"]
        if not video_streams:
            raise MediaValidationError("NO_VIDEO_STREAM", "Tệp không có luồng video hợp lệ.")

        vs = video_streams[0]
        width = int(vs.get("width") or 0)
        height = int(vs.get("height") or 0)
        codec_name = str(vs.get("codec_name") or "unknown")
        raw_duration = fmt.get("duration") or vs.get("duration")
        try:
            duration_sec = float(raw_duration)
        except (TypeError, ValueError) as ex:
            raise MediaValidationError("UNKNOWN_VIDEO_DURATION", "Không xác định được thời lượng video.") from ex

        if width <= 0 or height <= 0 or duration_sec <= 0:
            raise MediaValidationError("INVALID_VIDEO_METADATA", "Thông số video không hợp lệ.")
        if duration_sec > self._settings.max_video_duration_sec:
            raise MediaValidationError(
                "VIDEO_TOO_LONG",
                f"Video dài {duration_sec:.1f}s vượt giới hạn V1 ({self._settings.max_video_duration_sec:.0f}s).",
            )

        # Kiểm tra cạnh ngắn (cho phép video dọc 720x1280 lẫn video ngang 1280x720)
        short_side = min(width, height)
        if short_side > self._settings.max_video_height:
            raise MediaValidationError(
                "VIDEO_RESOLUTION_TOO_HIGH",
                f"Độ phân giải {width}x{height} vượt giới hạn {self._settings.max_video_height}p.",
            )

        return VideoProbeInfo(
            duration_sec=duration_sec,
            width=width,
            height=height,
            codec_name=codec_name,
            format_name=format_name,
        )

    def _run_ffmpeg_extract(
        self,
        video_path: Path,
        out_dir: Path,
        vf_filter: str,
        max_frames: int,
        prefix: str,
        extra_input_args: List[str] | None = None,
    ) -> List[Tuple[float, Path]]:
        """Chạy FFmpeg trích khung hình kèm timestamp pts_time thực từ showinfo."""
        out_pattern = str(out_dir / f"{prefix}_%04d.jpg")
        cmd = [
            "ffmpeg",
            "-nostdin",
            "-hide_banner",
            "-loglevel",
            "info",
            "-threads",
            str(max(1, self._settings.torch_num_threads)),
        ]
        if extra_input_args:
            cmd.extend(extra_input_args)
        cmd.extend(
            [
                "-i",
                str(video_path),
                "-an",
                "-sn",
                "-dn",
                "-vf",
                f"{vf_filter},showinfo",
                "-fps_mode",
                "vfr",
                "-frames:v",
                str(max_frames),
                "-q:v",
                "4",
                out_pattern,
            ]
        )

        try:
            proc = subprocess.run(
                cmd,
                capture_output=True,
                text=True,
                timeout=self._settings.video_timeout_sec,
                check=False,
            )
        except subprocess.TimeoutExpired as ex:
            raise MediaValidationError("VIDEO_DECODE_TIMEOUT", "Giải mã video vượt quá thời gian cho phép.") from ex

        if proc.returncode != 0:
            raise MediaValidationError("VIDEO_DECODE_FAILED", f"FFmpeg lỗi: {proc.stderr.strip()[-200:]}")

        timestamps = [float(m.group(1)) for m in _PTS_TIME_RE.finditer(proc.stderr)]
        files = sorted(out_dir.glob(f"{prefix}_*.jpg"))
        results: List[Tuple[float, Path]] = []
        for idx, fpath in enumerate(files):
            ts = timestamps[idx] if idx < len(timestamps) else float(idx) / max(0.5, self._settings.video_fps)
            results.append((round(ts, 2), fpath))
        return results

    def _deduplicate_frames(
        self,
        frame_items: List[Tuple[float, Path]],
    ) -> List[Tuple[float, Image.Image]]:
        """Khử khung gần trùng liên tiếp bằng dHash để tiết kiệm CPU mà giữ nguyên khung chuyển cảnh."""
        kept: List[Tuple[float, Image.Image]] = []
        prev_hash = None
        threshold = self._settings.phash_distance_threshold

        for ts, fpath in frame_items:
            with Image.open(fpath) as im:
                rgb = im.convert("RGB")
                rgb.load()

            h = imagehash.dhash(rgb)
            if prev_hash is None or (h - prev_hash) >= threshold:
                kept.append((ts, rgb))
                prev_hash = h

        # Luôn giữ khung cuối cùng nếu chưa có để đảm bảo phủ đầu/cuối clip
        if frame_items and kept and frame_items[-1][0] != kept[-1][0]:
            last_ts, last_path = frame_items[-1]
            with Image.open(last_path) as im:
                rgb = im.convert("RGB")
                rgb.load()
            kept.append((last_ts, rgb))

        return kept

    def moderate_path(self, video_path: Path) -> VideoModerationResult:
        """Kiểm duyệt một tệp video tại đường dẫn local và tự dọn sạch khung tạm."""
        t0 = time.perf_counter()
        size_bytes = video_path.stat().st_size
        if size_bytes == 0:
            raise MediaValidationError("EMPTY_FILE", "Tệp video rỗng.")
        if size_bytes > self._settings.max_video_bytes:
            raise MediaValidationError(
                "VIDEO_TOO_LARGE",
                f"Video vượt quá giới hạn V1 ({self._settings.max_video_bytes} bytes).",
            )

        info = self.probe_video(video_path)

        with tempfile.TemporaryDirectory(prefix="gb_vid_") as tmp_dir_str:
            tmp_dir = Path(tmp_dir_str)

            # Pass 1: Hybrid sampling (2 fps + chuyển cảnh scene > 0.30 + khung đầu tiên)
            step = 1.0 / max(0.5, self._settings.video_fps)
            vf_pass1 = (
                f"select='eq(n\\,0)+isnan(prev_selected_t)+gte(t-prev_selected_t\\,{step:.3f})"
                f"+gt(scene\\,{self._settings.video_scene_threshold:.2f})',scale='min(448,iw)':-2"
            )
            extracted_p1 = self._run_ffmpeg_extract(
                video_path=video_path,
                out_dir=tmp_dir,
                vf_filter=vf_pass1,
                max_frames=self._settings.video_max_frames_pass1,
                prefix="p1",
            )
            if not extracted_p1:
                raise MediaValidationError("VIDEO_NO_FRAMES", "Không trích xuất được khung hình nào từ video.")

            deduped_p1 = self._deduplicate_frames(extracted_p1)
            scores_p1 = self._image_moderator.score_pil_batch([img for _, img in deduped_p1])

            all_scored: List[Tuple[float, float]] = [
                (ts, sc) for (ts, _), sc in zip(deduped_p1, scores_p1)
            ]
            frames_extracted = len(extracted_p1)
            frames_scanned = len(deduped_p1)
            used_zoomin = False

            # Pass 2 (Zoom-in): Nếu có khung nghi vấn >= zoomin_trigger_score, quét dày hơn quanh các mốc đó
            suspect_offsets = [ts for ts, sc in all_scored if sc >= self._settings.zoomin_trigger_score]
            if suspect_offsets:
                # Gom các mốc gần nhau (trong vòng 2 * window) để tránh quét lặp
                merged_windows: List[Tuple[float, float]] = []
                win = self._settings.zoomin_window_sec
                for ts in sorted(suspect_offsets):
                    start = max(0.0, ts - win)
                    end = min(info.duration_sec, ts + win)
                    if merged_windows and start <= merged_windows[-1][1]:
                        merged_windows[-1] = (merged_windows[-1][0], max(merged_windows[-1][1], end))
                    else:
                        merged_windows.append((start, end))

                # Giới hạn tối đa 3 cửa sổ zoom-in để giữ ngân sách CPU
                remaining_budget = self._settings.video_max_frames_pass2
                for idx, (w_start, w_end) in enumerate(merged_windows[:3]):
                    if remaining_budget <= 0:
                        break
                    w_dur = max(0.2, w_end - w_start)
                    extracted_p2 = self._run_ffmpeg_extract(
                        video_path=video_path,
                        out_dir=tmp_dir,
                        vf_filter=f"fps={self._settings.zoomin_fps:.1f},scale='min(448,iw)':-2",
                        max_frames=remaining_budget,
                        prefix=f"p2_{idx}",
                        extra_input_args=["-ss", f"{w_start:.2f}", "-t", f"{w_dur:.2f}"],
                    )
                    if extracted_p2:
                        used_zoomin = True
                        frames_extracted += len(extracted_p2)
                        # Cộng lại offset w_start vì -ss trước -i reset pts về 0
                        shifted = [(round(w_start + ts, 2), p) for ts, p in extracted_p2]
                        deduped_p2 = self._deduplicate_frames(shifted)
                        scores_p2 = self._image_moderator.score_pil_batch([img for _, img in deduped_p2])
                        for (ts, _), sc in zip(deduped_p2, scores_p2):
                            all_scored.append((ts, sc))
                        frames_scanned += len(deduped_p2)
                        remaining_budget -= len(extracted_p2)

        # Tổng hợp điểm bằng max(score), không lấy trung bình
        score_max = max(sc for _, sc in all_scored)
        decision, priority, reason_code = classify_score(score_max, self._settings)

        # Lưu các mốc thời gian bị gắn cờ (score >= threshold_approve), sắp xếp theo điểm giảm dần (tối đa 10 mốc)
        flagged = sorted(
            (FlaggedOffset(offset_sec=ts, score=round(sc, 5)) for ts, sc in all_scored if sc >= self._settings.threshold_approve),
            key=lambda x: x.score,
            reverse=True,
        )[:10]

        elapsed_ms = int((time.perf_counter() - t0) * 1000)
        return VideoModerationResult(
            score_max=round(score_max, 5),
            decision=decision,
            priority=priority,
            reason_code=reason_code,
            duration_sec=round(info.duration_sec, 2),
            width=info.width,
            height=info.height,
            frames_extracted=frames_extracted,
            frames_scanned=frames_scanned,
            used_zoomin=used_zoomin,
            flagged_offsets=flagged,
            model_version=self._image_moderator.model_version,
            policy_version=self._settings.policy_version,
            elapsed_ms=elapsed_ms,
        )

    def moderate_bytes(self, raw_bytes: bytes) -> VideoModerationResult:
        """Ghi bytes video ra tệp tạm rồi gọi moderate_path; xóa tệp tạm ngay khi xong."""
        if not raw_bytes:
            raise MediaValidationError("EMPTY_FILE", "Tệp video rỗng.")
        if len(raw_bytes) > self._settings.max_video_bytes:
            raise MediaValidationError(
                "VIDEO_TOO_LARGE",
                f"Video vượt quá giới hạn V1 ({self._settings.max_video_bytes} bytes).",
            )
        with tempfile.TemporaryDirectory(prefix="gb_in_") as in_dir:
            in_path = Path(in_dir) / "input.mp4"
            in_path.write_bytes(raw_bytes)
            return self.moderate_path(in_path)
