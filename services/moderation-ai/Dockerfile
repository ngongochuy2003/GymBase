# Dockerfile cho dịch vụ kiểm duyệt ảnh và video nội bộ GymBase (CPU-only, chạy offline)
FROM python:3.12-slim AS base

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HUB_OFFLINE=1 \
    TRANSFORMERS_OFFLINE=1 \
    MODERATION_MODEL_DIR=/app/model_cache \
    MODERATION_TORCH_NUM_THREADS=2

# Cài ffmpeg/ffprobe từ kho Debian chính thức và tạo user không phải root
RUN apt-get update \
    && apt-get install -y --no-install-recommends ffmpeg \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 10001 appuser

WORKDIR /app

# Cài PyTorch CPU-only trước rồi cài các gói còn lại để giảm dung lượng image
COPY requirements.txt .
RUN pip install --index-url https://download.pytorch.org/whl/cpu torch==2.6.0 \
    && pip install -r requirements.txt

COPY app ./app
COPY scripts ./scripts
COPY NOTICE ./NOTICE

# Thư mục model_cache sẽ được mount read-only hoặc copy sẵn ở bước build production
RUN mkdir -p /app/model_cache && chown -R appuser:appuser /app

USER appuser
EXPOSE 8090

CMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8090", "--workers", "1"]
