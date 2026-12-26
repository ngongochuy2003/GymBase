import { fetchPage, type ListParams, type QueryValues } from '@gymbase/web-shared/api';
import { apiClient } from '@/core/runtime';
import type { ChiTietHoSoPt, HoSoPt } from '../types';

const PATH = '/xac-minh-pt';
const one = (taiKhoanId: string) => `${PATH}/${encodeURIComponent(taiKhoanId)}`;

export type LyDoInput = { taiKhoanId: string; lyDo: string };

export const duyetPtApi = {
  layDanhSach: (params: ListParams, query: QueryValues, signal?: AbortSignal) =>
    fetchPage<HoSoPt>(apiClient, PATH, params, query, signal),
  async layChiTiet(taiKhoanId: string, signal?: AbortSignal): Promise<ChiTietHoSoPt> {
    const { data } = await apiClient.get<ChiTietHoSoPt>(one(taiKhoanId), { signal });
    return data;
  },
  async duyet(taiKhoanId: string): Promise<void> {
    await apiClient.post(`${one(taiKhoanId)}/duyet`);
  },
  async tuChoi({ taiKhoanId, lyDo }: LyDoInput): Promise<void> {
    await apiClient.post(`${one(taiKhoanId)}/tu-choi`, { ly_do: lyDo });
  },
  async thuHoi({ taiKhoanId, lyDo }: LyDoInput): Promise<void> {
    await apiClient.post(`${one(taiKhoanId)}/thu-hoi`, { ly_do: lyDo });
  },
};
