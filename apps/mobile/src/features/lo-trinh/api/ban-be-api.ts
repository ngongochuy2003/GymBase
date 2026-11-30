import { getMobClient } from '@/core/api/mobile-client';
import type { NguoiLoTrinh } from '../types';

/** Một dòng của `GET /api/v1/mob/ban-be`. */
export type BanBeDto = {
  tai_khoan_id: string;
  ten_hien_thi: string;
  ten_nguoi_dung: string | null;
  anh_dai_dien_url: string | null;
};

export type TrangBanBe = {
  data: BanBeDto[];
  meta: { page: number; page_size: number; total: number; total_page: number };
};

const SO_BAN_MOI_TRANG = 20;

export const banBeApi = {
  /** Bạn bè đã chấp nhận kết bạn của người đang đăng nhập; `search` tìm theo tên hiển thị. */
  async get(page: number, search: string): Promise<TrangBanBe> {
    const { data } = await getMobClient().get<TrangBanBe>('/ban-be', {
      params: { page, page_size: SO_BAN_MOI_TRANG, search: search || undefined },
    });
    return data;
  },
};

export function thanhNguoiLoTrinh(ban: BanBeDto): NguoiLoTrinh {
  return {
    id: ban.tai_khoan_id,
    ten: ban.ten_hien_thi,
    tenNguoiDung: ban.ten_nguoi_dung ?? undefined,
    anh: ban.anh_dai_dien_url ?? undefined,
  };
}
