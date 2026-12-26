import type { LoaiCuocGoi, CuocGoi } from '../types';
import type { TrangThaiCuocGoiApp } from './bo-dieu-khien';

/** `mm:ss`, hoặc `h:mm:ss` khi quá một giờ. */
export function dinhDangDongHo(ms: number): string {
  const tong = Number.isFinite(ms) && ms > 0 ? Math.floor(ms / 1000) : 0;
  const gio = Math.floor(tong / 3600);
  const phut = Math.floor((tong % 3600) / 60);
  const giay = tong % 60;
  const hai = (n: number) => String(n).padStart(2, '0');
  return gio > 0 ? `${gio}:${hai(phut)}:${hai(giay)}` : `${hai(phut)}:${hai(giay)}`;
}

const NHAN_KET_QUA = {
  hoan_thanh: 'Cuộc gọi đã kết thúc',
  nho: 'Không trả lời',
  tu_choi: 'Đã bị từ chối',
  huy: 'Đã hủy',
  ban: 'Máy bận',
  loi: 'Cuộc gọi bị lỗi',
} as const;

/** Dòng trạng thái dưới tên người gọi trên màn gọi. `dongHo` là chuỗi đồng hồ khi đang nói. */
export function nhanTrangThaiMan(
  trangThai: Pick<TrangThaiCuocGoiApp, 'pha' | 'ketQua'>,
  dongHo = '00:00',
): string {
  switch (trangThai.pha) {
    case 'dang_goi_di':
      return 'Đang gọi...';
    case 'do_chuong_den':
      return 'Cuộc gọi đến';
    case 'dang_nghe':
      return 'Đang kết nối...';
    case 'dang_noi':
      return dongHo;
    case 'ket_thuc':
      return NHAN_KET_QUA[trangThai.ketQua ?? 'hoan_thanh'];
    default:
      return '';
  }
}

/**
 * Biểu tượng và sắc thái của dòng cuộc gọi trong khung chat. Server ghi sẵn câu chữ ("Cuộc gọi video 5 phút", "Cuộc gọi nhỡ"...),
 * app chỉ đọc lại câu đó để chọn biểu tượng; kết quả không thành công hiện màu báo lỗi.
 */
export function kieuDongCuocGoi(noiDung: string | null): {
  icon: 'call' | 'videocam';
  loi: boolean;
} {
  const chu = noiDung ?? '';
  const thanhCong = /^Cuộc gọi (video|thoại) /.test(chu);
  return {
    icon: /^Cuộc gọi video /.test(chu) ? 'videocam' : 'call',
    loi: chu !== '' && !thanhCong,
  };
}

/**
 * Nút "Tham gia" trong khung chat nhóm: có khi nhóm còn cuộc gọi diễn ra (`GET cuoc-goi/dang-dien-ra`) và mình chưa ở trong
 * một cuộc gọi nào. Trả `null` là không hiện.
 */
export function layThongTinThamGia(
  cuoc: Pick<CuocGoi, 'id' | 'loai' | 'trang_thai'> | null | undefined,
  trangThai: Pick<TrangThaiCuocGoiApp, 'pha' | 'maCuocGoi'>,
): { maCuocGoi: string; loai: LoaiCuocGoi; nhan: string } | null {
  if (!cuoc || cuoc.trang_thai === 'ket_thuc' || trangThai.pha !== 'khong') return null;
  return {
    maCuocGoi: cuoc.id,
    loai: cuoc.loai,
    nhan: cuoc.loai === 'video' ? 'Nhóm đang gọi video' : 'Nhóm đang gọi thoại',
  };
}

/** Một người trong phòng gọi nhóm, đã gộp thông tin từ LiveKit và danh sách thành viên. */
export type NguoiPhong = {
  id: string;
  ten: string;
  laToi: boolean;
  mic: boolean;
  coHinh: boolean;
  dangNoi: boolean;
};

/**
 * Chia lưới gọi nhóm: một ô lớn và các ô nhỏ. Ô lớn là người được ghim (còn trong phòng), không thì người đang nói, người khác
 * đang có hình, người khác đầu tiên, cuối cùng là mình. Ô nhỏ là phần còn lại, mình xếp cuối.
 */
export function chiaLuoi(
  nguoi: readonly NguoiPhong[],
  ghimId?: string,
): { chinh?: NguoiPhong; phu: NguoiPhong[] } {
  const khac = nguoi.filter((n) => !n.laToi);
  const chinh =
    nguoi.find((n) => n.id === ghimId) ??
    khac.find((n) => n.dangNoi) ??
    khac.find((n) => n.coHinh) ??
    khac[0] ??
    nguoi[0];
  const con = nguoi.filter((n) => n !== chinh);
  return { chinh, phu: [...con.filter((n) => !n.laToi), ...con.filter((n) => n.laToi)] };
}

/** Tên hiện trên ô: mình là "Bạn", người đã rời nhóm (không còn trong danh sách) là "Thành viên cũ". */
export function tenNguoiTrongPhong(
  id: string,
  laToi: boolean,
  thanhVien: readonly { tai_khoan_id: string; ten_hien_thi: string }[] | undefined,
): string {
  if (laToi) return 'Bạn';
  if (!thanhVien) return 'Thành viên';
  return thanhVien.find((t) => t.tai_khoan_id === id)?.ten_hien_thi ?? 'Thành viên cũ';
}
