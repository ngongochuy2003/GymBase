import { Pressable, StyleSheet } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { Icon } from '../icons';
import { useThemeColors } from '../theme/theme';
import { theme } from '../theme/tokens';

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
      style={[
        styles.chip,
        selected
          ? { backgroundColor: colors.primary, borderColor: colors.primary }
          : tone === 'soft'
            ? { backgroundColor: colors.background, borderColor: colors.background }
            : { backgroundColor: colors.surface, borderColor: colors.border },
      ]}
    >
      {icon ? <Icon name={icon} size={theme.iconSize.xs - 1} color={fg} /> : null}
      <Text style={[styles.label, { color: fg }]}>{label}</Text>
      {selected && showCheck ? <Icon name="check" size={theme.iconSize.sm - 1} color={fg} /> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.sm - 1,
    paddingHorizontal: theme.spacing.md - 3,
    paddingVertical: 8 - 3,
    borderRadius: theme.radius.chip,
    borderWidth: 1,
  },
  label: { fontSize: theme.font.size.xs, fontWeight: theme.font.weight.medium },
});
