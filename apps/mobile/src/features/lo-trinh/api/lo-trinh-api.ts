import { getMobClient } from '@/core/api/mobile-client';
import type {
  BuaAnKeHoach,
  KeHoachLoTrinh,
  LoaiLoTrinh,
  LoTrinhQuanLy,
  NguoiLoTrinh,
  ThanhVienLoTrinh,
  TrangThaiLoTrinh,
  TrangThaiThamGia,
} from '../types';
import type { FormNhap } from '../utils/nhap';

export type ThanhVienDto = {
  tai_khoan_id: string;
  ten_hien_thi: string;
  anh_dai_dien_url: string | null;
  trang_thai: TrangThaiThamGia;
};

/** Một thẻ của `GET /api/v1/mob/lo-trinh/quan-ly`. */
export type TheQuanLyDto = {
  id: string;
  ten_lo_trinh: string;
  loai_lo_trinh: LoaiLoTrinh;
  trang_thai: TrangThaiLoTrinh;
  tu_tao: boolean;
  ngay_bat_dau: string;
  ngay_ket_thuc: string;
  so_tuan: number;
  tien_do: number;
  ly_do_dong: string | null;
  thanh_vien: ThanhVienDto[];
  so_check_in_cho_duyet: number;
};

export type ThongKeQuanLyDto = {
  so_hoc_vien: number;
  so_check_in_cho_duyet: number;
  so_buoi_tap_hom_nay: number;
};

export type TrangQuanLyDto = {
  data: TheQuanLyDto[];
  meta: { page: number; page_size: number; total: number; total_page: number };
  thong_ke: ThongKeQuanLyDto | null;
};

export type LoTrinhChiTietDto = Omit<TheQuanLyDto, 'so_check_in_cho_duyet'> & {
  tuan_hien_tai: number;
  muc_tieu: string | null;
  mo_ta: string | null;
  pt: { tai_khoan_id: string; ten_hien_thi: string; anh_dai_dien_url: string | null } | null;
};

export type KeHoachDto = {
  bua_an: {
    id: string;
    ten: string;
    gio: string;
    mo_ta: string | null;
    kcal: number | null;
    anh_url: string | null;
  }[];
  lich_tap: {
    tuan: number;
    buoi: {
      id: string;
      thu: number;
      ten: string;
      gio: string;
      nhom_co: string | null;
      thoi_luong_phut: number | null;
      bai_tap: {
        id: string;
        ten: string;
        so_set: number;
        so_lan: string | null;
        link: string | null;
        anh_url: string | null;
      }[];
    }[];
  }[];
};

/** Body của `POST /api/v1/mob/lo-trinh`. */
export type TaoLoTrinhDto = {
  ten_lo_trinh: string;
  muc_tieu: string;
  ngay_bat_dau: string;
  so_tuan: number;
  mo_ta?: string;
  hoc_vien_ids: string[];
  bua_an: { ten: string; gio: string; mo_ta?: string; kcal?: number; anh_tep_tin_id?: string }[];
  lich_tap: {
    tuan: number;
    buoi: {
      thu: number;
      ten: string;
      gio: string;
      nhom_co?: string;
      thoi_luong_phut?: number;
      bai_tap: {
        ten: string;
        so_set: number;
        so_lan?: string;
        link?: string;
        anh_tep_tin_id?: string;
      }[];
    }[];
  }[];
  can_nang_moi_tuan?: number;
  anh_moi_may_tuan?: number;
};

/** Nháp của người gọi; chưa lưu thì `du_lieu` là null. Server không đọc nội dung `du_lieu`. */
export type NhapDto = {
  du_lieu: FormNhap | null;
  anh: { tep_tin_id: string; url: string }[];
};

const SO_LO_TRINH_MOI_TRANG = 20;

