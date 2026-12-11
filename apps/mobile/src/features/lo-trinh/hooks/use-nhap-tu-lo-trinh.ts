import { useMutation } from '@tanstack/react-query';
import { loTrinhApi, type SaoChepDto } from '../api/lo-trinh-api';
import { themAnhChep } from '../data/anh-da-tai';
import type { BuoiTapTuan } from '../types';
import {
  thanhBuaAn,
  thanhBuoiCuaTuan,
  thanhTheoDoi,
  type NhanAnh,
} from '../utils/ke-hoach-ban-sua';
import type { FormNhap } from '../utils/nhap';

/** Phần của form tạo lấy được từ một lộ trình đã có: không gồm học viên và ngày bắt đầu. */
export type NoiDungNhap = Omit<FormNhap, 'ngayBatDau' | 'hocVien'>;

/** So hai tuần tập theo nội dung, bỏ id bài tập (mỗi tuần được cấp id khác). */
const noiDungTuan = (buoi: readonly BuoiTapTuan[]) =>
  JSON.stringify(buoi.map((b) => ({ ...b, baiTap: b.baiTap?.map((x) => ({ ...x, id: '' })) })));

function thanhNoiDung(dto: SaoChepDto): NoiDungNhap {
  const anh: NhanAnh = (id, url) => {
    if (!id || !url) return undefined;
    themAnhChep(url, id);
    return url;
  };
  // Form tạo có một lịch chung và các tuần sửa riêng: lấy tuần 1 làm chung, tuần nào khác thì để riêng.
  const chung = thanhBuoiCuaTuan(dto.lich_tap, 1, anh);
  const khacChung = Array.from({ length: dto.so_tuan - 1 }, (_, i) => i + 2)
    .map((so) => [so, thanhBuoiCuaTuan(dto.lich_tap, so, anh)] as const)
    .filter(([, buoi]) => noiDungTuan(buoi) !== noiDungTuan(chung));
  return {
    ten: dto.ten_lo_trinh,
    mucTieu: dto.muc_tieu,
    thoiGian: String(dto.so_tuan),
    ghiChu: dto.mo_ta ?? '',
    anhBia: anh(dto.anh_bia_tep_tin_id, dto.anh_bia_url),
    buaAn: thanhBuaAn(dto.bua_an, anh),
    lichTap: { chung, rieng: Object.fromEntries(khacChung) },
    ...thanhTheoDoi(dto),
  };
}

/** Lấy nội dung của một lộ trình đã có để điền vào form tạo. */
export function useNhapTuLoTrinh() {
  return useMutation({
    mutationFn: async (loTrinhId: string) => thanhNoiDung(await loTrinhApi.saoChep(loTrinhId)),
  });
}
