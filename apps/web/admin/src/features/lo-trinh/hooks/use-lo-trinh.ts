import type { ListParams, QueryValues } from '@gymbase/web-shared/api';
import { usePageQuery } from '@gymbase/web-shared/hooks';
import { layLoTrinh } from '../api/lo-trinh-api';

export const useLoTrinh = (params: ListParams, query: QueryValues) =>
  usePageQuery('lo-trinh', layLoTrinh, params, query);
