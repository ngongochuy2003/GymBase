import { fetchPage, type ListParams, type QueryValues } from '@gymbase/web-shared/api';
import { apiClient } from '@/core/runtime';
import type { NhatKy } from '../types';

export const layNhatKy = (params: ListParams, query: QueryValues, signal?: AbortSignal) =>
  fetchPage<NhatKy>(apiClient, '/nhat-ky', params, query, signal);
