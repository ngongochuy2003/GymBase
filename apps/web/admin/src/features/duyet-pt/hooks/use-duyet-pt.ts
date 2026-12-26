import type { ListParams, QueryValues } from '@gymbase/web-shared/api';
import { useActionMutation, usePageQuery } from '@gymbase/web-shared/hooks';
import { useQuery } from '@tanstack/react-query';
import { duyetPtApi } from '../api/duyet-pt-api';

const RESOURCE = 'duyet-pt';
/** Màn tài khoản cũng hiện trạng thái xác minh. */
const LIEN_QUAN = [RESOURCE, 'tai-khoan'];

export const useDanhSachPt = (params: ListParams, query: QueryValues) =>
  usePageQuery(RESOURCE, duyetPtApi.layDanhSach, params, query);

export const useChiTietPt = (taiKhoanId: string) =>
  useQuery({
    queryKey: [RESOURCE, 'chi-tiet', taiKhoanId],
    queryFn: ({ signal }) => duyetPtApi.layChiTiet(taiKhoanId, signal),
  });

export const useDuyetPt = () => useActionMutation(duyetPtApi.duyet, LIEN_QUAN);
export const useTuChoiPt = () => useActionMutation(duyetPtApi.tuChoi, LIEN_QUAN);
export const useThuHoiPt = () => useActionMutation(duyetPtApi.thuHoi, LIEN_QUAN);
