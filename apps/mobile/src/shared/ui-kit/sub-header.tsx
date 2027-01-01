import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { cn } from '@/lib/utils';
import { Icon } from '../icons';
import { useThemeColors } from '../theme/theme';

export interface SubHeaderConfig {
  title: string;
  onBack?(): void;
  action?: { label: string; onPress(): void; disabled?: boolean };
  style?: StyleProp<ViewStyle>;
  className?: string;
  titleSize?: number;
  backIconSize?: number;
}

/** Thanh phụ dưới AppHeader: nút back, tiêu đề, nút hành động dạng pill. */
export function SubHeader({
  title,
  onBack,
  action,
  style,
  className,
  titleSize,
  backIconSize,
}: SubHeaderConfig) {
  const { colors } = useThemeColors();
  const iconSize = backIconSize ?? 24;

  return (
    <View
      className={cn('flex-row items-center gap-[16px] px-[14px] pb-[16px] pt-[16px]', className)}
      style={style}
    >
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
        className="flex-1 text-[18px] font-bold text-foreground"
        style={titleSize ? { fontSize: titleSize } : undefined}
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
          className={cn(
            'rounded-full bg-primary px-[28px] py-[12px]',
            action.disabled && 'opacity-50',
          )}
        >
          <Text className="text-[16px] font-bold text-primary-foreground">{action.label}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}
