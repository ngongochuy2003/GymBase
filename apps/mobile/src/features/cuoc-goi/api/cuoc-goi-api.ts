import { getMobClient } from '@/core/api/mobile-client';
import type { BatDauCuocGoiInput, CuocGoi } from '../types';

/** Các endpoint `/api/v1/mob/cuoc-goi` (docs/architecture/nhan-tin-goi-dien.md, mục 2.9). */
export const cuocGoiApi = {
  async batDau(input: BatDauCuocGoiInput): Promise<CuocGoi> {
    const { data } = await getMobClient().post<CuocGoi>('/cuoc-goi', input);
    return data;
  },

  /** Trạng thái hiện tại, không cấp token: dùng để kiểm tra chuông còn hiệu lực trước khi hiện màn gọi đến. */
  async xem(id: string): Promise<CuocGoi> {
    const { data } = await getMobClient().get<CuocGoi>(`/cuoc-goi/${id}`);
    return data;
  },

  /** Cuộc gọi đang diễn ra của hội thoại (nút "Tham gia" ở nhóm); `null` là không có (204). */
  async dangDienRa(cuocTroChuyenId: string): Promise<CuocGoi | null> {
    const { data } = await getMobClient().get<CuocGoi | ''>('/cuoc-goi/dang-dien-ra', {
      params: { cuoc_tro_chuyen_id: cuocTroChuyenId },
    });
    return data || null;
  },

  /** `ma_thiet_bi` để server không gửi tin tắt chuông "đã có máy nghe" về chính máy này. */
  async nghe(id: string, maThietBi?: string): Promise<CuocGoi> {
    const { data } = await getMobClient().post<CuocGoi>(`/cuoc-goi/${id}/nghe`, {
      ma_thiet_bi: maThietBi,
    });
    return data;
  },

  async tuChoi(id: string): Promise<CuocGoi> {
    const { data } = await getMobClient().post<CuocGoi>(`/cuoc-goi/${id}/tu-choi`);
    return data;
  },

  /** Người gọi hủy khi còn đổ chuông, hoặc tắt máy khi đang nói. */
  async ketThuc(id: string): Promise<CuocGoi> {
    const { data } = await getMobClient().post<CuocGoi>(`/cuoc-goi/${id}/ket-thuc`);
    return data;
  },
};
