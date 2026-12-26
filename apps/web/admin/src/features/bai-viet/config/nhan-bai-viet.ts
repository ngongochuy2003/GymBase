import { taoBoNhan } from '@/core/nhan';

export const CHE_DO_HIEN_THI = taoBoNhan({
  cong_khai: { label: 'Công khai', badge: 'neutral' },
  nguoi_theo_doi: { label: 'Người theo dõi', badge: 'neutral' },
  rieng_tu: { label: 'Chỉ mình tác giả', badge: 'neutral' },
});

export const DA_DANG = 'da_dang';
export const DANG_AN = 'an';

export const LY_DO_AN_GOI_Y = [
  'Nội dung vi phạm quy định cộng đồng.',
  'Spam, quảng cáo.',
  'Thông tin sai lệch về sức khỏe.',
] as const;
