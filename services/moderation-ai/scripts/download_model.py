"""Tải model Falconsai/nsfw_image_detection một lần về thư mục local và ghi checksum SHA256.

Chạy một lần khi chuẩn bị môi trường hoặc lúc build Docker image.
Sau khi tải xong, dịch vụ moderation-ai chạy hoàn toàn offline (local_files_only=True).
"""

from __future__ import annotations

import argparse
import hashlib
import json
from datetime import datetime, timezone
from pathlib import Path

from huggingface_hub import HfApi, snapshot_download

DEFAULT_MODEL_ID = "Falconsai/nsfw_image_detection"
# Chỉ tải đúng các tệp cần thiết (safetensors + config + preprocessor), không tải pytorch_model.bin cũ
ALLOW_PATTERNS = [
    "config.json",
    "preprocessor_config.json",
    "model.safetensors",
    "README.md",
]


def sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(1024 * 1024), b""):
            h.update(chunk)
    return h.hexdigest()


def main() -> None:
    parser = argparse.ArgumentParser(description="Tải offline model Falconsai NSFW và cố định checksum.")
    parser.add_argument("--model-id", default=DEFAULT_MODEL_ID)
    parser.add_argument("--revision", default=None, help="Commit hash cố định trên Hugging Face (nếu để trống sẽ lấy HEAD hiện tại và ghi lại).")
    parser.add_argument("--output-dir", default="./model_cache")
    args = parser.parse_args()

    out_dir = Path(args.output_dir).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    api = HfApi()
    info = api.model_info(repo_id=args.model_id, revision=args.revision)
    pinned_revision = info.sha
    print(f"Đang tải {args.model_id} @ revision={pinned_revision} về {out_dir}...")

    snapshot_download(
        repo_id=args.model_id,
        revision=pinned_revision,
        local_dir=str(out_dir),
        allow_patterns=ALLOW_PATTERNS,
    )

    checksums = {}
    for p in sorted(out_dir.iterdir()):
        if p.is_file() and p.name != "model_manifest.json":
            checksums[p.name] = {
                "size_bytes": p.stat().st_size,
                "sha256": sha256_file(p),
            }

    manifest = {
        "model_id": args.model_id,
        "revision": pinned_revision,
        "license": "Apache-2.0 (theo model card Hugging Face)",
        "downloaded_at_utc": datetime.now(timezone.utc).isoformat(),
        "files": checksums,
    }
    manifest_path = out_dir / "model_manifest.json"
    manifest_path.write_text(json.dumps(manifest, indent=2, ensure_ascii=False), encoding="utf-8")
    print(f"Hoàn tất! Đã ghi manifest và checksum tại: {manifest_path}")


if __name__ == "__main__":
    main()
