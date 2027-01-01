import { fetchPage, type ListParams, type QueryValues } from '@gymbase/web-shared/api';
import { apiClient } from '@/core/runtime';
import type { KhangCao } from '../types';

const PATH = '/khang-cao';
const duongDan = (id: string, viec: string) => `${PATH}/${encodeURIComponent(id)}/${viec}`;

export const khangCaoApi = {
  layDanhSach: (params: ListParams, query: QueryValues, signal?: AbortSignal) =>
    fetchPage<KhangCao>(apiClient, PATH, params, query, signal),
  async duyet(id: string): Promise<void> {
    await apiClient.post(duongDan(id, 'duyet'));
  },
  async tuChoi({ id, phan_hoi }: { id: string; phan_hoi: string }): Promise<void> {
    await apiClient.post(duongDan(id, 'tu-choi'), { phan_hoi });
  },
};
