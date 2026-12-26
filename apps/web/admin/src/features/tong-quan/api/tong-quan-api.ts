import { apiClient } from '@/core/runtime';
import type { TongQuan } from '../types';

export async function layTongQuan(soNgay: number, signal?: AbortSignal): Promise<TongQuan> {
  const { data } = await apiClient.get<TongQuan>('/tong-quan', {
    params: { so_ngay: soNgay },
    signal,
  });
  return data;
}
