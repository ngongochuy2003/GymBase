import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { laKhongXemDuoc } from '../utils/loi-xem';

/** Phần thân của màn khi chưa có dữ liệu: đang tải, tải lỗi (thử lại được) hoặc không có. */
export function TrangThaiTai({
  dangTai,
  loi,
  thuLai,
  chuKhongCo,
}: {
  dangTai: boolean;
  loi: unknown;
  thuLai(): void;
  chuKhongCo: string;
}) {
  if (dangTai) {
    return (
      <View className="items-center p-8">
        <Text variant="muted">Đang tải…</Text>
      </View>
    );
  }
  if (loi && !laKhongXemDuoc(loi)) {
    return (
      <View className="items-center gap-3 p-8">
        <Text variant="muted">Không tải được dữ liệu.</Text>
        <Button variant="outline" accessibilityLabel="Thử lại" onPress={thuLai}>
          <Text>Thử lại</Text>
        </Button>
      </View>
    );
  }
  return (
    <View className="items-center p-8">
      <Text variant="muted">{chuKhongCo}</Text>
    </View>
  );
}