export const loTrinhApi = {
  async nhap(): Promise<NhapDto> {
    const { data } = await getMobClient().get<NhapDto>('/lo-trinh/nhap');
    return data;
  },
  async luuNhap(body: { du_lieu: FormNhap; anh_tep_tin_ids: string[] }): Promise<void> {
    await getMobClient().put('/lo-trinh/nhap', body);
  },
  async xoaNhap(): Promise<void> {
    await getMobClient().delete('/lo-trinh/nhap');
  },
  async tao(body: TaoLoTrinhDto): Promise<{ id: string }> {
    const { data } = await getMobClient().post<{ id: string }>('/lo-trinh', body);
    return data;
  },
  async quanLy(loc: {
    trangThai: TrangThaiLoTrinh;
    thang: string;
    page: number;
  }): Promise<TrangQuanLyDto> {
    const { data } = await getMobClient().get<TrangQuanLyDto>('/lo-trinh/quan-ly', {
      params: {
        trang_thai: loc.trangThai,
        thang: loc.thang,
        page: loc.page,
        page_size: SO_LO_TRINH_MOI_TRANG,
      },
    });
    return data;
  },
  async chiTiet(id: string): Promise<LoTrinhChiTietDto> {
    const { data } = await getMobClient().get<LoTrinhChiTietDto>(`/lo-trinh/${id}`);
    return data;
  },
  async keHoach(id: string): Promise<KeHoachDto> {
    const { data } = await getMobClient().get<KeHoachDto>(`/lo-trinh/${id}/ke-hoach`);
    return data;
  },
};

function thanhNguoi(dto: {
  tai_khoan_id: string;
  ten_hien_thi: string;
  anh_dai_dien_url: string | null;
}): NguoiLoTrinh {
  return {
    id: dto.tai_khoan_id,
    ten: dto.ten_hien_thi,
    anh: dto.anh_dai_dien_url ?? undefined,
  };
}

export function thanhThanhVien(dto: ThanhVienDto): ThanhVienLoTrinh {
  return { ...thanhNguoi(dto), thamGia: dto.trang_thai };
}

export function thanhPt(dto: LoTrinhChiTietDto['pt']): NguoiLoTrinh | undefined {
  return dto ? thanhNguoi(dto) : undefined;
}

function thongTinChung(dto: TheQuanLyDto | LoTrinhChiTietDto) {
  return {
    id: dto.id,
    ten: dto.ten_lo_trinh,
    loai: dto.loai_lo_trinh,
    trangThai: dto.trang_thai,
    tuTao: dto.tu_tao,
    ngayBatDau: dto.ngay_bat_dau,
    ngayKetThuc: dto.ngay_ket_thuc,
    tongTuan: dto.so_tuan,
    tienDo: dto.tien_do,
    lyDoDong: dto.ly_do_dong ?? undefined,
  };
}

export function thanhTheQuanLy(dto: TheQuanLyDto): LoTrinhQuanLy {
  return {
    ...thongTinChung(dto),
    nguoiThamGia: dto.thanh_vien.map(thanhNguoi),
    soCheckInChoDuyet: dto.so_check_in_cho_duyet,
  };
}

export function thanhLoTrinhChiTiet(dto: LoTrinhChiTietDto): LoTrinhQuanLy {
  return {
    ...thongTinChung(dto),
    nguoiThamGia: dto.thanh_vien.map(thanhNguoi),
    soCheckInChoDuyet: 0,
  };
}

/** Kế hoạch từ API sang hình của form: tuần 1 là bản chung, mọi tuần sau ghi riêng vì đã độc lập (adr.md, N51). */
export function thanhKeHoach(dto: KeHoachDto, soTuan: number): KeHoachLoTrinh {
  const tuan = (so: number) =>
    (dto.lich_tap.find((t) => t.tuan === so)?.buoi ?? []).map((b) => ({
      thu: b.thu,
      ten: b.ten,
      gio: b.gio,
      nhomCo: b.nhom_co ?? undefined,
      thoiLuongPhut: b.thoi_luong_phut ?? undefined,
      baiTap: b.bai_tap.map((x) => ({
        id: x.id,
        ten: x.ten,
        soSet: x.so_set,
        soLan: x.so_lan ?? '',
        link: x.link ?? undefined,
        anh: x.anh_url ?? undefined,
      })),
    }));
  const buaAn: BuaAnKeHoach[] = dto.bua_an.map((b) => ({
    id: b.id,
    ten: b.ten,
    gio: b.gio,
    bat: true,
    moTa: b.mo_ta ?? undefined,
    kcal: b.kcal ?? undefined,
    anh: b.anh_url ?? undefined,
  }));
  const rieng = Object.fromEntries(
    Array.from({ length: Math.max(0, soTuan - 1) }, (_, i) => [i + 2, tuan(i + 2)]),
  );
  return { buaAn, lichTap: { chung: tuan(1), rieng } };
}
