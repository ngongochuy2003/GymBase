import { getMobClient } from '@/core/api/mobile-client';
import type {
  BaiTap,
  BuaAnKeHoach,
  CheckInHangCho,
  HoatDongGanDay,
  KeHoachBuaAn,
  KeHoachBuoiTap,
  KeHoachLoTrinh,
  TrangThaiDuyet,
  LoaiLoTrinh,
  LoaiNhiemVu,
  LoTrinhQuanLy,
  NguoiLoTrinh,
  QuyenXemAnh,
  ThanhVienLoTrinh,
  TrangThaiLoTrinh,
  TrangThaiThamGia,
  TheCuaToi,
} from '../types';
import { gioVietNam, nhanNgayGan } from '../utils/ngay';
import { nhanBuoiTap } from '../utils/nhiem-vu';
import type { FormNhap } from '../utils/nhap';

export type ThanhVienDto = {
  tai_khoan_id: string;
  ten_hien_thi: string;
  anh_dai_dien_url: string | null;
  trang_thai: TrangThaiThamGia;
};

export type NguoiDto = {
  tai_khoan_id: string;
  ten_hien_thi: string;
  anh_dai_dien_url: string | null;
};

/** Một thẻ của `GET /api/v1/mob/lo-trinh/cua-toi`; `pt` null là lộ trình tự tạo. */
export type TheCuaToiDto = {
  id: string;
  ten_lo_trinh: string;
  loai_lo_trinh: LoaiLoTrinh;
  trang_thai: TrangThaiLoTrinh;
  tu_tao: boolean;
  ngay_bat_dau: string;
  ngay_ket_thuc: string;
  so_tuan: number;
  tuan_hien_tai: number;
  tien_do: number;
  ly_do_dong: string | null;
  /** URL ký sẵn của ảnh bìa; null là chưa có ảnh. */
  anh_bia_url?: string | null;
  pt: NguoiDto | null;
};

export type CuaToiDto = {
  loi_moi: TheCuaToiDto[];
  dang_thuc_hien: TheCuaToiDto[];
  da_ket_thuc: TheCuaToiDto[];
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
  nhiem_vu_tiep_theo: NhiemVuTheDto | null;
};

/** Dòng nhiệm vụ trên thẻ lộ trình đang chạy; `qua_han` là đã bỏ lỡ. `ngay`, `gio` theo giờ Việt Nam. */
export type NhiemVuTheDto = {
  loai: 'bua_an' | 'buoi_tap';
  tieu_de: string;
  ngay: string;
  gio: string;
  qua_han: boolean;
};

/** `GET /api/v1/mob/lo-trinh/{id}/tien-do`: tổng quan của một thành viên. Cân nặng và ảnh xếp cũ trước. */
export type TienDoDto = {
  ten_lo_trinh: string;
  ngay_ket_thuc: string;
  muc_tieu: string | null;
  can_nang_muc_tieu: { bat_dau: number; muc_tieu: number } | null;
  can_nang: { ghi_luc: string; tuan: number; can_nang_kg: number }[];
  buoi_tap: { da_check: number; tong: number };
  bua_an: { da_check: number; tong: number };
  /** 0 đến 100; null khi chưa có nhiệm vụ đến hạn. */
  tuan_thu: number | null;
  /** Chỉ ảnh người gọi được xem. */
  anh: {
    chi_so_id: string;
    ghi_luc: string;
    tuan: number;
    url: string;
    che_do_xem_anh: QuyenXemAnh;
  }[];
  so_anh_an: number;
  nhan_xet_moi_nhat: {
    nguoi_danh_gia: NguoiDto;
    nhan_xet: string;
    /** UTC. */
    ngay_danh_gia: string;
  } | null;
};

export type LocLichSu = {
  /** Bỏ trống: người quản lý thấy mọi thành viên, người khác thấy của mình. */
  hoc_vien_id?: string;
  loai?: 'bua_an' | 'buoi_tap';
  ket_qua?: 'da_check' | 'bo_lo';
  /** `da_danh_gia` gộp `dat` và `can_dieu_chinh`. */
  trang_thai?: 'cho_kiem_tra' | 'dat' | 'can_dieu_chinh' | 'da_danh_gia';
};

