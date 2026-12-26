import { Animated, StyleSheet, View } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { Text } from '@/components/ui/font-text';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { theme } from '../theme/tokens';
import { useThemeColors } from '../theme/theme';
import { SubHeader } from '../ui-kit';
import { MainHeader } from '../components/main-header';
import { MainTabBar } from '../components/main-tab-bar';
import { CollapsibleHeaderContext } from './collapsible-header-context';
import { getSection } from './section-registry';
import type { ScreenRendererProps } from './types';
import { useCollapsibleHeader } from './use-collapsible-header';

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
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['left', 'right']}>
      <View style={styles.container}>
        {hasHeader ? (
          <Animated.View
            testID="screen-header-container"
            onLayout={onHeaderLayout}
            pointerEvents={isHeaderVisible ? 'auto' : 'none'}
            style={[
              styles.top,
              { paddingTop: insets.top, backgroundColor: colors.background },
              isCollapsible && [
                styles.collapsibleTop,
                {
                  transform: [{ translateY: headerTranslateY }],
                  opacity: headerOpacity,
                },
              ],
            ]}
          >
            {config.header ? (
              <MainHeader
                badgeThongBao={config.header.rightActions?.some((action) => action.id === 'notifications' && action.badge)}
                onSearch={() => config.header?.onActionPress?.('search')}
                onNotifications={() => config.header?.onActionPress?.('notifications')}
              />
            ) : null}
            {config.subHeader ? <SubHeader {...config.subHeader} /> : null}
          </Animated.View>
        ) : null}
        {config.scrollable === false ? (
          <CollapsibleHeaderContext.Provider
            value={{
              headerHeight,
              onScroll: isCollapsible ? onScroll : undefined,
              isCollapsible,
            }}
          >
            <View style={styles.flexContainer}>
              {visibleSections.map((section) => {
                const Component = getSection(section.type);
                if (!Component) {
                  return (
                    <View key={section.id} accessibilityRole="alert" style={styles.unknown}>
                      <Text style={styles.unknownText}>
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
            contentContainerStyle={[styles.content, isCollapsible && { paddingTop: headerHeight }]}
            style={styles.scroll}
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
                    style={[styles.unknown, { borderColor: colors.muted }]}
                  >
                    <Text style={[styles.unknownText, { color: colors.muted }]}>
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
      <MainTabBar activeId={config.activeTabId ?? "home"} />
      {overlay}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.background },
  container: {
    flex: 1,
    position: 'relative',
    overflow: 'hidden',
  },
  top: {
    backgroundColor: theme.colors.background,
  },
  collapsibleTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 10,
  },
  scroll: { flex: 1 },
  flexContainer: { flex: 1 },
  content: {
    paddingHorizontal: 0,
    paddingBottom: theme.spacing.xl,
    gap: theme.spacing.md,
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  unknown: {
    padding: theme.spacing.lg,
    borderRadius: theme.radius.card,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: theme.colors.muted,
  },
  unknownText: { color: theme.colors.muted, fontSize: theme.font.size.sm },
});
