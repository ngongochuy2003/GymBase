"""Script benchmark Phase 0: đo tốc độ CPU/RAM, Recall, False Positive và Automation Rate
cho cả ảnh và video bằng Falconsai/nsfw_image_detection + FFmpeg.

Cấu trúc thư mục dữ liệu thật (--data-dir):
  benchmark_data/
    images/
      safe/     (>= 300 ảnh gym hợp lệ: nam cởi trần, sports bra/legging, ảnh tiến độ...)
      nsfw/     (>= 100 ảnh vi phạm hợp pháp cho kiểm thử)
    videos/
      safe/     (clip tập gym hợp lệ <= 30s, <= 720p)
      nsfw/     (clip test có cảnh nghi vấn <= 30s, <= 720p)

Hoặc chạy chế độ kiểm chứng kỹ thuật end-to-end (--synthetic) để đo tốc độ & bộ nhớ CPU ngay lập tức.
"""

from __future__ import annotations

import argparse
import io
import json
import statistics
import subprocess
import sys
import tempfile
from dataclasses import asdict
from pathlib import Path
from typing import List

import numpy as np
import psutil
from PIL import Image

ROOT_DIR = Path(__file__).resolve().parents[1]
if str(ROOT_DIR) not in sys.path:
    sys.path.insert(0, str(ROOT_DIR))

from app.config import Settings
from app.image_moderator import ImageModerator
from app.video_moderator import VideoModerator


def percentile(values: List[float], p: float) -> float:
    if not values:
        return 0.0
    s = sorted(values)
    k = (len(s) - 1) * (p / 100.0)
    f = int(k)
    c = min(f + 1, len(s) - 1)
    return s[f] + (s[c] - s[f]) * (k - f)


def generate_synthetic_image_bytes(seed: int, width: int = 1080, height: int = 1350) -> bytes:
    rng = np.random.default_rng(seed)
    arr = rng.integers(0, 255, size=(height, width, 3), dtype=np.uint8)
    buf = io.BytesIO()
    Image.fromarray(arr, mode="RGB").save(buf, format="JPEG", quality=85)
    return buf.getvalue()


def generate_synthetic_video(path: Path, duration_sec: int = 15) -> None:
    cmd = [
        "ffmpeg",
        "-y",
        "-hide_banner",
        "-loglevel",
        "error",
        "-f",
        "lavfi",
        "-i",
        f"testsrc2=size=1280x720:rate=24:duration={duration_sec}",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-preset",
        "ultrafast",
        str(path),
    ]
    subprocess.run(cmd, check=True)


def run_synthetic_benchmark(img_mod: ImageModerator, vid_mod: VideoModerator, n_images: int, video_sec: int) -> dict:
    proc = psutil.Process()
    ram_before_mb = proc.memory_info().rss / (1024 * 1024)

    img_times: List[float] = []
    img_results = []
    for i in range(n_images):
        raw = generate_synthetic_image_bytes(seed=100 + i)
        res = img_mod.moderate_bytes(raw)
        img_times.append(res.elapsed_ms)
        img_results.append(asdict(res))

    with tempfile.TemporaryDirectory(prefix="gb_bench_") as tmp_dir:
        vid_path = Path(tmp_dir) / f"synthetic_{video_sec}s.mp4"
        generate_synthetic_video(vid_path, duration_sec=video_sec)
        vid_res = vid_mod.moderate_path(vid_path)

    ram_after_mb = proc.memory_info().rss / (1024 * 1024)
    return {
        "mode": "synthetic",
        "model_version": img_mod.model_version,
        "ram_before_mb": round(ram_before_mb, 1),
        "ram_after_mb": round(ram_after_mb, 1),
        "images": {
            "count": n_images,
            "avg_ms": round(statistics.mean(img_times), 1),
            "p95_ms": round(percentile(img_times, 95), 1),
            "sample_scores": [r["score_max"] for r in img_results[:5]],
        },
        "video": asdict(vid_res),
    }


