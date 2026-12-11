import { View } from 'react-native';
import { TextInput } from '@/components/ui/font-text';
import { useColorScheme } from 'nativewind';
import { Text } from '@/components/ui/text';
import { palette } from '@/shared/theme/palette';
import { KhoiForm } from './thanh-phan-form';

const SO_KY_TU_GHI_CHU = 300;

/**
 * Khối "Ghi chú cho học viên" của PT-02 và PT-06. `choMinh`: người soạn không phải PT đã xác minh, lộ trình là của chính
 * họ nên khối chỉ gọi là "Ghi chú".
 */
export function KhoiGhiChu({
  giaTri,
  onDoi,
  choMinh = false,
}: {
  giaTri: string;
  onDoi(giaTri: string): void;
  choMinh?: boolean;
}) {
  const ten = choMinh ? 'Ghi chú' : 'Ghi chú cho học viên';
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];
  return (
    <KhoiForm icon="note" tieuDe={ten} moTa="Lưu ý hoặc yêu cầu riêng, không bắt buộc.">
      <View className="rounded-xl border border-border bg-background px-3 pb-2 pt-2">
        <TextInput
          accessibilityLabel={ten}
          value={giaTri}
          onChangeText={onDoi}
          maxLength={SO_KY_TU_GHI_CHU}
          multiline
          textAlignVertical="top"
          placeholder="Nhập ghi chú"
          placeholderTextColor={colors.muted}
          className="min-h-[96px] text-base text-foreground"
        />
        <Text className="self-end text-xs text-muted-foreground">
          {giaTri.length}/{SO_KY_TU_GHI_CHU}
        </Text>
      </View>
    </KhoiForm>
  );
}
