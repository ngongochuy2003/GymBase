import { cssInterop } from 'nativewind';
import { Animated, View } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { Text } from '@/components/ui/font-text';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { SubHeader } from '../ui-kit';
import { useThemeColors } from '../theme/theme';
import { MainHeader } from '../components/main-header';
import { MainTabBar } from '../components/main-tab-bar';
import { CollapsibleHeaderContext } from './collapsible-header-context';
import { getSection } from './section-registry';
import type { ScreenRendererProps } from './types';
import { useCollapsibleHeader } from './use-collapsible-header';

cssInterop(SafeAreaView, { className: 'style' });

/** Dựng một màn hình từ `ScreenConfig`: header, thanh phụ, các section theo registry, tab bar. */
export function ScreenRenderer({ config, onTabPress, overlay }: ScreenRendererProps) {
  const insets = useSafeAreaInsets();
  const { colors } = useThemeColors();
  const visibleSections = config.sections.filter((section) => section.visible !== false);
  const hasHeader = Boolean(config.header || config.subHeader);
  const isCollapsible = config.collapsibleHeader !== false && hasHeader;

  const initialTopHeight = (config.subHeader ? 104 : 56) + insets.top;

  const {
    headerTranslateY,
    headerOpacity,
    isHeaderVisible,
    headerHeight,
    onScroll,
    onHeaderLayout,
  } = useCollapsibleHeader({
    enabled: isCollapsible,
    initialHeaderHeight: initialTopHeight,
  });

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['left', 'right']}>
      <View className="relative flex-1 overflow-hidden">
        {hasHeader ? (
          <Animated.View
            testID="screen-header-container"
            onLayout={onHeaderLayout}
            pointerEvents={isHeaderVisible ? 'auto' : 'none'}
            // `Animated.View` của React Native không nhận `className`, nên khung trượt đặt bằng `style`.
            style={[
              { paddingTop: insets.top, backgroundColor: colors.background },
              isCollapsible && {
                position: 'absolute',
                top: 0,
                left: 0,
                right: 0,
                zIndex: 10,
                transform: [{ translateY: headerTranslateY }],
                opacity: headerOpacity,
              },
            ]}
          >
            {config.header ? (
              <MainHeader
                badgeThongBao={config.header.rightActions?.some(
                  (action) => action.id === 'notifications' && action.badge,
                )}
                onSearch={() => config.header?.onActionPress?.('search')}
                onNotifications={() => config.header?.onActionPress?.('notifications')}
              />
            ) : null}
            {config.subHeader ? <SubHeader {...config.subHeader} /> : null}
          </Animated.View>
        ) : null}
        {isCollapsible ? (
          // Header trượt đi thì vùng thanh trạng thái vẫn có nền, nội dung không chạy dưới đồng hồ và pin.
          <View
            testID="nen-thanh-trang-thai"
            pointerEvents="none"
            className="absolute left-0 right-0 top-0 z-20 bg-background"
            style={{ height: insets.top }}
          />
        ) : null}
        {config.scrollable === false ? (
          <CollapsibleHeaderContext.Provider
            value={{
              headerHeight,
              onScroll: isCollapsible ? onScroll : undefined,
              isCollapsible,
            }}
          >
            <View className="flex-1">
              {visibleSections.map((section) => {
                const Component = getSection(section.type);
                if (!Component) {
                  return (
                    <View
                      key={section.id}
                      accessibilityRole="alert"
                      className="rounded-[20px] border border-dashed border-muted-foreground p-[16px]"
                    >
                      <Text className="text-[14px] text-muted-foreground">
                        {`Section chưa đăng ký: "${section.type}" (${section.id})`}
                      </Text>
                    </View>
                  );
                }
                return <Component key={section.id} {...(section.props ?? {})} />;
              })}
            </View>
          </CollapsibleHeaderContext.Provider>
        ) : (
          <ScrollView
            testID="screen-scroll-view"
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="w-full max-w-[680px] gap-[12px] self-center pb-[20px]"
            contentContainerStyle={isCollapsible ? { paddingTop: headerHeight } : undefined}
            className="flex-1"
            onScroll={isCollapsible ? onScroll : undefined}
            scrollEventThrottle={16}
          >
            {visibleSections.map((section) => {
              const Component = getSection(section.type);
              if (!Component) {
                return (
                  <View
                    key={section.id}
                    accessibilityRole="alert"
                    className="rounded-[20px] border border-dashed border-muted-foreground p-[16px]"
                  >
                    <Text className="text-[14px] text-muted-foreground">
                      {`Section chưa đăng ký: "${section.type}" (${section.id})`}
                    </Text>
                  </View>
                );
              }
              return <Component key={section.id} {...(section.props ?? {})} />;
            })}
          </ScrollView>
        )}
      </View>
      <MainTabBar activeId={config.activeTabId ?? 'home'} />
      {overlay}
    </SafeAreaView>
  );
}
