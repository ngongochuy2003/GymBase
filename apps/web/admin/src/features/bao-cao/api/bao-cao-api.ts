import { fetchPage, type ListParams, type QueryValues } from '@gymbase/web-shared/api';
import { apiClient } from '@/core/runtime';
import type { BaoCao, XuLyBaoCaoInput } from '../types';

const PATH = '/bao-cao';

export const baoCaoApi = {
  layDanhSach: (params: ListParams, query: QueryValues, signal?: AbortSignal) =>
    fetchPage<BaoCao>(apiClient, PATH, params, query, signal),
  async xuLy({ id, ...body }: XuLyBaoCaoInput): Promise<void> {
    await apiClient.post(`${PATH}/${encodeURIComponent(id)}/xu-ly`, body);
  },
};
