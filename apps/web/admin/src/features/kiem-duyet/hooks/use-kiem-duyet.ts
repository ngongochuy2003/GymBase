import type { ListParams, QueryValues } from '@gymbase/web-shared/api';
import { useActionMutation, usePageQuery } from '@gymbase/web-shared/hooks';
import { useQuery } from '@tanstack/react-query';
import { kiemDuyetApi } from '../api/kiem-duyet-api';

const RESOURCE = 'kiem-duyet';
/** Liên kết xem trước sống ba phút: mở lại sau hai phút thì xin liên kết mới. */
const PREVIEW_STALE_MS = 120_000;

export const useHangCho = (params: ListParams, query: QueryValues) =>
  usePageQuery(RESOURCE, kiemDuyetApi.layHangCho, params, query);

export const useChiTietTep = (fileId: string) =>
  useQuery({
    queryKey: [RESOURCE, 'chi-tiet', fileId],
    queryFn: ({ signal }) => kiemDuyetApi.layChiTiet(fileId, signal),
    staleTime: PREVIEW_STALE_MS,
    gcTime: PREVIEW_STALE_MS,
  });

/** Duyệt hay gỡ tệp cũng đổi cách bài viết hiện ra. */
export const useQuyetDinh = () =>
  useActionMutation(kiemDuyetApi.quyetDinh, [RESOURCE, 'bai-viet', 'bao-cao']);
