import { ApiError } from '@gymbase/web-shared/api';
import { useSession } from '@gymbase/web-shared/auth';
import { useState } from 'react';
import { LoginForm } from '../components/login-form';
import { MaHaiLopForm } from '../components/ma-hai-lop-form';
import type { LoginValues } from '../schemas/login-schema';

const CAN_MA_HAI_LOP = 'AUTH_TOTP_REQUIRED';

/**
 * Đăng nhập app quản trị. Thành công thì `GuestOnly` tự chuyển sang màn chính. Tài khoản bật hai lớp thì
 * API đòi thêm mã: giữ email và mật khẩu vừa nhập trong bộ nhớ rồi hỏi mã.
 */
export function LoginPage() {
  const { signIn } = useSession();
  const [choMa, setChoMa] = useState<LoginValues | null>(null);

  const dangNhap = async (values: LoginValues) => {
    try {
      await signIn(values);
    } catch (error) {
      if (!(error instanceof ApiError) || error.code !== CAN_MA_HAI_LOP) throw error;
      setChoMa(values);
    }
  };

  if (!choMa) return <LoginForm onSubmit={dangNhap} />;
  return (
    <MaHaiLopForm
      onSubmit={(ma_hai_lop) => signIn({ ...choMa, ma_hai_lop })}
      onBack={() => setChoMa(null)}
    />
  );
}
