import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { toApiError } from '@/core/api/api-error';

/** Lý do tải hỏng kèm nút "Thử lại", đặt ngay chỗ nội dung chưa tải được. */
export function LoiThuLai({ loi, onThuLai }: { loi: unknown; onThuLai(): void }) {
  return (
    <View className="items-center justify-center gap-[12px] px-[16px] py-[20px]">
      <Text className="text-center text-[14px] text-muted-foreground">
        {toApiError(loi).message}
      </Text>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Thử lại"
        className="rounded-full bg-primary px-[16px] py-[8px]"
        onPress={onThuLai}
      >
        <Text className="text-[14px] font-bold text-primary-foreground">Thử lại</Text>
      </Pressable>
    </View>
  );
}
