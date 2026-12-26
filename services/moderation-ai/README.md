# GymBase Moderation AI (`services/moderation-ai`)

Dịch vụ kiểm duyệt ảnh và video nội bộ cho GymBase V1:
- **0 đồng phí API AI**: chạy offline trên CPU với `Falconsai/nsfw_image_detection` (Apache-2.0) + `FFmpeg/ffprobe`.
- **Chỉ giao tiếp nội bộ** với `.NET API / KiemDuyetWorker` qua header `X-Internal-Api-Key`, không mở công khai ra Internet.

## 1. Cài đặt local (Phase 0 PoC & Benchmark)

```powershell
cd services/moderation-ai
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install --index-url https://download.pytorch.org/whl/cpu torch==2.6.0
pip install -r requirements.txt
```

## 2. Tải model offline và cố định checksum

```powershell
python scripts/download_model.py --output-dir ./model_cache
```

Lệnh này tải `safetensors` + `config.json` + `preprocessor_config.json` và ghi commit `revision` + SHA256 vào `model_cache/model_manifest.json`. Sau bước này, dịch vụ chạy 100% offline.

## 3. Chạy benchmark

Kiểm chứng tốc độ CPU/RAM và pipeline ảnh + video tổng hợp:

```powershell
python scripts/benchmark.py --synthetic --n-images 10 --video-sec 15 --threads 2
```

Đánh giá Recall, False Positive ảnh gym và Automation Rate trên tập dữ liệu QA thật:

```powershell
python scripts/benchmark.py --data-dir ./benchmark_data --threads 2
```

## 4. Chạy API nội bộ local

```powershell
uvicorn app.main:app --host 127.0.0.1 --port 8090
```
