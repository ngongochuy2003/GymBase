import { useState } from 'react';
import { Image, Platform, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { router } from 'expo-router';
import { ApiError, maKhangCaoCua } from '@/core/api/api-error';
import { GoogleSignInUnavailableError, googleSignIn } from '@/core/auth/google-sign-in';
import { useSession } from '@/core/auth/session';
import { Button } from '@/shared/components/ui';
import { OrDivider } from './or-divider';

/** Logo "G" nhiều màu chính thức của Google (nền trong suốt), cố định ở cả chế độ sáng và tối. Nguồn: assets/images/NGUON-ANH.md. */
const GOOGLE_LOGO = require('../../../../assets/images/google-g.png');

const UNAVAILABLE_MESSAGES = {
  NOT_CONFIGURED: 'Đăng nhập Google chưa được cấu hình trên bản này.',
  NATIVE_MODULE_MISSING: 'Đăng nhập Google cần bản dev build, không chạy trong Expo Go.',
  PLAY_SERVICES_UNAVAILABLE: 'Thiết bị này chưa có Google Play Services.',
  NO_ID_TOKEN: 'Không lấy được thông tin từ Google. Vui lòng thử lại.',
} as const;

// TODO(LINK-GOOGLE): email đã đăng ký bằng mật khẩu thì hiện chỉ bảo đăng nhập bằng mật khẩu; làm thêm "Liên kết Google"
//   trong tab Cá nhân để người dùng tự liên kết Google vào tài khoản có sẵn.
function errorMessage(error: unknown) {
  if (error instanceof GoogleSignInUnavailableError) return UNAVAILABLE_MESSAGES[error.reason];
  if (error instanceof ApiError) {
    if (error.code === 'AUTH_EMAIL_USED_PASSWORD') {
      return 'Email này đã đăng ký bằng mật khẩu. Hãy đăng nhập bằng email và mật khẩu.';
    }
    return error.message;
  }
  return 'Không đăng nhập được bằng Google. Vui lòng thử lại.';
}

/** Dải "hoặc" và nút Google của màn chào mừng, màn đăng nhập; iOS không có. */
export function KhoiDangNhapGoogle() {
  // TODO(IOS): đăng nhập Google chưa cấu hình cho iOS. Khi bật lại phải thêm cả Sign in with Apple (App Store 4.8).
  if (Platform.OS === 'ios') return null;
  return (
    <>
      <OrDivider />
      <GoogleSignInButton />
    </>
  );
}

/**
 * Nút "Đăng nhập với Google" dùng ở màn chào mừng và màn đăng nhập. Hủy hộp chọn tài khoản thì không báo lỗi; lỗi mạng
 * thì bấm lại nút để thử lại. Đăng nhập xong màn này bị thay thế nên không cần tự tắt trạng thái chờ.
 */
function GoogleSignInButton() {
  const { signInWithGoogle } = useSession();
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const press = async () => {
    setMessage(null);
    setBusy(true);
    try {
      const idToken = await googleSignIn.getIdToken();
      if (!idToken) {
        setBusy(false);
        return;
      }
      const result = await signInWithGoogle(idToken);
      router.replace(result.user.is_dang_nhap_lan_dau ? '/onboarding' : '/home');
    } catch (error) {
      if (maKhangCaoCua(error)) router.push('/tai-khoan-bi-khoa');
      else setMessage(errorMessage(error));
      setBusy(false);
    }
  };

  return (
    <View className="gap-3">
      <Button
        pill
        label="Đăng nhập với Google"
        secondary
        loading={busy}
        leading={
          <Image
            source={GOOGLE_LOGO}
            accessibilityIgnoresInvertColors
            style={{ width: 20, height: 20 }}
          />
        }
        onPress={() => void press()}
      />
      {message ? (
        <Text accessibilityRole="alert" className="text-destructive">
          {message}
        </Text>
      ) : null}
    </View>
  );
}
