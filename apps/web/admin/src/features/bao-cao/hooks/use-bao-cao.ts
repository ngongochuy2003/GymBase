import type { ListParams, QueryValues } from '@gymbase/web-shared/api';
import { useActionMutation, usePageQuery } from '@gymbase/web-shared/hooks';
import { baoCaoApi } from '../api/bao-cao-api';

const RESOURCE = 'bao-cao';

export const useBaoCao = (params: ListParams, query: QueryValues) =>
  usePageQuery(RESOURCE, baoCaoApi.layDanhSach, params, query);

/** Xử lý báo cáo có thể ẩn bài viết hoặc bình luận kèm theo. */
export const useXuLyBaoCao = () =>
  useActionMutation(baoCaoApi.xuLy, [RESOURCE, 'bai-viet', 'binh-luan']);
