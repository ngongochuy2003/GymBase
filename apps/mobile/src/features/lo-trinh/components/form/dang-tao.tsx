import { ActivityIndicator, Modal, View } from 'react-native';
import { useColorScheme } from 'nativewind';
import { Text } from '@/components/ui/text';
import { palette } from '@/shared/theme/palette';
import type { TienDoTaiAnh } from '../../hooks/use-tao-lo-trinh';

// TODO(ROUTE): lớp chờ khi tạo lộ trình chưa có thiết kế, tự dựng.
/**
 * Lớp phủ trong lúc tạo lộ trình, chặn thao tác cho tới khi xong hoặc lỗi. Có ảnh phải tải thì đếm từng ảnh kèm thanh
 * tiến độ; bước cuối là ghi kế hoạch.
 */
export function DangTaoLoTrinh({ daTai, tong }: TienDoTaiAnh) {
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];
  const buoc = daTai < tong ? `Đang tải ảnh ${daTai + 1}/${tong}…` : 'Đang lưu kế hoạch…';
  // Ghi kế hoạch tính là một bước sau các ảnh nên thanh không đầy khi chưa xong.
  const phanTram = Math.round(((daTai + 0.5) / (tong + 1)) * 100);
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => undefined}>
      <View className="flex-1 items-center justify-center bg-black/40 px-8">
        <View
          accessibilityViewIsModal
          accessibilityLiveRegion="polite"
          className="w-full max-w-[320px] items-center gap-3 rounded-3xl bg-background p-6"
        >
          <ActivityIndicator size="large" color={colors.primary} />
          <Text accessibilityRole="header" className="text-lg font-bold">
            Đang tạo lộ trình
          </Text>
          <Text variant="muted" className="text-center text-sm">
            {buoc}
          </Text>
          {tong > 0 ? (
            <View
              accessibilityRole="progressbar"
              accessibilityValue={{ min: 0, max: 100, now: phanTram }}
              className="h-1.5 w-full overflow-hidden rounded-full bg-secondary"
            >
              <View className="h-full rounded-full bg-primary" style={{ width: `${phanTram}%` }} />
            </View>
          ) : null}
          <Text variant="muted" className="text-center text-xs">
            Vui lòng giữ nguyên màn hình trong giây lát.
          </Text>
        </View>
      </View>
    </Modal>
  );
}
