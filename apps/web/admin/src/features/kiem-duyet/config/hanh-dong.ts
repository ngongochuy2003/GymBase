import type { HanhDongKiemDuyet } from '../types';

type HanhDong = {
  hanhDong: HanhDongKiemDuyet;
  nhan: string;
  xong: string;
  /** Tệp bị gỡ khỏi app: hỏi lại và bắt buộc ghi lý do. */
  canLyDo?: { tieuDe: string; moTa: string };
};

const DUYET: HanhDong = { hanhDong: 'APPROVE', nhan: 'Duyệt', xong: 'Đã duyệt tệp.' };
const TU_CHOI: HanhDong = {
  hanhDong: 'REJECT',
  nhan: 'Từ chối',
  xong: 'Đã từ chối tệp.',
  canLyDo: {
    tieuDe: 'Từ chối tệp này',
    moTa: 'Bản đã phát hành bị xóa, không ai trên app xem được nữa. Người đăng nhận thông báo và có quyền khiếu nại một lần.',
  },
};
const GO: HanhDong = {
  hanhDong: 'HIDE',
  nhan: 'Gỡ khỏi app',
  xong: 'Đã gỡ tệp.',
  canLyDo: {
    tieuDe: 'Gỡ tệp đang hiển thị',
    moTa: 'Bản đã phát hành bị xóa ngay, không ai trên app xem được nữa. Người đăng nhận thông báo và có quyền khiếu nại một lần.',
  },
};
const XEM_LAI: HanhDong = {
  hanhDong: 'RESTORE',
  nhan: 'Đưa lại hàng chờ',
  xong: 'Đã đưa tệp về hàng chờ.',
};

const THEO_TRANG_THAI: Record<string, readonly HanhDong[]> = {
  can_xem_xet: [DUYET, TU_CHOI],
  cho_kiem_duyet: [DUYET, TU_CHOI],
  dang_kiem_duyet: [DUYET, TU_CHOI],
  da_duyet: [GO],
  tu_choi: [XEM_LAI],
  bi_go: [XEM_LAI],
};

/** Việc Admin làm được với một tệp, tùy trạng thái hiện tại. Tệp không cần duyệt thì không có. */
export const layHanhDong = (trangThai: string) => THEO_TRANG_THAI[trangThai] ?? [];

export const LY_DO_TU_CHOI_GOI_Y = [
  'Hình ảnh khỏa thân hoặc gợi dục.',
  'Hình ảnh bạo lực.',
  'Không liên quan tới tập luyện.',
  'Quảng cáo trái phép.',
] as const;
