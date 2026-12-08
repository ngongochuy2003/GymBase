import { useColorScheme } from 'nativewind';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Icon } from '@/shared/icons';
import { palette } from '@/shared/theme/palette';
import type { QuyenXemAnh } from '../types';
import { QUYEN_XEM } from '../utils/quyen-xem';
import { KhungThe } from './khung-the';

/** Khối "Ai xem được ảnh": chọn Chỉ mình tôi hoặc Cho PT xem; dùng chung cho ảnh cơ thể và ảnh cân nặng (N33). */
export function ChonQuyenXemAnh({
  gia,
  onDoi,
}: {
  gia: QuyenXemAnh;
  onDoi(gia: QuyenXemAnh): void;
}) {
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];
  const lua = QUYEN_XEM.find((q) => q.gia === gia);
  return (
    <KhungThe icon="lock" tieuDe="Ai xem được ảnh">
      <View accessibilityRole="radiogroup" className="flex-row gap-2">
        {QUYEN_XEM.map((q) => {
          const dangChon = gia === q.gia;
          return (
            <Pressable
              key={q.gia}
              accessibilityRole="radio"
              accessibilityState={{ checked: dangChon }}
              accessibilityLabel={q.nhan}
              onPress={() => onDoi(q.gia)}
              className={cn(
                'flex-1 flex-row items-center justify-center gap-1.5 rounded-full border px-2 py-3',
                dangChon ? 'border-transparent bg-primary' : 'border-border bg-card',
              )}
            >
              <Icon name={q.icon} size={18} color={dangChon ? colors.onPrimary : colors.muted} />
              <Text
                className={cn(
                  'text-sm font-medium',
                  dangChon ? 'text-primary-foreground' : 'text-muted-foreground',
                )}
                numberOfLines={1}
              >
                {q.nhan}
              </Text>
            </Pressable>
          );
        })}
      </View>
      {lua ? (
        <Text variant="muted" className="text-sm leading-5">
          {lua.moTa}
        </Text>
      ) : null}
    </KhungThe>
  );
}
