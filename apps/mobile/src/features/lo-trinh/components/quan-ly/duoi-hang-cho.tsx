import { View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import type { useHangChoDuyet } from '../../hooks/use-check-in';

export type HangChoDuyet = ReturnType<typeof useHangChoDuyet>;

/** Phần dưới danh sách check-in chờ duyệt: báo tải lỗi kèm thử lại, hoặc nút tải trang sau. */
export function DuoiHangCho({ hangCho }: { hangCho: HangChoDuyet }) {
  if (hangCho.loi) {
    return (
      <View className="items-center gap-2 py-2">
        <Text accessibilityRole="alert" className="text-sm text-destructive">
          Không tải được check-in chờ duyệt.
        </Text>
        <Button
          variant="outline"
          accessibilityLabel="Thử tải lại check-in chờ duyệt"
          onPress={hangCho.thuLai}
        >
          <Text>Thử lại</Text>
        </Button>
      </View>
    );
  }
  return hangCho.conTrangSau ? (
    <Button
      variant="outline"
      accessibilityLabel="Xem thêm check-in chờ duyệt"
      disabled={hangCho.dangTaiThem}
      onPress={hangCho.taiThem}
    >
      <Text>Xem thêm</Text>
    </Button>
  ) : null;
}
