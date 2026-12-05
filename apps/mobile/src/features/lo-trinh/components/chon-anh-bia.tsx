import { Image, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';

/**
 * Ô ảnh bìa lộ trình, rộng hết khối, tỉ lệ 19:8. Chưa có ảnh thì là nút nét đứt "Chọn từ thư viện"; có ảnh rồi thì hiện
 * ảnh kèm nút xóa. Không tự mở thư viện: màn gọi lo `onThuVien`.
 */
export function ChonAnhBia({
  anh,
  onThuVien,
  onXoa,
}: {
  anh?: string;
  onThuVien(): void;
  onXoa(): void;
}) {
  const { colors } = useTheme();
  return anh ? (
    <View className="aspect-[19/8] w-full overflow-hidden rounded-xl bg-secondary">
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
      className="aspect-[19/8] w-full items-center justify-center gap-2 rounded-xl border border-dashed border-input active:opacity-75"
    >
      <Icon name="image" size={28} color={colors.text} />
      <Text className="text-sm">Chọn từ thư viện</Text>
    </Pressable>
  );
}