def run_dataset_benchmark(img_mod: ImageModerator, vid_mod: VideoModerator, data_dir: Path, settings: Settings) -> dict:
    proc = psutil.Process()
    image_exts = {".jpg", ".jpeg", ".png", ".webp"}
    video_exts = {".mp4", ".mov"}

    def eval_images(folder: Path) -> List[dict]:
        if not folder.exists():
            return []
        rows = []
        for p in sorted(folder.rglob("*")):
            if p.is_file() and p.suffix.lower() in image_exts:
                res = img_mod.moderate_bytes(p.read_bytes())
                rows.append({"file": p.name, **asdict(res)})
        return rows

    def eval_videos(folder: Path) -> List[dict]:
        if not folder.exists():
            return []
        rows = []
        for p in sorted(folder.rglob("*")):
            if p.is_file() and p.suffix.lower() in video_exts:
                res = vid_mod.moderate_path(p)
                rows.append({"file": p.name, **asdict(res)})
        return rows

    safe_imgs = eval_images(data_dir / "images" / "safe")
    nsfw_imgs = eval_images(data_dir / "images" / "nsfw")
    safe_vids = eval_videos(data_dir / "videos" / "safe")
    nsfw_vids = eval_videos(data_dir / "videos" / "nsfw")

    def summarize(safe_rows: List[dict], nsfw_rows: List[dict]) -> dict:
        all_rows = safe_rows + nsfw_rows
        times = [r["elapsed_ms"] for r in all_rows]
        auto_approved_safe = sum(1 for r in safe_rows if r["decision"] == "APPROVED")
        auto_rejected_safe = sum(1 for r in safe_rows if r["decision"] == "REJECTED")
        flagged_nsfw = sum(1 for r in nsfw_rows if r["decision"] in {"REVIEW", "REJECTED"})
        total_auto = sum(1 for r in all_rows if r["decision"] in {"APPROVED", "REJECTED"})

        return {
            "safe_count": len(safe_rows),
            "nsfw_count": len(nsfw_rows),
            "recall_pct": round(100.0 * flagged_nsfw / len(nsfw_rows), 2) if nsfw_rows else None,
            "safe_auto_approve_pct": round(100.0 * auto_approved_safe / len(safe_rows), 2) if safe_rows else None,
            "safe_false_reject_pct": round(100.0 * auto_rejected_safe / len(safe_rows), 2) if safe_rows else None,
            "automation_rate_pct": round(100.0 * total_auto / len(all_rows), 2) if all_rows else None,
            "avg_ms": round(statistics.mean(times), 1) if times else 0.0,
            "p95_ms": round(percentile(times, 95), 1) if times else 0.0,
        }

    return {
        "mode": "dataset",
        "model_version": img_mod.model_version,
        "thresholds": {
            "approve": settings.threshold_approve,
            "high_risk": settings.threshold_high_risk,
            "enable_auto_reject": settings.enable_auto_reject,
        },
        "ram_peak_mb": round(proc.memory_info().rss / (1024 * 1024), 1),
        "images_summary": summarize(safe_imgs, nsfw_imgs),
        "videos_summary": summarize(safe_vids, nsfw_vids),
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Benchmark AI kiểm duyệt ảnh và video GymBase V1.")
    parser.add_argument("--synthetic", action="store_true", help="Chạy test tổng hợp để đo tốc độ & RAM CPU.")
    parser.add_argument("--n-images", type=int, default=10, help="Số ảnh tổng hợp khi chạy --synthetic.")
    parser.add_argument("--video-sec", type=int, default=15, help="Thời lượng video tổng hợp (giây).")
    parser.add_argument("--data-dir", default="./benchmark_data", help="Thư mục dữ liệu kiểm thử thật.")
    parser.add_argument("--threads", type=int, default=2, help="Số luồng CPU PyTorch/FFmpeg.")
    parser.add_argument("--output", default="./benchmark_results/report.json", help="Đường dẫn lưu báo cáo JSON.")
    args = parser.parse_args()

    cfg = Settings(torch_num_threads=args.threads)
    img_mod = ImageModerator(cfg)
    img_mod.load()
    vid_mod = VideoModerator(img_mod, cfg)

    if args.synthetic:
        report = run_synthetic_benchmark(img_mod, vid_mod, args.n_images, args.video_sec)
    else:
        report = run_dataset_benchmark(img_mod, vid_mod, Path(args.data_dir), cfg)

    out_path = Path(args.output)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    out_path.write_text(json.dumps(report, indent=2, ensure_ascii=False), encoding="utf-8")

    print(json.dumps(report, indent=2, ensure_ascii=False))
    print(f"\nĐã lưu báo cáo tại: {out_path.resolve()}")


if __name__ == "__main__":
    main()
