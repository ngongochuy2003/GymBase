import { Redirect, router } from 'expo-router';
import { View } from 'react-native';
import { Button, FixedScreen } from '@/shared/components/ui';
import { Appear, Rise } from '@/shared/motion';
import { useOptionalSession } from '@/core/auth/session';
import { AuthHeader } from '../components/auth-header';
import { KhoiDangNhapGoogle } from '../components/google-sign-in-button';
import { LegalNotice } from '../components/legal-notice';
import { WelcomeHero } from '../components/welcome-hero';

/** Logo hiện dần, hero hiện dần (trong `WelcomeHero`), rồi ba nhóm nút trồi lên lần lượt cách nhau 60ms. */
export function WelcomeScreen() {
  // Đang dùng app thì bị khóa: phiên bị đẩy về đây, chuyển tiếp sang màn báo khóa.
  if (useOptionalSession()?.maKhangCao) return <Redirect href="/tai-khoan-bi-khoa" />;
  return (
    <FixedScreen>
      <Appear>
        <AuthHeader />
      </Appear>
      <WelcomeHero />
      <Rise delay={120}>
        <View className="gap-3">
          <Button pill label="Đăng ký tài khoản" onPress={() => router.push('/register')} />
          <Button pill label="Đăng nhập" secondary onPress={() => router.push('/login')} />
        </View>
      </Rise>
      <Rise delay={180} style={{ gap: 20 }}>
        <KhoiDangNhapGoogle />
      </Rise>
      <Rise delay={240}>
        <LegalNotice />
      </Rise>
    </FixedScreen>
  );
}
