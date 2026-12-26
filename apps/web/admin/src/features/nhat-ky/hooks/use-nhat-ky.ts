import type { ListParams, QueryValues } from '@gymbase/web-shared/api';
import { usePageQuery } from '@gymbase/web-shared/hooks';
import { NHAT_KY_KEY } from '@/core/query-client';
import { layNhatKy } from '../api/nhat-ky-api';

export const useNhatKy = (params: ListParams, query: QueryValues) =>
  usePageQuery(NHAT_KY_KEY, layNhatKy, params, query);