/** `GET /api/v1/mob/lo-trinh/{id}/lich-su-check-in`, ngày mới trước. */
export type LichSuDto = {
  data: {
    /** null là dòng bỏ lỡ. */
    check_in_id: string | null;
    lich_nhiem_vu_id: string;
    hoc_vien: NguoiDto;
    ngay: string;
    tuan: number;
    loai: 'bua_an' | 'buoi_tap';
    tieu_de: string;
    gio: string;
    mo_ta: string | null;
    nhom_co: string | null;
    kcal: number | null;
    trang_thai: 'cho_kiem_tra' | 'dat' | 'can_dieu_chinh' | 'bo_lo';
    ket_qua: KetQuaCheckInDto | null;
    /** UTC. */
    gui_luc: string | null;
    anh_url: string | null;
  }[];
  meta: TrangQuanLyDto['meta'];
  /** Đếm trên mọi trang, chỉ theo bộ lọc `loai`. */
  so_luong: { cho_kiem_tra: number; dat: number; can_dieu_chinh: number; bo_lo: number };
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

export type LoTrinhChiTietDto = Omit<
  TheQuanLyDto,
  'so_check_in_cho_duyet' | 'nhiem_vu_tiep_theo'
> & {
  tuan_hien_tai: number;
  muc_tieu: string | null;
  mo_ta: string | null;
  anh_bia_url?: string | null;
  pt: NguoiDto | null;
  /** Lời nhắn PT gửi cho người gọi. */
  loi_nhan: string | null;
};

/** Một dòng của `GET /api/v1/mob/lo-trinh/{id}/hoat-dong`; `luc` là UTC, `nguoi` null là việc của hệ thống (hết hạn tự đóng). */
export type HoatDongDto = {
  id: string;
  loai: 'tham_gia' | 'tu_choi' | 'check_in' | 'danh_gia' | 'dong';
  luc: string;
  nguoi: NguoiDto | null;
  noi_dung: string;
};

export type TrangHoatDongDto = {
  data: HoatDongDto[];
  meta: { page: number; page_size: number; total: number; total_page: number };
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
  can_nang_moi_tuan: number | null;
  anh_moi_may_tuan: number | null;
};

export type TrangThaiNhiemVuDto =
  'chua_toi_khung' | 'trong_khung' | 'da_gui' | 'da_duyet' | 'can_bo_sung' | 'bo_lo' | 'da_ghi';

/**
 * Một nhiệm vụ của `GET /api/v1/mob/lo-trinh/{id}/nhiem-vu`. `trang_thai` là của người gọi nếu họ đang tham gia, không thì
 * theo khung giờ; `thanh_vien_ids`, `da_lam_ids` chỉ người quản lý nhận.
 */
export type NhiemVuDto = {
  id: string;
  loai: LoaiNhiemVu;
  tieu_de: string;
  gio: string;
  mo_tu: string;
  dong_luc: string;
  trang_thai: TrangThaiNhiemVuDto;
  ket_qua: 'da_an' | 'bo_bua' | 'da_tap' | 'tap_mot_phan' | 'nghi_tap' | null;
  mo_ta: string | null;
  kcal: number | null;
  nhom_co: string | null;
  thoi_luong_phut: number | null;
  so_bai_tap: number | null;
  thanh_vien_ids: string[] | null;
  da_lam_ids: string[] | null;
  /** Check-in của người gọi cho nhiệm vụ này; null khi chưa gửi. */
  check_in_id: string | null;
};

export type KetQuaCheckInDto = NonNullable<NhiemVuDto['ket_qua']>;
export type TrangThaiCheckInDto = 'cho_kiem_tra' | 'dat' | 'can_dieu_chinh' | 'hoan_thanh';

/** Nội dung học viên tự điền; `anh_tep_tin_ids` là file upload với mục đích `check_in`. */
export type NoiDungCheckInDto = {
  ket_qua: KetQuaCheckInDto;
  ghi_chu: string;
  anh_tep_tin_ids: string[];
  bai_tap_xong_ids: string[];
};

export type CheckInDaLuuDto = { id: string; trang_thai: TrangThaiCheckInDto };

/** `GET /api/v1/mob/check-in/{id}`; `ke_hoach` là bản chụp mục kế hoạch lúc gửi. */
export type CheckInDto = {
  id: string;
  lo_trinh_id: string;
  ten_lo_trinh: string;
  tu_tao: boolean;
  lich_nhiem_vu_id: string;
  loai: 'bua_an' | 'buoi_tap';
  ngay: string;
  trang_thai: TrangThaiCheckInDto;
  ket_qua: KetQuaCheckInDto;
  ghi_chu: string | null;
  phien_ban: number;
  /** UTC. */
  gui_luc: string;
  sua_duoc: boolean;
  /** Người gọi là PT phụ trách và bản này đang chờ duyệt. */
  duoc_danh_gia: boolean;
  lo_trinh_da_dong: boolean;
  hoc_vien: NguoiDto;
  ke_hoach: {
    tieu_de: string;
    gio: string;
    mo_ta: string | null;
    kcal: number | null;
    anh_url: string | null;
    nhom_co: string | null;
    thoi_luong_phut: number | null;
    bai_tap: KeHoachDto['lich_tap'][number]['buoi'][number]['bai_tap'];
  };
  bai_tap_xong_ids: string[];
  anh: { tep_tin_id: string; url: string }[];
  danh_gia: {
    ten_nguoi_danh_gia: string;
    nhan_xet: string | null;
    /** UTC. */
    ngay_danh_gia: string;
  } | null;
};

/** Một dòng của `GET /api/v1/mob/check-in/cho-duyet`. */
export type CheckInChoDuyetDto = {
  id: string;
  lo_trinh_id: string;
  ten_lo_trinh: string;
  hoc_vien: NguoiDto;
  loai: CheckInDto['loai'];
  tieu_de: string;
  ngay: string;
  /** UTC. */
  gui_luc: string;
  ket_qua: KetQuaCheckInDto;
  phien_ban: number;
  ghi_chu: string | null;
  anh: CheckInDto['anh'];
};

export type TrangChoDuyetDto = {
  data: CheckInChoDuyetDto[];
  meta: TrangQuanLyDto['meta'];
};

/** Duyệt (`dat`) hoặc yêu cầu bổ sung (`can_dieu_chinh`) đúng phiên bản đang xem. */
export type DanhGiaDto = {
  trang_thai: 'dat' | 'can_dieu_chinh';
  phien_ban: number;
  nhan_xet: string;
};

/** Các bản của `POST /api/v1/mob/check-in/duyet-nhieu`, mỗi bản kèm phiên bản đang xem. */
export type BanDuyetDto = { id: string; phien_ban: number };

export type DuyetNhieuDto = {
  da_duyet: string[];
  /** Bản không ghi; `ly_do` là mã lỗi của đánh giá riêng bản đó. */
  bo_qua: { id: string; ly_do: string }[];
};

/**
 * Số bản app gửi mỗi lần duyệt nhiều. Server nhận tới 100, nhưng ghi tuần tự từng bản nên lô lớn dễ quá thời gian chờ 15
 * giây của client.
 */
export const SO_BAN_MOI_LAN_DUYET = 20;

export type NhiemVuNgayDto = { ngay: string; nhiem_vu: NhiemVuDto[] };

export type NhiemVuDanhSachDto = { cac_ngay: NhiemVuNgayDto[] };

/** Một lần ghi cân nặng hoặc ảnh cơ thể; `ghi_luc` là UTC. */
export type ChiSoDto = {
  id: string;
  ghi_luc: string;
  tuan: number;
  can_nang_kg: number | null;
  ghi_chu: string | null;
  anh: { tep_tin_id: string; url: string } | null;
  che_do_xem_anh: QuyenXemAnh;
};

/**
 * `GET /api/v1/mob/lo-trinh/lich-tap?tu=&den=`: buổi tập của PT trong các lộ trình mình quản lý (tối đa 42 ngày). Giờ dạng
 * `HH:mm` giờ Việt Nam, giờ kết thúc không quá `24:00`; xếp theo ngày rồi giờ bắt đầu.
 */
export type BuoiLichTapDto = {
  ngay: string;
  lo_trinh_id: string;
  /** Mỗi dòng buổi tập là đúng một lần xuất hiện. */
  dong_id: string;
  ten_lo_trinh: string;
  loai_lo_trinh: 'don' | 'nhom';
  trang_thai_lo_trinh: TrangThaiLoTrinh | 'tam_dung';
  ten_buoi: string;
  nhom_co: string | null;
  gio_bat_dau: string;
  gio_ket_thuc: string;
  thoi_luong_phut: number;
  /** Phiên bản kế hoạch của lộ trình lúc tải lịch; gửi lại khi xóa buổi để biết lịch đã đổi ở nơi khác chưa. */
  phien_ban: number;
  /** Bài của buổi theo thứ tự trong kế hoạch. */
  bai_tap: { ten: string; so_set: number; so_lan: string | null }[];
  hoc_vien: { tai_khoan_id: string; ten_hien_thi: string; anh_dai_dien_url: string | null }[];
};

export type LichTapDto = { buoi: BuoiLichTapDto[] };

/** Buổi sau khi dời là dòng lịch mới: `dong_id` và `phien_ban` này dùng để hoàn tác (dời ngược). */
export type BuoiDaDoiDto = { dong_id: string; phien_ban: number };

/** `GET /api/v1/mob/lo-trinh/{id}/chi-so/{nhiemVuId}`: nhiệm vụ cân nặng hoặc ảnh cơ thể đến hạn hôm nay. */
export type NhiemVuChiSoDto = {
  lich_nhiem_vu_id: string;
  loai: 'can_nang' | 'anh_co_the';
  tieu_de: string;
  ten_lo_trinh: string;
  tuan: number;
  hom_nay: ChiSoDto | null;
  lan_truoc: ChiSoDto | null;
  can_nang_muc_tieu: { bat_dau: number; muc_tieu: number } | null;
  /** Lộ trình tự tạo, không có PT; server cũ không trả. */
  tu_tao?: boolean;
};

/** Body của `PUT` cùng đường dẫn; `anh_tep_tin_id` là file upload với mục đích `progress`. */
export type GhiChiSoDto = {
  can_nang_kg?: number;
  anh_tep_tin_id?: string;
  ghi_chu?: string;
  che_do_xem_anh?: QuyenXemAnh;
};

/** Body của `POST /api/v1/mob/lo-trinh`. */
export type TaoLoTrinhDto = {
  /** Mã của một lần soạn: gửi lại cùng mã thì server trả lộ trình đã tạo, không tạo và mời lần nữa. */
  ma_lo_trinh_client?: string;
  anh_bia_tep_tin_id?: string;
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
  /** Mục tiêu theo chỉ số: có thì gửi đủ cả ba trường. Hiện chỉ có `can_nang` (kg). */
  chi_so_muc_tieu?: 'can_nang';
  gia_tri_bat_dau?: number;
  gia_tri_muc_tieu?: number;
};

/** Body của `PUT /api/v1/mob/lo-trinh/{id}`: cả phần sửa được. */
export type SuaLoTrinhDto = Pick<
  TaoLoTrinhDto,
  | 'ten_lo_trinh'
  | 'muc_tieu'
  | 'mo_ta'
  | 'bua_an'
  | 'lich_tap'
  | 'can_nang_moi_tuan'
  | 'anh_moi_may_tuan'
> & {
  anh_bia_tep_tin_id?: string;
  /** `phien_ban` của bản đã nạp; server trả 409 nếu lộ trình đã sang phiên bản khác. */
  phien_ban: number;
};

type AnhBanSuaDto = { anh_tep_tin_id: string | null; anh_url: string | null };

/**
 * `GET /api/v1/mob/lo-trinh/{id}/ban-sua`: kế hoạch có hiệu lực từ `ap_dung_tu` (ngày mai); `lich_tap` chỉ gồm các tuần từ
 * `tu_tuan`.
 */
export type BanSuaDto = {
  ten_lo_trinh: string;
  muc_tieu: string | null;
  mo_ta: string | null;
  anh_bia_tep_tin_id: string | null;
  anh_bia_url: string | null;
  loai_lo_trinh: LoaiLoTrinh;
  ngay_bat_dau: string;
  ngay_ket_thuc: string;
  so_tuan: number;
  ap_dung_tu: string;
  tu_tuan: number;
  bua_an: (AnhBanSuaDto & {
    ten: string;
    gio: string;
    mo_ta: string | null;
    kcal: number | null;
  })[];
  lich_tap: {
    tuan: number;
    buoi: {
      thu: number;
      ten: string;
      gio: string;
      nhom_co: string | null;
      thoi_luong_phut: number | null;
      bai_tap: (AnhBanSuaDto & {
        ten: string;
        so_set: number;
        so_lan: string | null;
        link: string | null;
      })[];
    }[];
  }[];
  can_nang_moi_tuan: number | null;
  anh_moi_may_tuan: number | null;
  phien_ban: number;
};

/**
 * `POST /api/v1/mob/lo-trinh/{id}/sao-chep`: nội dung một lộ trình đã có (mọi tuần) để soạn lộ trình mới. Ảnh là bản chép
 * mới, chưa gắn vào đâu; `muc_tieu` null khi mục tiêu cũ không còn dùng.
 */
export type SaoChepDto = Pick<
  BanSuaDto,
  | 'ten_lo_trinh'
  | 'muc_tieu'
  | 'mo_ta'
  | 'anh_bia_tep_tin_id'
  | 'anh_bia_url'
  | 'so_tuan'
  | 'bua_an'
  | 'lich_tap'
  | 'can_nang_moi_tuan'
  | 'anh_moi_may_tuan'
>;

/** Nháp của người gọi; chưa lưu thì `du_lieu` là null. Server không đọc nội dung `du_lieu`. */
export type NhapDto = {
  du_lieu: FormNhap | null;
  anh: { tep_tin_id: string; url: string }[];
};

const SO_LO_TRINH_MOI_TRANG = 20;
const SO_CHECK_IN_MOI_TRANG = 20;
const SO_DONG_LICH_SU_MOI_TRANG = 20;
/** Khối "Hoạt động gần đây" chỉ hiện trang đầu. */
const SO_DONG_HOAT_DONG = 10;

/** Body đóng lộ trình: kết quả người quản lý chọn và lý do (bắt buộc, tối đa 300 ký tự). */
export type DongLoTrinhDto = { ket_qua: 'hoan_thanh' | 'that_bai'; ly_do: string };

export const loTrinhApi = {
  async moiHocVien(loTrinhId: string, hocVienId: string): Promise<void> {
    await getMobClient().post(`/lo-trinh/${loTrinhId}/moi`, { hoc_vien_id: hocVienId });
  },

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
  async saoChep(id: string): Promise<SaoChepDto> {
    const { data } = await getMobClient().post<SaoChepDto>(`/lo-trinh/${id}/sao-chep`);
    return data;
  },
  async banSua(id: string): Promise<BanSuaDto> {
    const { data } = await getMobClient().get<BanSuaDto>(`/lo-trinh/${id}/ban-sua`);
    return data;
  },
  async sua(id: string, body: SuaLoTrinhDto): Promise<void> {
    await getMobClient().put(`/lo-trinh/${id}`, body);
  },
  async cuaToi(): Promise<CuaToiDto> {
    const { data } = await getMobClient().get<CuaToiDto>('/lo-trinh/cua-toi');
    return data;
  },
  async thamGia(id: string): Promise<void> {
    await getMobClient().post(`/lo-trinh/${id}/tham-gia`);
  },
  async tuChoi(id: string): Promise<void> {
    await getMobClient().post(`/lo-trinh/${id}/tu-choi`);
  },
  async dong(id: string, body: DongLoTrinhDto): Promise<void> {
    await getMobClient().post(`/lo-trinh/${id}/dong`, body);
  },
  async quanLy(loc: {
    /** Không truyền là mọi trạng thái. */
    trangThai?: TrangThaiLoTrinh;
    /** Không truyền là mọi tháng. */
    thang?: string;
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
  /** `soNgay` ngày từ hôm nay (giờ Việt Nam). */
  async nhiemVu(id: string, soNgay: number): Promise<NhiemVuDanhSachDto> {
    const { data } = await getMobClient().get<NhiemVuDanhSachDto>(`/lo-trinh/${id}/nhiem-vu`, {
      params: { so_ngay: soNgay },
    });
    return data;
  },
  async lichTap(tu: string, den: string): Promise<LichTapDto> {
    const { data } = await getMobClient().get<LichTapDto>('/lo-trinh/lich-tap', {
      params: { tu, den },
    });
    return data;
  },
  /** `DELETE /lo-trinh/{id}/buoi-tap/{dongId}`: xóa buổi từ ngày mai; 409 nếu lịch đã đổi ở nơi khác. */
  async xoaBuoiTap(loTrinhId: string, dongId: string, phienBan: number): Promise<void> {
    await getMobClient().delete(`/lo-trinh/${loTrinhId}/buoi-tap/${dongId}`, {
      params: { phien_ban: phienBan },
    });
  },
  /**
   * `POST /lo-trinh/{id}/buoi-tap/{dongId}/doi`: dời buổi sang `ngay` (`yyyy-MM-dd`) và `gio` (`HH:mm`). `hoan_tac` là lần
   * dời ngược: giờ cũ có thể có phút lẻ nên server không bắt bội số 15 phút. `thoi_luong_phut` bỏ trống thì giữ thời lượng cũ.
   */
  async doiBuoiTap(
    loTrinhId: string,
    dongId: string,
    body: {
      ngay: string;
      gio: string;
      phien_ban: number;
      hoan_tac?: boolean;
      thoi_luong_phut?: number;
    },
  ): Promise<BuoiDaDoiDto> {
    const { data } = await getMobClient().post<BuoiDaDoiDto>(
      `/lo-trinh/${loTrinhId}/buoi-tap/${dongId}/doi`,
      body,
    );
    return data;
  },
  async guiCheckIn(
    loTrinhId: string,
    body: NoiDungCheckInDto & { lich_nhiem_vu_id: string },
  ): Promise<CheckInDaLuuDto> {
    const { data } = await getMobClient().post<CheckInDaLuuDto>(
      `/lo-trinh/${loTrinhId}/check-in`,
      body,
    );
    return data;
  },
  async suaCheckIn(id: string, body: NoiDungCheckInDto): Promise<CheckInDaLuuDto> {
    const { data } = await getMobClient().put<CheckInDaLuuDto>(`/check-in/${id}`, body);
    return data;
  },
  async checkIn(id: string): Promise<CheckInDto> {
    const { data } = await getMobClient().get<CheckInDto>(`/check-in/${id}`);
    return data;
  },
  async checkInChoDuyet(loTrinhId: string | undefined, page: number): Promise<TrangChoDuyetDto> {
    const { data } = await getMobClient().get<TrangChoDuyetDto>('/check-in/cho-duyet', {
      params: { lo_trinh_id: loTrinhId, page, page_size: SO_CHECK_IN_MOI_TRANG },
    });
    return data;
  },
  async danhGiaCheckIn(id: string, body: DanhGiaDto): Promise<void> {
    await getMobClient().post(`/check-in/${id}/danh-gia`, body);
  },
  async duyetNhieu(cacBan: BanDuyetDto[]): Promise<DuyetNhieuDto> {
    const { data } = await getMobClient().post<DuyetNhieuDto>('/check-in/duyet-nhieu', {
      cac_check_in: cacBan,
    });
    return data;
  },
  async nhiemVuChiSo(loTrinhId: string, nhiemVuId: string): Promise<NhiemVuChiSoDto> {
    const { data } = await getMobClient().get<NhiemVuChiSoDto>(
      `/lo-trinh/${loTrinhId}/chi-so/${nhiemVuId}`,
    );
    return data;
  },
  async ghiChiSo(loTrinhId: string, nhiemVuId: string, body: GhiChiSoDto): Promise<void> {
    await getMobClient().put(`/lo-trinh/${loTrinhId}/chi-so/${nhiemVuId}`, body);
  },
  /** Bỏ trống `hocVienId` là tiến độ của người gọi. */
  async tienDo(id: string, hocVienId?: string): Promise<TienDoDto> {
    const { data } = await getMobClient().get<TienDoDto>(`/lo-trinh/${id}/tien-do`, {
      params: { hoc_vien_id: hocVienId },
    });
    return data;
  },
  async lichSu(id: string, loc: LocLichSu, page: number): Promise<LichSuDto> {
    const { data } = await getMobClient().get<LichSuDto>(`/lo-trinh/${id}/lich-su-check-in`, {
      params: { ...loc, page, page_size: SO_DONG_LICH_SU_MOI_TRANG },
    });
    return data;
  },
  async doiCheDoXem(chiSoId: string, cheDo: QuyenXemAnh): Promise<void> {
    await getMobClient().put(`/chi-so/${chiSoId}/che-do-xem`, { che_do_xem_anh: cheDo });
  },
  async chiTiet(id: string): Promise<LoTrinhChiTietDto> {
    const { data } = await getMobClient().get<LoTrinhChiTietDto>(`/lo-trinh/${id}`);
    return data;
  },
  /** Chỉ người quản lý lộ trình xem được. */
  async hoatDong(id: string, page = 1): Promise<TrangHoatDongDto> {
    const { data } = await getMobClient().get<TrangHoatDongDto>(`/lo-trinh/${id}/hoat-dong`, {
      params: { page, page_size: SO_DONG_HOAT_DONG },
    });
    return data;
  },
  async keHoach(id: string): Promise<KeHoachDto> {
    const { data } = await getMobClient().get<KeHoachDto>(`/lo-trinh/${id}/ke-hoach`);
    return data;
  },
};

/** Dòng hiển thị của khối "Hoạt động gần đây"; việc không có người làm hiện dưới tên "Hệ thống". */
export function thanhHoatDong(trang: TrangHoatDongDto): HoatDongGanDay[] {
  return trang.data.map((h) => ({
    id: h.id,
    nguoi: h.nguoi ? thanhNguoi(h.nguoi) : { id: 'he-thong', ten: 'Hệ thống' },
    noiDung: h.noi_dung,
    thoiDiem: gioVietNam(h.luc),
  }));
}

export function thanhNguoi(dto: {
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

export function thanhPt(dto: NguoiDto | null): NguoiLoTrinh | undefined {
  return dto ? thanhNguoi(dto) : undefined;
}

function thongTinChung(dto: TheQuanLyDto | TheCuaToiDto | LoTrinhChiTietDto) {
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

export function thanhTheCuaToi(dto: TheCuaToiDto | LoTrinhChiTietDto): TheCuaToi {
  return {
    ...thongTinChung(dto),
    tuanHienTai: dto.tuan_hien_tai,
    anhBia: dto.anh_bia_url ?? undefined,
    pt: thanhPt(dto.pt),
  };
}

export function thanhTheQuanLy(dto: TheQuanLyDto): LoTrinhQuanLy {
  return {
    ...thongTinChung(dto),
    nguoiThamGia: dto.thanh_vien.map(thanhNguoi),
    soCheckInChoDuyet: dto.so_check_in_cho_duyet,
    nhiemVuTiepTheo: dto.nhiem_vu_tiep_theo ? thanhNhiemVuThe(dto.nhiem_vu_tiep_theo) : undefined,
  };
}

/** Ví dụ "Buổi tập Upper A (hôm nay, 17:30)"; quá hạn thì "Check-in Bữa sáng (hôm qua, 07:00)". */
function thanhNhiemVuThe(dto: NhiemVuTheDto): LoTrinhQuanLy['nhiemVuTiepTheo'] {
  const ten = dto.loai === 'buoi_tap' ? nhanBuoiTap(dto.tieu_de) : dto.tieu_de;
  return {
    loai: dto.loai,
    chiTiet: `${dto.qua_han ? `Check-in ${ten.replace(/^Buổi tập/, 'buổi tập')}` : ten} (${nhanNgayGan(dto.ngay)}, ${dto.gio})`,
    quaHan: dto.qua_han,
  };
}

/** Một dòng lịch sử đã check-in thành dòng check-in của PT-03; chỉ gọi khi dòng có `check_in_id`. */
export function thanhDongCheckIn(dto: LichSuDto['data'][number]) {
  return {
    id: dto.check_in_id!,
    loai: dto.loai,
    tieuDe: dto.tieu_de,
    thoiDiem: gioVietNam(dto.gui_luc!),
    hocVien: thanhNguoi(dto.hoc_vien),
    trangThai: thanhTrangThaiDuyet(dto.trang_thai as TrangThaiCheckInDto),
  };
}

export function thanhLoTrinhChiTiet(dto: LoTrinhChiTietDto): LoTrinhQuanLy {
  return {
    ...thongTinChung(dto),
    anhBia: dto.anh_bia_url ?? undefined,
    nguoiThamGia: dto.thanh_vien.map(thanhNguoi),
    soCheckInChoDuyet: 0,
  };
}

/**
 * Kế hoạch từ API sang hình của form: tuần 1 là bản chung; tuần sau chỉ ghi riêng khi khác tuần 1 (so cả nội dung, bỏ id vì
 * mỗi tuần là các dòng độc lập, adr.md, N51), để chấm "tuần sửa riêng" đúng chỗ.
 */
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
  const noiDung = (so: number) =>
    JSON.stringify(tuan(so), (khoa, giaTri: unknown) => (khoa === 'id' ? undefined : giaTri));
  const tuanDau = noiDung(1);
  const rieng = Object.fromEntries(
    Array.from({ length: Math.max(0, soTuan - 1) }, (_, i) => i + 2)
      .filter((so) => noiDung(so) !== tuanDau)
      .map((so) => [so, tuan(so)]),
  );
  return { buaAn, lichTap: { chung: tuan(1), rieng } };
}

type BaiTapDto = CheckInDto['ke_hoach']['bai_tap'][number];

function thanhBaiTap(x: BaiTapDto): BaiTap {
  return {
    id: x.id,
    ten: x.ten,
    soSet: x.so_set,
    soLan: x.so_lan ?? '',
    link: x.link ?? undefined,
    anh: x.anh_url ?? undefined,
  };
}

export function thanhKeHoachBuaAn(dto: {
  ten: string;
  gio: string;
  mo_ta: string | null;
  kcal: number | null;
  anh_url: string | null;
}): KeHoachBuaAn {
  return {
    ten: dto.ten,
    gio: dto.gio,
    moTa: dto.mo_ta ?? undefined,
    kcal: dto.kcal ?? undefined,
    anh: dto.anh_url ?? undefined,
  };
}

export function thanhKeHoachBuoiTap(dto: {
  ten: string;
  gio: string;
  nhom_co: string | null;
  thoi_luong_phut: number | null;
  bai_tap: BaiTapDto[];
}): KeHoachBuoiTap {
  return {
    ten: dto.ten,
    gio: dto.gio,
    nhomCo: dto.nhom_co ?? undefined,
    thoiLuongPhut: dto.thoi_luong_phut ?? undefined,
    baiTap: dto.bai_tap.map(thanhBaiTap),
  };
}

/** Một dòng hàng chờ duyệt (PT-03, PT-05). */
export function thanhCheckInChoDuyet(dto: CheckInChoDuyetDto): CheckInHangCho {
  return {
    loTrinhId: dto.lo_trinh_id,
    tenLoTrinh: dto.ten_lo_trinh,
    ketQua: dto.ket_qua,
    ghiChu: dto.ghi_chu ?? undefined,
    anh: dto.anh.map((a) => a.url),
    id: dto.id,
    loai: dto.loai,
    tieuDe: dto.tieu_de,
    thoiDiem: gioVietNam(dto.gui_luc),
    hocVien: thanhNguoi(dto.hoc_vien),
    trangThai: 'cho_duyet',
    phienBan: dto.phien_ban,
  };
}

export function thanhTrangThaiDuyet(trangThai: TrangThaiCheckInDto): TrangThaiDuyet {
  if (trangThai === 'cho_kiem_tra') return 'cho_duyet';
  return trangThai === 'can_dieu_chinh' ? 'can_bo_sung' : 'da_duyet';
}
