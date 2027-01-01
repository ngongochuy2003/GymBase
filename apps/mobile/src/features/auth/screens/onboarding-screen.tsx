import { useCallback, useRef, useState } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { useSession } from '@/core/auth/session';
import { AppText, Button, Screen } from '@/shared/components/ui';
import { useTheme } from '@/shared/theme/theme';
import { AuthHeader } from '../components/auth-header';
import { SuccessBadge } from '../components/success-badge';

type Dich = '/profile-setup' | '/home';

/** Hiện sau lần đăng nhập đầu tiên, cho tới khi người dùng bấm một trong hai nút (cờ `is_dang_nhap_lan_dau`). */
export function OnboardingScreen() {
  const { completeOnboarding } = useSession();
  const { colors } = useTheme();
  // Đích đang chờ server; khóa cả hai nút để bấm liên tiếp không gửi trùng và không mở chồng màn.
  const [dangDi, setDangDi] = useState<Dich | null>(null);
  const khoa = useRef(false);
  // Quay lại từ bước thiết lập hồ sơ thì chọn lại được.
  useFocusEffect(
    useCallback(() => {
      khoa.current = false;
      setDangDi(null);
    }, []),
  );
  const go = async (href: Dich) => {
    if (khoa.current) return;
    khoa.current = true;
    setDangDi(href);
    await completeOnboarding();
    // Thiết lập hồ sơ là bước tiếp theo nên push để back quay lại được; vào Trang chủ thì thay hẳn onboarding.
    if (href === '/home') router.replace(href);
    else router.push(href);
  };
  return (
    <Screen bottomInset>
      <AuthHeader />
      <View className="items-center gap-4 pt-6">
        <SuccessBadge />
        <Text className="text-center text-[24px] font-bold leading-8 text-foreground">
          Đăng nhập thành công!
        </Text>
        <AppText muted className="text-center">
          Chào mừng bạn đến với GymBase. Hãy thiết lập hồ sơ và vai trò sử dụng để có trải nghiệm
          phù hợp nhất.
        </AppText>
      </View>
      <View className="flex-row items-center gap-3 rounded-2xl bg-secondary p-4">
        <Ionicons name="information-circle-outline" size={22} color={colors.muted} />
        <Text className="flex-1 text-sm leading-5 text-muted-foreground">
          Bạn có thể thiết lập sau trong tab Cá nhân.
        </Text>
      </View>
      <View className="gap-3 pt-2">
        <Button
          pill
          label="Thiết lập hồ sơ ngay"
          trailingIcon="chevron-forward"
          loading={dangDi === '/profile-setup'}
          disabled={dangDi !== null}
          onPress={() => void go('/profile-setup')}
        />
        <Button
          pill
          label="Bỏ qua, vào Trang chủ"
          secondary
          trailingIcon="chevron-forward"
          loading={dangDi === '/home'}
          disabled={dangDi !== null}
          onPress={() => void go('/home')}
        />
      </View>
    </Screen>
  );
}
