import type { BuaAnKeHoach, LichTapTheoTuan, NguoiLoTrinh } from '../types';

export interface MucTheoDoiNhap {
  bat: boolean;
  tanSuat: string;
}

/** Cả form tạo lộ trình, đúng hình lưu trong `du_lieu` của nháp. Ảnh ghi bằng `file_id` thay cho đường dẫn. */
export interface FormNhap {
  ten: string;
  mucTieu: string | null;
  /** Số tuần dạng chuỗi như ô chọn. */
  thoiGian: string | null;
  ngayBatDau: string;
  hocVien: NguoiLoTrinh[];
  buaAn: BuaAnKeHoach[];
  lichTap: LichTapTheoTuan;
  canNang: MucTheoDoiNhap;
  anhCoThe: MucTheoDoiNhap;
  ghiChu: string;
}

/** Đổi mọi ảnh của kế hoạch; `doi` trả `undefined` thì bỏ ảnh. */
export function doiAnh(
  buaAn: readonly BuaAnKeHoach[],
  lichTap: LichTapTheoTuan,
  doi: (anh: string) => string | undefined,
): Pick<FormNhap, 'buaAn' | 'lichTap'> {
  const thay = <T extends { anh?: string }>(muc: T): T =>
    muc.anh ? { ...muc, anh: doi(muc.anh) } : muc;
  const tuan = (buoi: LichTapTheoTuan['chung']) =>
    buoi.map((b) => (b.baiTap ? { ...b, baiTap: b.baiTap.map(thay) } : b));
  return {
    buaAn: buaAn.map(thay),
    lichTap: {
      chung: tuan(lichTap.chung),
      rieng: Object.fromEntries(
        Object.entries(lichTap.rieng).map(([so, buoi]) => [so, tuan(buoi)]),
      ),
    },
  };
}

/** Mọi ảnh form đang giữ, không trùng. Khác lúc tạo: nháp giữ cả ảnh của bữa đang tắt và tuần ngoài thời gian đã chọn. */
export function moiAnh(buaAn: readonly BuaAnKeHoach[], lichTap: LichTapTheoTuan): string[] {
  const buoi = [lichTap.chung, ...Object.values(lichTap.rieng)].flat();
  const anh = [
    ...buaAn.map((b) => b.anh),
    ...buoi.flatMap((b) => (b.baiTap ?? []).map((x) => x.anh)),
  ];
  return [...new Set(anh.filter((a): a is string => Boolean(a)))];
}
