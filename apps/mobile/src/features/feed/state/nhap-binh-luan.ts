import { taoKhoNhap } from '@/shared/kho-nhap';
import type { BinhLuanDto } from '../api/feed-api';

export type NhapBinhLuan = {
  noiDung: string;
  traLoi: BinhLuanDto | null;
  /**
   * Câu vừa gửi hỏng, đã trả về đầu ô. Server có thể đã nhận nó (chỉ mất phản hồi): khi đó danh sách bình luận có mục mang
   * đúng `ma` này.
   */
  hong?: { ma: string; noiDung: string; chaId: string | null };
};

export const NHAP_RONG: NhapBinhLuan = { noiDung: '', traLoi: null };

/** Bình luận đang gõ dở theo bài viết, còn nguyên khi đóng bảng bình luận. */
export const nhapBinhLuan = taoKhoNhap(NHAP_RONG);
