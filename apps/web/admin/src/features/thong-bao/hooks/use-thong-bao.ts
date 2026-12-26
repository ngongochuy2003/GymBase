import type { ListParams } from '@gymbase/web-shared/api';
import { useActionMutation } from '@gymbase/web-shared/hooks';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { thongBaoApi } from '../api/thong-bao-api';
import { HOAN_TAT } from '../config/nhan-thong-bao';

const RESOURCE = 'thong-bao-he-thong';
const REFRESH_MS = 5_000;

/** Còn đợt đang gửi thì tự tải lại để số người nhận chạy theo. */
export const useDotThongBao = (params: ListParams) =>
  useQuery({
    queryKey: [RESOURCE, 'list', params],
    queryFn: ({ signal }) => thongBaoApi.layDanhSach(params, {}, signal),
    placeholderData: keepPreviousData,
    refetchInterval: ({ state }) =>
      state.data?.data.some((dot) => dot.trang_thai !== HOAN_TAT) ? REFRESH_MS : false,
  });

export const useGuiThongBao = () => useActionMutation(thongBaoApi.gui, [RESOURCE]);
