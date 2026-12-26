import { Image, Pressable, View } from 'react-native';
import { Icon } from '@/shared/icons';
import { useTheme } from '../theme/theme';

const LOGO_SANG = require('../../../assets/images/logo.png') as number;
const LOGO_TOI = require('../../../assets/images/logo-dark.png') as number;

export interface MainHeaderProps {
  badgeThongBao?: boolean;
  onSearch?(): void;
  onNotifications?(): void;
}

/** Thanh đầu của màn tab gốc: logo, tìm kiếm và chuông thông báo. */
// TODO(UI): AppHeader trong ui-kit còn dùng hệ token cũ (chỉ sáng); khi ui-kit chuyển sang NativeWind thì gộp vào đó.
export function MainHeader({
  badgeThongBao = false,
  onSearch,
  onNotifications,
}: MainHeaderProps) {
  const { colors, isDark } = useTheme();
  return (
    <View className="flex-row items-center justify-between px-4 py-2">
      <Image
        source={isDark ? LOGO_TOI : LOGO_SANG}
        accessibilityLabel="GymBase"
        resizeMode="contain"
        // Ảnh require() có kích thước gốc ghi đè class trên web, nên đặt cỡ bằng style.
        style={{ height: 32, width: 131 }}
      />
      <View className="flex-row items-center gap-5">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Tìm kiếm"
          hitSlop={8}
          onPress={onSearch}
        >
          <Icon name="search" size={24} color={colors.text} />
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Thông báo"
          hitSlop={8}
          onPress={onNotifications}
        >
          <Icon name="bell" size={24} color={colors.text} />
          {badgeThongBao ? (
            <View className="absolute right-0.5 top-0 h-2 w-2 rounded-full border border-background bg-destructive" />
          ) : null}
        </Pressable>
      </View>
    </View>
  );
}
