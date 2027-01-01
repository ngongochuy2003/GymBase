import { useQueryClient } from '@tanstack/react-query';
import { Tabs } from 'expo-router/js-tabs';
import { lamMoiKhiMoTab } from '@/shared/navigation';
import { useTheme } from '@/shared/theme/theme';

/**
 * Bốn màn gốc của thanh tab. Mỗi màn chỉ có một bản, đổi tab giữ nguyên vị trí cuộn và tab con; Back ở tab khác về Trang chủ,
 * ở Trang chủ thì thoát app. Mỗi màn tự vẽ `MainTabBar` nên tắt thanh tab của thư viện.
 */
export default function TabsLayout() {
  const client = useQueryClient();
  const { colors } = useTheme();
  return (
    <Tabs
      backBehavior="firstRoute"
      tabBar={() => null}
      screenOptions={{ headerShown: false, sceneStyle: { backgroundColor: colors.background } }}
      screenListeners={({ route }) => ({ focus: () => lamMoiKhiMoTab(client, route.name) })}
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="route" />
      <Tabs.Screen name="tin-nhan" />
      <Tabs.Screen name="profile" />
    </Tabs>
  );
}
