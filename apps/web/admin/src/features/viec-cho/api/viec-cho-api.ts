import { apiClient } from '@/core/runtime';
import type { ViecCho } from '../types';

export async function layViecCho(signal?: AbortSignal): Promise<ViecCho> {
  const { data } = await apiClient.get<ViecCho>('/tong-quan/viec-cho', { signal });
  return data;
}
