import { Platform, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Icon } from '@/shared/icons';
import { MAIN_TABS, useHuyHieuTab, useTabNavigation } from '@/shared/navigation';
import { useTheme } from '../theme/theme';

const THU_TU_TAB = ['home', 'route', 'compose', 'messages', 'profile'] as const;

/** Thanh tab dưới của các màn tab gốc; `activeId` là id trong `MAIN_TABS`. */
// TODO(UI): BottomTabBar trong ui-kit còn dùng hệ token cũ (chỉ sáng); khi ui-kit chuyển sang NativeWind thì gộp vào đó.
export function MainTabBar({ activeId }: { activeId: string }) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const onTabPress = useTabNavigation();
  const soChuaDoc = useHuyHieuTab('messages');
  return (
    <View
      accessibilityRole="tablist"
      className="flex-row items-center justify-around border-t border-border bg-card px-4 pt-2"
      // iOS: vùng vạch Home đã đủ làm khoảng đệm; Android giữ thêm 8 phía trên thanh điều hướng.
      style={{
        paddingBottom: Platform.OS === 'ios' ? Math.max(insets.bottom, 8) : 8 + insets.bottom,
      }}
    >
      {THU_TU_TAB.map((id) => {
        const tab = MAIN_TABS[id];
        if (!tab) return null;
        const dangChon = id === activeId;
        const mau = dangChon ? colors.primary : colors.muted;
        return (
          <Pressable
            key={id}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: dangChon }}
            onPress={() => onTabPress(tab)}
            className="flex-1 items-center justify-center gap-1"
          >
            {tab.isCenter ? (
              <View className="h-11 w-11 items-center justify-center rounded-2xl bg-primary-dark">
                <Icon name={tab.icon} size={22} color={colors.onPrimary} />
              </View>
            ) : (
              <>
                <View>
                  <Icon
                    name={dangChon && tab.activeIcon ? tab.activeIcon : tab.icon}
                    size={24}
                    color={mau}
                  />
                  {id === 'messages' && soChuaDoc > 0 ? (
                    <View
                      accessibilityLabel={`${soChuaDoc} tin chưa đọc`}
                      className="absolute -right-2.5 -top-1.5 h-4 min-w-[16px] items-center justify-center rounded-full bg-destructive px-1"
                    >
                      <Text
                        maxFontSizeMultiplier={1}
                        className="text-[10px] font-bold text-destructive-foreground"
                      >
                        {soChuaDoc > 99 ? '99+' : soChuaDoc}
                      </Text>
                    </View>
                  ) : null}
                </View>
                <Text
                  // Mỗi tab chỉ rộng 1/5 màn: chữ phóng theo cỡ chữ của máy sẽ rơi xuống hai dòng.
                  numberOfLines={1}
                  maxFontSizeMultiplier={1}
                  className={
                    dangChon
                      ? 'text-xs font-medium text-primary'
                      : 'text-xs font-medium text-muted-foreground'
                  }
                >
                  {tab.label}
                </Text>
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}
