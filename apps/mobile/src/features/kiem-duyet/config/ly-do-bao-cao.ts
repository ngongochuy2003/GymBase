import type { Ionicons } from '@expo/vector-icons';
import type { LyDoBaoCao } from '../types';

export type DoiTuongBaoCaoUi = 'bai_viet' | 'tuong_tac_bai_viet' | 'tai_khoan';

interface TruongHop {
  nhan: string;
  /** Không có là dùng cho cả bài viết lẫn người dùng. */
  chi?: 'bai_viet' | 'tai_khoan';
}

export interface NhomLyDo {
  id: LyDoBaoCao;
  nhan: string;
  icon: keyof typeof Ionicons.glyphMap;
  truongHop: readonly TruongHop[];
}

/** Cây trường hợp báo cáo, khớp `docs/business/bao-cao-vi-pham.md` mục 3. */
const NHOM_LY_DO: readonly NhomLyDo[] = [
  {
    id: 'an_toan_tre_em',
    icon: 'shield-outline',
    nhan: 'An toàn trẻ em',
    truongHop: [
      { nhan: 'Xâm hại, bóc lột tình dục trẻ em' },
      { nhan: 'Dụ dỗ, tống tiền tình dục' },
      { nhan: 'Lôi kéo gặp riêng, xin ảnh hoặc thông tin' },
      { nhan: 'Đăng thông tin, ảnh riêng tư của trẻ em' },
      { nhan: 'Người dùng dưới 13 tuổi', chi: 'tai_khoan' },
    ],
  },
  {
    id: 'tinh_duc',
    icon: 'eye-off-outline',
    nhan: 'Tình dục, khỏa thân',
    truongHop: [
      { nhan: 'Khiêu dâm, phô bày bộ phận sinh dục' },
      { nhan: 'Ảnh thân mật bị phát tán không đồng ý' },
      { nhan: 'Ảnh cắt ghép, deepfake tình dục' },
      { nhan: 'Mại dâm, chào mời tình dục' },
    ],
  },
  {
    id: 'quay_roi',
    icon: 'chatbubble-ellipses-outline',
    nhan: 'Quấy rối, thù ghét',
    truongHop: [
      { nhan: 'Xúc phạm, bắt nạt, chê bai ngoại hình' },
      { nhan: 'Theo dõi, đeo bám', chi: 'tai_khoan' },
      { nhan: 'Đe dọa bạo lực' },
      { nhan: 'Quấy rối tình dục' },
      { nhan: 'Kỳ thị' },
    ],
  },
  {
    id: 'nguy_hiem',
    icon: 'warning-outline',
    nhan: 'Bạo lực, nguy hiểm',
    truongHop: [
      { nhan: 'Cổ súy bạo lực' },
      { nhan: 'Hình ảnh máu me', chi: 'bai_viet' },
      { nhan: 'Thử thách nguy hiểm' },
      { nhan: 'Tự hại, rối loạn ăn uống, ăn kiêng cực đoan' },
      { nhan: 'Có nguy cơ tự tử, cần hỗ trợ khẩn cấp' },
    ],
  },
  {
    id: 'suc_khoe_sai_lech',
    icon: 'medkit-outline',
    nhan: 'Sức khỏe sai lệch, chất cấm',
    truongHop: [
      { nhan: 'Tuyên bố chữa bệnh, cam kết kết quả phi thực tế' },
      { nhan: 'Bán chất cấm, thuốc kê đơn' },
      { nhan: 'Hướng dẫn nguy hiểm, khuyên bỏ điều trị' },
      { nhan: 'Bán hàng bị kiểm soát khác' },
    ],
  },
  {
    id: 'lua_dao',
    icon: 'alert-circle-outline',
    nhan: 'Lừa đảo, giả mạo, spam',
    truongHop: [
      { nhan: 'Mạo danh người khác hoặc GymBase' },
      { nhan: 'Giả PT, giả chứng chỉ', chi: 'tai_khoan' },
      { nhan: 'Gian lận giao dịch, xin mật khẩu hoặc mã OTP' },
      { nhan: 'Spam, quảng cáo lừa đảo' },
      { nhan: 'Tương tác ảo, tài khoản giả, bot' },
    ],
  },
  {
    id: 'rieng_tu',
    icon: 'lock-closed-outline',
    nhan: 'Quyền riêng tư',
    truongHop: [
      { nhan: 'Công khai số điện thoại, địa chỉ' },
      { nhan: 'Đăng ảnh, tin nhắn, hồ sơ sức khỏe của người khác' },
      { nhan: 'Quay lén' },
    ],
  },
  {
    id: 'ban_quyen',
    icon: 'ribbon-outline',
    nhan: 'Bản quyền, thương hiệu',
    truongHop: [
      { nhan: 'Sao chép bài, ảnh, video, nhạc' },
      { nhan: 'Sao chép giáo án, lộ trình' },
      { nhan: 'Dùng trái phép nhãn hiệu' },
    ],
  },
  {
    id: 'quan_he_pt',
    icon: 'people-outline',
    nhan: 'Quan hệ PT – học viên',
    truongHop: [
      { nhan: 'PT khai sai năng lực' },
      { nhan: 'Lạm dụng dữ liệu, đăng ảnh trước/sau không xin phép' },
      { nhan: 'Ép buộc, lợi dụng quan hệ huấn luyện' },
      { nhan: 'Lịch giả, xác nhận buổi tập chưa diễn ra' },
      { nhan: 'Ép tập nguy hiểm, kê đơn trái phép' },
    ],
  },
  { id: 'khac', nhan: 'Lý do khác', icon: 'ellipsis-horizontal-circle-outline', truongHop: [] },
];

/** Bình luận dùng chung cây với bài viết. Bản quyền chỉ hiện cho nội dung; quan hệ PT – học viên chỉ cho người dùng có quan hệ đó. */
export function layNhomLyDo(loai: DoiTuongBaoCaoUi, coQuanHePt = false): NhomLyDo[] {
  const kieu = loai === 'tai_khoan' ? 'tai_khoan' : 'bai_viet';
  return NHOM_LY_DO.filter((nhom) => {
    if (nhom.id === 'ban_quyen') return kieu === 'bai_viet';
    if (nhom.id === 'quan_he_pt') return loai === 'tai_khoan' && coQuanHePt;
    return true;
  }).map((nhom) => ({
    ...nhom,
    truongHop: nhom.truongHop.filter((t) => !t.chi || t.chi === kieu),
  }));
}
