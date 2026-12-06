import { View } from 'react-native';
import { Text } from '@/components/ui/text';

/** Lý do một nhiệm vụ chỉ xem được: chưa tới khung check-in, hoặc đã qua khung mà chưa gửi (N69). */
export type LyDoChiXem = 'sap_toi' | 'bo_lo';

const NOI_DUNG: Record<LyDoChiXem, string> = {
  sap_toi: 'Chưa tới giờ check-in. Bạn xem trước được nội dung, khi tới giờ mới gửi được.',
  bo_lo: 'Đã quá giờ check-in nên không gửi được nữa. Bạn vẫn xem lại được nội dung.',
};

/** Đọc tham số `chiXem` của route; giá trị lạ thì coi như không phải chế độ chỉ xem. */
export function docLyDoChiXem(giaTri: string | undefined): LyDoChiXem | undefined {
  return giaTri === 'sap_toi' || giaTri === 'bo_lo' ? giaTri : undefined;
}

/** Thông báo ở đầu form check-in khi chỉ xem được. */
export function BaoChiXem({ lyDo }: { lyDo: LyDoChiXem }) {
  return (
    <View accessibilityRole="alert" className="rounded-xl bg-secondary px-4 py-3">
      <Text className="text-sm text-muted-foreground">{NOI_DUNG[lyDo]}</Text>
    </View>
  );
}
