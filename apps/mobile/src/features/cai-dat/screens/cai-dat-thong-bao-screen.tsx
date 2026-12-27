import { useState } from 'react';
import { Text } from '@/components/ui/font-text';
import { ManCon } from '../components/man-con';
import { DongCongTac, NhomMuc } from '../components/nhom-muc';

/** `ma` trùng enum `LoaiThongBao` của backend. */
const NHOM = [
  { tieuDe: 'Tin nhắn', loai: [{ ma: 'tin_nhan', nhan: 'Tin nhắn mới' }] },
  {
    tieuDe: 'Nhắc nhở',
    loai: [
      { ma: 'nhac_tap', nhan: 'Nhắc tập' },
      { ma: 'nhac_an', nhan: 'Nhắc ăn' },
      { ma: 'nhac_can_nang', nhan: 'Nhắc ghi cân nặng' },
      { ma: 'nhac_anh_co_the', nhan: 'Nhắc chụp ảnh cơ thể' },
    ],
  },
  {
    tieuDe: 'Lộ trình',
    loai: [
      { ma: 'loi_moi_lo_trinh', nhan: 'Lời mời vào lộ trình' },
      { ma: 'cap_nhat_lo_trinh', nhan: 'Lộ trình được cập nhật' },
      { ma: 'check_in', nhan: 'Check-in' },
      { ma: 'danh_gia', nhan: 'Đánh giá check-in' },
    ],
  },
  {
    tieuDe: 'Bạn bè',
    loai: [
      { ma: 'loi_moi_ket_ban', nhan: 'Lời mời kết bạn' },
      { ma: 'chap_nhan_ket_ban', nhan: 'Chấp nhận kết bạn' },
    ],
  },
  {
    tieuDe: 'Khác',
    loai: [
      { ma: 'xac_minh_pt', nhan: 'Xác minh PT' },
      { ma: 'he_thong', nhan: 'Thông báo từ GymBase' },
    ],
  },
];

export function CaiDatThongBaoScreen() {
  // TODO(CAIDAT): đọc và lưu qua API cài đặt thông báo (chưa có ở backend); hiện chỉ giữ trong màn, thoát là mất.
  const [daTat, setDaTat] = useState<Record<string, boolean>>({});

  return (
    <ManCon tieuDe="Cài đặt thông báo">
      <Text className="text-sm text-muted-foreground">
        Tắt một loại thì không còn chuông, thông báo vẫn nằm trong hộp thư.
      </Text>
      {NHOM.map((nhom) => (
        <NhomMuc key={nhom.tieuDe} tieuDe={nhom.tieuDe}>
          {nhom.loai.map((l) => (
            <DongCongTac
              key={l.ma}
              nhan={l.nhan}
              bat={!daTat[l.ma]}
              onDoi={(bat) => setDaTat((cu) => ({ ...cu, [l.ma]: !bat }))}
            />
          ))}
        </NhomMuc>
      ))}
    </ManCon>
  );
}
