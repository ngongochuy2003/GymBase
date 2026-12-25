import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  guiBaoCaoViPham,
  guiKhieuNaiKiemDuyet,
  layTrangThaiKiemDuyet,
} from '../api/kiem-duyet-api';
import type { TaoBaoCaoRequest, TrangThaiKiemDuyet } from '../types';

const TRANG_THAI_DANG_CHO: ReadonlySet<TrangThaiKiemDuyet> = new Set([
  'cho_kiem_duyet',
  'dang_kiem_duyet',
]);

export function khoaTrangThaiKiemDuyet(fileId: string) {
  return ['kiem-duyet', 'status', fileId] as const;
}

/**
 * Tự động polling nhẹ mỗi 5 giây khi tệp đang ở trạng thái chờ/đang kiểm duyệt,
 * và tự dừng ngay khi đã có kết quả cuối hoặc chuyển hàng chờ admin.
 */
export function useTrangThaiKiemDuyet(fileId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: khoaTrangThaiKiemDuyet(fileId ?? ''),
    queryFn: () => layTrangThaiKiemDuyet(fileId!),
    enabled: Boolean(fileId) && enabled,
    refetchInterval: (query) => {
      const tt = query.state.data?.trang_thai_kiem_duyet;
      return tt && TRANG_THAI_DANG_CHO.has(tt) ? 5000 : false;
    },
  });
}

export function useGuiKhieuNaiKiemDuyet() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ fileId, lyDo }: { fileId: string; lyDo: string }) =>
      guiKhieuNaiKiemDuyet(fileId, lyDo),
    onSuccess: (_data, variables) => {
      void queryClient.invalidateQueries({
        queryKey: khoaTrangThaiKiemDuyet(variables.fileId),
      });
    },
  });
}

export function useGuiBaoCaoViPham() {
  return useMutation({
    mutationFn: (payload: TaoBaoCaoRequest) => guiBaoCaoViPham(payload),
  });
}
