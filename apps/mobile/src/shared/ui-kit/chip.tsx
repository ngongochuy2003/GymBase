import { Pressable } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { cn } from '@/lib/utils';
import { Icon } from '../icons';
import { useThemeColors } from '../theme/theme';

export interface ChipProps {
  label: string;
  icon?: string;
  selected?: boolean;
  /** Hiện dấu ✓ khi chọn (dùng cho chọn chủ đề). */
  showCheck?: boolean;
  /** `outlined`: nền card + viền (bộ lọc); `soft`: nền nhạt không viền (chủ đề). */
  tone?: 'outlined' | 'soft';
  onPress?(): void;
}

export function Chip({
  label,
  icon,
  selected = false,
  showCheck = false,
  tone = 'outlined',
  onPress,
}: ChipProps) {
  const { colors } = useThemeColors();
  const fg = selected ? colors.onPrimary : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected }}
      onPress={onPress}
      className={cn(
        'flex-row items-center gap-[7px] rounded-full border px-[9px] py-[5px]',
        selected
          ? 'border-primary bg-primary'
          : tone === 'soft'
            ? 'border-background bg-background'
            : 'border-border bg-card',
      )}
    >
      {icon ? <Icon name={icon} size={13} color={fg} /> : null}
      <Text
        className={cn(
          'text-[12px] font-medium',
          selected ? 'text-primary-foreground' : 'text-foreground',
        )}
      >
        {label}
      </Text>
      {selected && showCheck ? <Icon name="check" size={17} color={fg} /> : null}
    </Pressable>
  );
}
