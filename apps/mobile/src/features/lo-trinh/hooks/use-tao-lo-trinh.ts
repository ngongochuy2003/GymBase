import { useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { loTrinhApi, type TaoLoTrinhDto } from '../api/lo-trinh-api';
import { boAnhChuaVaoNhap, idCacAnh, taiAnhConThieu } from '../data/anh-da-tai';
import type { BuaAnKeHoach, LichTapTheoTuan } from '../types';
import { anhCanTaiLen, keHoachGuiDi } from '../utils/tao-yeu-cau';

export type YeuCauTao = Omit<TaoLoTrinhDto, 'bua_an' | 'lich_tap' | 'anh_bia_tep_tin_id'> & {
  buaAn: readonly BuaAnKeHoach[];
  lichTap: LichTapTheoTuan;
  anhBia?: string;
};

/** Số ảnh đã tải xong trên tổng số ảnh phải tải của lần tạo đang chạy. */
export interface TienDoTaiAnh {
  daTai: number;
  tong: number;
}

/** Tải ảnh bìa, ảnh món, ảnh bài tập lên rồi tạo lộ trình. */
export function useTaoLoTrinh() {
  const client = useQueryClient();
  const [tienDo, setTienDo] = useState<TienDoTaiAnh>({ daTai: 0, tong: 0 });
  const tao = useMutation({
    mutationFn: async ({ buaAn, lichTap, anhBia, ...thongTin }: YeuCauTao) => {
      const cacAnh = anhCanTaiLen(buaAn, lichTap, thongTin.so_tuan);
      await taiAnhConThieu(anhBia ? [...cacAnh, anhBia] : cacAnh, (daTai, tong) =>
        setTienDo({ daTai, tong }),
      );
      try {
        return await loTrinhApi.tao({
          ...thongTin,
          anh_bia_tep_tin_id: anhBia ? idCacAnh.get(anhBia) : undefined,
          ...keHoachGuiDi(buaAn, lichTap, thongTin.so_tuan, idCacAnh),
        });
      } catch (loi) {
        boAnhChuaVaoNhap();
        throw loi;
      }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['lo-trinh'] }),
  });
  return { ...tao, tienDo };
}
