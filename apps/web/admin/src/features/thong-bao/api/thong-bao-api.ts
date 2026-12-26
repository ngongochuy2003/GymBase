import { fetchPage, type ListParams, type QueryValues } from '@gymbase/web-shared/api';
import { apiClient } from '@/core/runtime';
import type { DotThongBao, ThongBaoInput } from '../types';

const PATH = '/thong-bao-he-thong';

export const thongBaoApi = {
  layDanhSach: (params: ListParams, query: QueryValues, signal?: AbortSignal) =>
    fetchPage<DotThongBao>(apiClient, PATH, params, query, signal),
  /** API nhận việc rồi gửi nền theo lô, nên trả về ngay. */
  async gui(input: ThongBaoInput): Promise<void> {
    await apiClient.post(PATH, input);
  },
};
