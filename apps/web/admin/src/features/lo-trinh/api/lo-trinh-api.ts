import { fetchPage, type ListParams, type QueryValues } from '@gymbase/web-shared/api';
import { apiClient } from '@/core/runtime';
import type { LoTrinh } from '../types';

export const layLoTrinh = (params: ListParams, query: QueryValues, signal?: AbortSignal) =>
  fetchPage<LoTrinh>(apiClient, '/lo-trinh', params, query, signal);
