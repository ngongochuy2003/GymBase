import { fetchPage, type ListParams, type QueryValues } from '@gymbase/web-shared/api';
import { apiClient } from '@/core/runtime';
import type { AnInput, BaiViet, BinhLuan } from '../types';

const PATH = '/quan-ly-bai-viet';
const BINH_LUAN_PATH = `${PATH}/binh-luan`;

const an =
  (path: string) =>
  async ({ id, lyDo }: AnInput): Promise<void> => {
    await apiClient.post(`${path}/${encodeURIComponent(id)}/an`, { ly_do: lyDo });
  };
const hien =
  (path: string) =>
  async (id: string): Promise<void> => {
    await apiClient.post(`${path}/${encodeURIComponent(id)}/hien`);
  };

export const baiVietApi = {
  layDanhSach: (params: ListParams, query: QueryValues, signal?: AbortSignal) =>
    fetchPage<BaiViet>(apiClient, PATH, params, query, signal),
  an: an(PATH),
  hien: hien(PATH),
};

export const binhLuanApi = {
  layDanhSach: (params: ListParams, query: QueryValues, signal?: AbortSignal) =>
    fetchPage<BinhLuan>(apiClient, BINH_LUAN_PATH, params, query, signal),
  an: an(BINH_LUAN_PATH),
  hien: hien(BINH_LUAN_PATH),
};
