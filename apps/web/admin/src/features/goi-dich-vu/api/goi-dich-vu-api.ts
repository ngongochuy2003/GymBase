import { fetchPage, type ListParams } from '@gymbase/web-shared/api';
import { apiClient } from '@/core/runtime';
import type { GoiDichVu, GoiDichVuInput, TaiKhoanDungGoi } from '../types';

const PATH = '/goi-dich-vu';
const one = (id: string) => `${PATH}/${encodeURIComponent(id)}`;

export const goiDichVuApi = {
  async layDanhSach(signal?: AbortSignal): Promise<GoiDichVu[]> {
    const { data } = await apiClient.get<GoiDichVu[]>(PATH, { signal });
    return data;
  },
  async them(input: GoiDichVuInput & { ma: string }): Promise<void> {
    await apiClient.post(PATH, input);
  },
  async sua(id: string, input: GoiDichVuInput): Promise<void> {
    await apiClient.put(one(id), input);
  },
  layTaiKhoan: (id: string, params: ListParams, signal?: AbortSignal) =>
    fetchPage<TaiKhoanDungGoi>(apiClient, `${one(id)}/tai-khoan`, params, {}, signal),
  /** `denNgay` dạng `YYYY-MM-DD`, bỏ trống là không hạn. Gán gói mặc định là kết thúc gói đang dùng. */
  async gan(id: string, taiKhoanId: string, denNgay: string | null): Promise<void> {
    await apiClient.post(`${one(id)}/gan`, { tai_khoan_id: taiKhoanId, den_ngay: denNgay });
  },
};
