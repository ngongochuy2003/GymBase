import { useMutation, useQueryClient } from '@tanstack/react-query';
import { loTrinhApi, type TaoLoTrinhDto } from '../api/lo-trinh-api';
import { boAnhChuaVaoNhap, idCacAnh, taiAnhConThieu } from '../data/anh-da-tai';
import type { BuaAnKeHoach, LichTapTheoTuan } from '../types';
import { anhCanTaiLen, keHoachGuiDi } from '../utils/tao-yeu-cau';

export type YeuCauTao = Omit<TaoLoTrinhDto, 'bua_an' | 'lich_tap'> & {
  buaAn: readonly BuaAnKeHoach[];
  lichTap: LichTapTheoTuan;
};

/** Tải ảnh món, ảnh bài tập lên rồi tạo lộ trình. */
export function useTaoLoTrinh() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ buaAn, lichTap, ...thongTin }: YeuCauTao) => {
      await taiAnhConThieu(anhCanTaiLen(buaAn, lichTap, thongTin.so_tuan));
      try {
        return await loTrinhApi.tao({
          ...thongTin,
          ...keHoachGuiDi(buaAn, lichTap, thongTin.so_tuan, idCacAnh),
        });
      } catch (loi) {
        boAnhChuaVaoNhap();
        throw loi;
      }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['lo-trinh'] }),
  });
}
