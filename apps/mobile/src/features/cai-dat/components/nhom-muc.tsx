import { Children, useState, type PropsWithChildren } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';

/**
 * Một nhóm mục: tiêu đề nhỏ và một thẻ chứa các dòng, ngăn nhau bằng đường kẻ mảnh. `thuGonDuoc` thì bấm tiêu đề để ẩn
 * hoặc hiện thẻ; mặc định đang mở.
 */
export function NhomMuc({
  tieuDe,
  thuGonDuoc = false,
  children,
}: PropsWithChildren<{ tieuDe?: string; thuGonDuoc?: boolean }>) {
  const { colors } = useTheme();
  const [mo, setMo] = useState(true);
  const chu = <Text className="flex-1 text-sm font-semibold text-muted-foreground">{tieuDe}</Text>;
  return (
    <View className="gap-2">
      {!tieuDe ? null : thuGonDuoc ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={tieuDe}
          accessibilityState={{ expanded: mo }}
          hitSlop={8}
          onPress={() => setMo((dangMo) => !dangMo)}
          className="flex-row items-center gap-2 px-1 py-1"
        >
          {chu}
          <Icon name={mo ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
        </Pressable>
      ) : (
        <View accessibilityRole="header" className="flex-row px-1">
          {chu}
        </View>
      )}
      {mo ? (
        <View className="overflow-hidden rounded-2xl border border-border bg-card">
          {Children.toArray(children).map((dong, i) => (
            <View key={i} className={i > 0 ? 'border-t border-border' : undefined}>
              {dong}
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const DONG = 'min-h-[52px] flex-row items-center gap-3 px-4 py-2';

export function DongMuc({
  icon,
  nhan,
  linkNgoai = false,
  onPress,
}: {
  icon: string;
  nhan: string;
  /** Mở ra ngoài app: hiện mũi tên chéo lên thay cho mũi tên sang phải. */
  linkNgoai?: boolean;
  onPress(): void;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole={linkNgoai ? 'link' : 'button'}
      accessibilityLabel={nhan}
      onPress={onPress}
      className={DONG}
    >
      <Icon name={icon} size={22} color={colors.primary} />
      <Text className="flex-1 text-base text-foreground">{nhan}</Text>
      <Icon name={linkNgoai ? 'external' : 'chevron-right'} size={18} color={colors.muted} />
    </Pressable>
  );
}

export function DongCongTac({
  icon,
  nhan,
  bat,
  onDoi,
}: {
  icon?: string;
  nhan: string;
  bat: boolean;
  onDoi(bat: boolean): void;
}) {
  const { colors } = useTheme();
  return (
    <View className={DONG}>
      {icon ? <Icon name={icon} size={22} color={colors.primary} /> : null}
      <Text className="flex-1 text-base text-foreground">{nhan}</Text>
      <Switch
        accessibilityLabel={nhan}
        value={bat}
        onValueChange={onDoi}
        trackColor={{ false: colors.border, true: colors.primary }}
        thumbColor={colors.surface}
      />
    </View>
  );
}
