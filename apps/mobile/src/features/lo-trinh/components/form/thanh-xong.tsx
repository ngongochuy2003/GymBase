import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useColorScheme } from 'nativewind';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/shared/icons';
import { palette } from '@/shared/theme/palette';

// TODO(ROUTE): hộp xác nhận xóa bữa, xóa buổi chưa có thiết kế, tự dựng.
/**
 * Thanh cuối của PT-02a và PT-02b: nút xóa dạng biểu tượng cạnh nút "Xong". Bấm xóa thì hỏi lại, chỉ xóa khi người dùng
 * xác nhận.
 */
export function ThanhXong({
  nhanXoa,
  cauHoi,
  hauQua,
  onXoa,
  onXong,
}: {
  /** Nhãn truy cập của nút biểu tượng, ví dụ "Xóa bữa". */
  nhanXoa: string;
  cauHoi: string;
  /** Câu nói rõ cái gì sẽ mất. */
  hauQua: string;
  onXoa(): void;
  onXong(): void;
}) {
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];
  const [dangHoi, setDangHoi] = useState(false);
  return (
    <View
      className="flex-row items-stretch gap-3 border-t border-border bg-background px-4 pt-3"
      style={{ paddingBottom: 12 + insets.bottom }}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={nhanXoa}
        onPress={() => setDangHoi(true)}
        className="min-h-[56px] w-16 items-center justify-center rounded-full border border-input bg-card active:opacity-75"
      >
        <Icon name="trash" size={24} color={colors.error} />
      </Pressable>
      <Button
        shape="pill"
        accessibilityLabel="Xong"
        onPress={onXong}
        className="min-h-[56px] flex-1"
      >
        <Text>Xong</Text>
      </Button>

      {dangHoi ? (
        <Modal visible transparent animationType="fade" onRequestClose={() => setDangHoi(false)}>
          <View className="flex-1 items-center justify-center bg-black/40 px-5">
            <View
              accessibilityViewIsModal
              className="w-full max-w-[420px] gap-4 rounded-3xl bg-background p-5"
            >
              <View className="gap-2">
                <Text accessibilityRole="header" className="text-xl font-bold">
                  {cauHoi}
                </Text>
                <Text variant="muted" className="text-sm leading-5">
                  {hauQua}
                </Text>
              </View>
              <View className="flex-row gap-3">
                <Button
                  variant="outline"
                  shape="pill"
                  accessibilityLabel="Hủy"
                  onPress={() => setDangHoi(false)}
                  className="flex-1"
                >
                  <Text>Hủy</Text>
                </Button>
                <Button
                  variant="destructive"
                  shape="pill"
                  accessibilityLabel="Xác nhận xóa"
                  onPress={() => {
                    setDangHoi(false);
                    onXoa();
                  }}
                  className="flex-1"
                >
                  <Text>Xóa</Text>
                </Button>
              </View>
            </View>
          </View>
        </Modal>
      ) : null}
    </View>
  );
}
