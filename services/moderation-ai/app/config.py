"""Cấu hình cho dịch vụ kiểm duyệt ảnh và video nội bộ GymBase."""

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_prefix="MODERATION_", env_file=".env", extra="ignore")

    # Model Falconsai/nsfw_image_detection (Apache-2.0) chạy offline từ thư mục local
    model_id: str = "Falconsai/nsfw_image_detection"
    model_revision: str = ""
    model_dir: str = "./model_cache"
    model_version: str = "falconsai-nsfw-v1"
    policy_version: str = "v1.0"

    # Bảo mật nội bộ (bắt buộc đặt khác rỗng ở production)
    internal_api_key: str = "dev-moderation-internal-key"

    # Giới hạn tài nguyên CPU
    torch_num_threads: int = 2
    batch_size: int = 8

    # Giới hạn an toàn tệp (theo giải pháp V1)
    max_image_bytes: int = 10 * 1024 * 1024  # 10 MB
    max_image_pixels: int = 20_000_000       # 20 MP
    max_image_side: int = 8192

    max_video_bytes: int = 30 * 1024 * 1024  # 30 MB
    max_video_duration_sec: float = 30.5     # 30s (+0.5s dung sai container)
    max_video_height: int = 720
    video_timeout_sec: int = 60

    # Tham số quét ảnh vùng biên (borderline multi-crop)
    borderline_low: float = 0.20
    borderline_high: float = 0.50
    enable_borderline_multicrop: bool = True

    # Tham số quét video (hybrid sampling + dedup + 2-pass zoom-in)
    video_fps: float = 2.0
    video_scene_threshold: float = 0.30
    video_max_frames_pass1: int = 80
    video_max_frames_pass2: int = 30
    phash_distance_threshold: int = 6
    zoomin_trigger_score: float = 0.25
    zoomin_window_sec: float = 0.5
    zoomin_fps: float = 4.0

    # Ngưỡng phân loại khởi điểm (hiệu chuẩn lại sau benchmark Phase 0)
    threshold_approve: float = 0.30
    threshold_high_risk: float = 0.95
    # Chỉ bật auto_reject khi QA chứng minh False Positive ảnh gym <= 1%
    enable_auto_reject: bool = False


settings = Settings()
