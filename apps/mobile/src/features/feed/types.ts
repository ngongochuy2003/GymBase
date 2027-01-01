export interface FeedPostData {
  id: string;
  authorId?: string;
  author: { id?: string; name: string; avatarUri?: string };
  timeLabel: string;
  /** Lúc đăng (ISO); có thì nhãn thời gian tự cập nhật, không thì dùng `timeLabel`. */
  publishedAt?: string;
  /** `che_do_hien_thi` của server: `cong_khai`, `nguoi_theo_doi`, `rieng_tu`. */
  visibility?: string;
  content: string;
  imageUri?: string;
  imageUris?: string[];
  /** Ảnh, video đang chờ kiểm duyệt (nằm trong `imageUris`). */
  pendingUris?: string[];
  topicId?: string;
  /** Số đếm theo id action (like, comment...). */
  counts?: Record<string, number>;
  /** Trạng thái bật ban đầu theo id action (đã thích, đã lưu...). */
  initialActive?: Record<string, boolean>;
}

/** Mẫu cấu hình một action trên PostCard; thêm action mới = thêm một object. */
export interface PostActionTemplate {
  id: string;
  icon: string;
  activeIcon?: string;
  /** Có thể bật/tắt (tim, bookmark). */
  toggle?: boolean;
  /** Trạng thái bật tắt do màn cha giữ (`post.initialActive`), thẻ bài không tự nhớ. */
  tuCha?: boolean;
  /** Hiện số lấy từ `post.counts[id]`. */
  showCount?: boolean;
  /** Căn phải hàng action. */
  align?: 'start' | 'end';
}
