import { Children, type PropsWithChildren } from 'react';
import { Pressable, Switch, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';

/** Một nhóm mục: tiêu đề nhỏ và một thẻ chứa các dòng, ngăn nhau bằng đường kẻ mảnh. */
export function NhomMuc({ tieuDe, children }: PropsWithChildren<{ tieuDe?: string }>) {
  return (
    <View className="gap-2">
      {tieuDe ? (
        <Text
          accessibilityRole="header"
          className="px-1 text-sm font-semibold text-muted-foreground"
        >
          {tieuDe}
        </Text>
      ) : null}
      <View className="overflow-hidden rounded-2xl border border-border bg-card">
        {Children.toArray(children).map((dong, i) => (
          <View key={i} className={i > 0 ? 'border-t border-border' : undefined}>
            {dong}
          </View>
        ))}
      </View>
    </View>
  );
}

const DONG = 'min-h-[52px] flex-row items-center gap-3 px-4 py-2';

export function DongMuc({ icon, nhan, onPress }: { icon: string; nhan: string; onPress(): void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nhan}
      onPress={onPress}
      className={DONG}
    >
      <Icon name={icon} size={22} color={colors.primary} />
      <Text className="flex-1 text-base text-foreground">{nhan}</Text>
      <Icon name="chevron-right" size={18} color={colors.muted} />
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
