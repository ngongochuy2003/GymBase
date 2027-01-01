import type { ReactNode } from 'react';
import { Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/font-text';
import { Icon } from '../icons';
import { useHuyHieuTab } from '../navigation/tab-badge';
import { useThemeColors } from '../theme/theme';

export interface TabItem {
  id: string;
  label: string;
  icon: string;
  /** Icon khi đang chọn (ví dụ bản đặc). */
  activeIcon?: string;
  /** Nút giữa nổi, bo góc xanh đậm. */
  isCenter?: boolean;
  badge?: boolean;
  /** Đường dẫn điều hướng; không có thì tab chưa có màn hình. */
  href?: string;
}

export interface BottomTabBarProps {
  tabs: TabItem[];
  activeId?: string;
  onChange?(tab: TabItem): void;
  renderIcon?(tab: TabItem, active: boolean, color: string): ReactNode;
}

/** Thanh tab dưới đồng bộ 100% giao diện (màu, kích thước, nút giữa, badge) với `MainTabBar`. */
export function BottomTabBar({ tabs, activeId, onChange, renderIcon }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useThemeColors();
  const soTinChuaDoc = useHuyHieuTab('messages');

  return (
    <View
      accessibilityRole="tablist"
      className="flex-row items-center justify-around border-t border-border bg-card px-4 pt-2"
      // iOS: vùng vạch Home đã đủ làm khoảng đệm; Android giữ thêm 8 phía trên thanh điều hướng.
      style={{
        paddingBottom: Platform.OS === 'ios' ? Math.max(insets.bottom, 8) : 8 + insets.bottom,
      }}
    >
      {tabs.map((tab) => {
        const active = tab.id === activeId;
        const color = tab.isCenter
          ? colors.onPrimary
          : active
            ? colors.primary
            : colors.muted;
        const iconName = active && tab.activeIcon ? tab.activeIcon : tab.icon;
        const showMessageCount = tab.id === 'messages' && soTinChuaDoc > 0;

        return (
          <Pressable
            key={tab.id}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected: active }}
            onPress={() => onChange?.(tab)}
            className="flex-1 items-center justify-center gap-1"
          >
            {tab.isCenter ? (
              <View className="h-11 w-11 items-center justify-center rounded-2xl bg-primary-dark">
                {renderIcon ? (
                  renderIcon(tab, active, color)
                ) : (
                  <Icon name={iconName} size={22} color={color} />
                )}
              </View>
            ) : (
              <>
                <View>
                  {renderIcon ? (
                    renderIcon(tab, active, color)
                  ) : (
                    <Icon name={iconName} size={24} color={color} />
                  )}
                  {showMessageCount ? (
                    <View
                      accessibilityLabel={`${soTinChuaDoc} tin chưa đọc`}
                      className="absolute -right-2.5 -top-1.5 h-4 min-w-[16px] items-center justify-center rounded-full bg-destructive px-1"
                    >
                      <Text
                        maxFontSizeMultiplier={1}
                        className="text-[10px] font-bold text-destructive-foreground"
                      >
                        {soTinChuaDoc > 99 ? '99+' : soTinChuaDoc}
                      </Text>
                    </View>
                  ) : tab.badge ? (
                    <View className="absolute -right-1 -top-0.5 h-2 w-2 rounded-full bg-destructive" />
                  ) : null}
                </View>
                <Text
                  // Mỗi tab chỉ rộng 1/5 màn: chữ phóng theo cỡ chữ của máy sẽ rơi xuống hai dòng.
                  numberOfLines={1}
                  maxFontSizeMultiplier={1}
                  className={
                    active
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
