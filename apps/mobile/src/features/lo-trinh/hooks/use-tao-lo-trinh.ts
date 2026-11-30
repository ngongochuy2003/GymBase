import { useRef } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { uploadMultipartFile } from '@/shared/file/file-uploader';
import { loTrinhApi, type TaoLoTrinhDto } from '../api/lo-trinh-api';
import type { BuaAnKeHoach, LichTapTheoTuan } from '../types';
import { anhCanTaiLen, keHoachGuiDi } from '../utils/tao-yeu-cau';

export type YeuCauTao = Omit<TaoLoTrinhDto, 'bua_an' | 'lich_tap'> & {
  buaAn: readonly BuaAnKeHoach[];
  lichTap: LichTapTheoTuan;
};

/** Tải ảnh món, ảnh bài tập lên rồi tạo lộ trình. */
export function useTaoLoTrinh() {
  const client = useQueryClient();
  // Ảnh đã tải xong thì giữ id: tải dở giữa chừng rồi bấm lại không tải trùng.
  const daTai = useRef(new Map<string, string>());
  return useMutation({
    mutationFn: async ({ buaAn, lichTap, ...thongTin }: YeuCauTao) => {
      for (const uri of anhCanTaiLen(buaAn, lichTap, thongTin.so_tuan)) {
        if (!daTai.current.has(uri)) {
          daTai.current.set(uri, (await uploadMultipartFile(uri, 'lo_trinh')).file_id);
        }
      }
      try {
        return await loTrinhApi.tao({
          ...thongTin,
          ...keHoachGuiDi(buaAn, lichTap, thongTin.so_tuan, daTai.current),
        });
      } catch (loi) {
        // Server gắn ảnh trước khi lưu lộ trình nên file có thể không dùng lại được: lần sau tải lại.
        daTai.current.clear();
        throw loi;
      }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['lo-trinh'] }),
  });
}
