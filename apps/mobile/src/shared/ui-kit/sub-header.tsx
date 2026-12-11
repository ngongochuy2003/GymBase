import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { Icon } from '../icons';
import { useThemeColors } from '../theme/theme';
import { theme } from '../theme/tokens';

export interface SubHeaderConfig {
  title: string;
  onBack?(): void;
  action?: { label: string; onPress(): void; disabled?: boolean };
  style?: StyleProp<ViewStyle>;
  titleSize?: number;
  backIconSize?: number;
}

/** Thanh phụ dưới AppHeader: nút back, tiêu đề, nút hành động dạng pill. */
export function SubHeader({
  title,
  onBack,
  action,
  style,
  titleSize,
  backIconSize,
}: SubHeaderConfig) {
  const { colors } = useThemeColors();
  const iconSize = backIconSize ?? theme.iconSize.lg - 2;
  const resolvedTitleSize = titleSize ?? theme.font.size.lg;

  return (
    <View style={[styles.subHeader, style]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quay lại"
        onPress={onBack}
        hitSlop={8}
      >
        <Icon name="back" size={iconSize} color={colors.text} />
      </Pressable>
      <Text
        accessibilityRole="header"
        style={[styles.title, { fontSize: resolvedTitleSize, color: colors.text }]}
      >
        {title}
      </Text>
      {action ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action.label}
          accessibilityState={{ disabled: action.disabled }}
          disabled={action.disabled}
          onPress={action.onPress}
          style={[styles.pill, { backgroundColor: colors.primary }, action.disabled && { opacity: 0.5 }]}
        >
          <Text style={[styles.pillText, { color: colors.onPrimary }]}>{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  subHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: theme.spacing.lg,
    paddingHorizontal: theme.spacing.lg - 2,
    paddingTop: theme.spacing.md + 4,
    paddingBottom: theme.spacing.sm - 3,
  },
  title: {
    flex: 1,
    fontSize: theme.font.size.xl,
    fontWeight: theme.font.weight.bold,
    color: theme.colors.text,
  },
  pill: {
    backgroundColor: theme.colors.primary,
    paddingHorizontal: 28,
    paddingVertical: 12,
    borderRadius: theme.radius.chip,
  },
  pillText: {
    color: theme.colors.onPrimary,
    fontWeight: theme.font.weight.bold,
    fontSize: theme.font.size.md,
  },
});
