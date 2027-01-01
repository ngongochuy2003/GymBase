import { useState } from 'react';
import { Redirect, Stack } from 'expo-router';
import { useSession } from '@/core/auth/session';
import { NhacQuyenCuocGoi } from '@/features/cai-dat';
import { NhacGioSync, traCuuDieuHuongLoTrinh } from '@/features/lo-trinh';
import { CuocGoiSync } from '@/features/cuoc-goi';
import { ProfileDraftProvider } from '@/features/profile';
import { TinNhanRealtimeSync } from '@/features/tin-nhan';
import { LoadingState, Screen } from '@/shared/components/ui';
import { ThongBaoSync } from '@/shared/notifications';
import { ToastChung } from '@/shared/ui-kit';
import { useTheme } from '@/shared/theme/theme';

/**
 * Nhóm đã đăng nhập: các màn chưa vào app (onboarding, thiết lập hồ sơ) là màn riêng trong Stack, phủ kín màn hình và không có thanh tab.
 */
export default function ProtectedLayout() {
  const { status, user } = useSession();
  const { colors } = useTheme();
  const [daHoiQuyenThongBao, setDaHoiQuyenThongBao] = useState(false);

  if (status === 'loading') {
    return (
      <Screen>
        <LoadingState />
      </Screen>
    );
  }

  if (status !== 'authenticated') {
    return <Redirect href="/welcome" />;
  }

  // Bản nháp thiết lập hồ sơ sống cùng nhóm đã đăng nhập: đăng xuất thì layout gỡ ra và bản nháp mất theo.
  return (
    <ProfileDraftProvider>
      <ThongBaoSync
        traCuu={traCuuDieuHuongLoTrinh(user?.id)}
        onDaHoiQuyen={() => setDaHoiQuyenThongBao(true)}
      />
      <NhacQuyenCuocGoi sanSang={daHoiQuyenThongBao} />
      <NhacGioSync />
      <TinNhanRealtimeSync />
      <CuocGoiSync />
      <Stack
        screenOptions={{
          headerShown: false,
          animation: 'fade',
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="tao-lo-trinh" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="sua-lo-trinh" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="dat-bua-an" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="dat-buoi-tap" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="chi-tiet-lo-trinh" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="loi-moi-lo-trinh" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="lich-su-check-in" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="duyet-nhanh" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="lich-tap" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="chi-tiet-hoc-vien" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="danh-gia-check-in" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="chi-tiet-can-nang" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="anh-theo-moc" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="check-in-bua-an" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="chi-tiet-check-in" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="check-in-buoi-tap" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen
          name="chi-tiet-check-in-buoi-tap"
          options={{ animation: 'slide_from_right' }}
        />
        <Stack.Screen name="ghi-can-nang" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="ghi-anh-co-the" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="thong-bao" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="danh-sach-ket-noi" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="chat" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="thong-tin-chat" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="tep-chat" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen
          name="cuoc-goi"
          options={{ animation: 'slide_from_bottom', gestureEnabled: false }}
        />
        <Stack.Screen name="ho-so" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="chinh-sua-ho-so" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="tim-pt" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="tim-kiem" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="doi-mat-khau" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="xoa-tai-khoan" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="da-luu" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="da-chan" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="cai-dat-thong-bao" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="quyen-cuoc-goi" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="compose" />
        <Stack.Screen name="post-detail" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="profile-setup/index" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="profile-setup/ca-nhan" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="profile-setup/chi-tiet" options={{ animation: 'slide_from_right' }} />
        <Stack.Screen name="profile-setup/hoan-tat" options={{ animation: 'fade' }} />
      </Stack>
      <ToastChung />
    </ProfileDraftProvider>
  );
}
