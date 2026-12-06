import { Image, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';

/** Khung ảnh bìa, rộng hết khối: cao bằng 70% của khung 19:8. */
const KHUNG = 'aspect-[95/28] w-full rounded-xl';

/**
 * Mục "Ảnh bìa" của PT-02 và PT-06: nhãn, khung ảnh và lỗi chọn ảnh. Chưa có ảnh thì khung là nút nét đứt "Chọn từ thư
 * viện"; có ảnh rồi thì hiện ảnh kèm nút xóa. Không tự mở thư viện: màn gọi lo `onThuVien`.
 */
export function ChonAnhBia({
  anh,
  loi,
  onThuVien,
  onXoa,
}: {
  anh?: string;
  loi?: string;
  onThuVien(): void;
  onXoa(): void;
}) {
  const { colors } = useTheme();
  return (
    <View className="gap-2">
      <Text className="text-base text-foreground">Ảnh bìa</Text>
      {anh ? (
        <View className={cn(KHUNG, 'overflow-hidden bg-secondary')}>
          <Image
            source={{ uri: anh }}
            accessibilityLabel="Ảnh bìa lộ trình"
            resizeMode="cover"
            className="size-full"
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Xóa ảnh"
            hitSlop={8}
            onPress={onXoa}
            className="absolute right-2 top-2 size-7 items-center justify-center rounded-full bg-background/90"
          >
            <Icon name="close" size={16} color={colors.text} />
          </Pressable>
        </View>
      ) : (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Chọn từ thư viện"
          onPress={onThuVien}
          className={cn(
            KHUNG,
            'items-center justify-center gap-2 border border-dashed border-input active:opacity-75',
          )}
        >
          <Icon name="image" size={28} color={colors.text} />
          <Text className="text-sm">Chọn từ thư viện</Text>
        </Pressable>
      )}
      {loi ? (
        <Text accessibilityRole="alert" className="text-sm text-destructive">
          {loi}
        </Text>
      ) : null}
    </View>
  );
}
