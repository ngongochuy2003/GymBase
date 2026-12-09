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
