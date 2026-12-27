import { useState } from 'react';
import { Alert } from 'react-native';
import { useRouter } from 'expo-router';
import { Text } from '@/components/ui/font-text';
import { toApiError } from '@/core/api/api-error';
import { authApi } from '@/core/api/auth-api';
import { Button, TextField } from '@/shared/components/ui';
import { ManCon } from '../components/man-con';

// Trùng PasswordRules của backend.
const TOI_THIEU = 8;
const TOI_DA = 128;

type Loi = { cu?: string; moi?: string; nhapLai?: string };

export function DoiMatKhauScreen() {
  const [cu, setCu] = useState('');
  const [moi, setMoi] = useState('');
  const [nhapLai, setNhapLai] = useState('');
  const [loi, setLoi] = useState<Loi>({});
  const [dangGui, setDangGui] = useState(false);
  const router = useRouter();

  const gui = async () => {
    setDangGui(true);
    try {
      await authApi.doiMatKhau({ mat_khau_cu: cu, mat_khau_moi: moi });
      Alert.alert('Đã đổi mật khẩu', 'Các thiết bị khác đã được đăng xuất.');
      if (router.canGoBack()) router.back();
      else router.replace('/profile');
    } catch (error) {
      const { fieldErrors, message } = toApiError(error);
      const cuSai = fieldErrors.mat_khau_cu?.[0];
      const moiSai = fieldErrors.mat_khau_moi?.[0];
      if (cuSai || moiSai) setLoi({ cu: cuSai, moi: moiSai });
      else Alert.alert('Không đổi được mật khẩu', message);
    } finally {
      setDangGui(false);
    }
  };

  const luu = () => {
    const moiLoi: Loi = {
      cu: cu ? undefined : 'Nhập mật khẩu hiện tại.',
      moi:
        moi.length >= TOI_THIEU && moi.length <= TOI_DA
          ? undefined
          : `Mật khẩu mới dài từ ${TOI_THIEU} đến ${TOI_DA} ký tự.`,
      nhapLai: nhapLai === moi ? undefined : 'Mật khẩu nhập lại không khớp.',
    };
    setLoi(moiLoi);
    if (moiLoi.cu || moiLoi.moi || moiLoi.nhapLai) return;
    void gui();
  };

  return (
    <ManCon tieuDe="Đổi mật khẩu">
      <TextField
        label="Mật khẩu hiện tại"
        value={cu}
        onChangeText={setCu}
        error={loi.cu}
        passwordToggle
      />
      <TextField
        label="Mật khẩu mới"
        value={moi}
        onChangeText={setMoi}
        error={loi.moi}
        passwordToggle
      />
      <TextField
        label="Nhập lại mật khẩu mới"
        value={nhapLai}
        onChangeText={setNhapLai}
        error={loi.nhapLai}
        passwordToggle
      />
      <Text className="text-sm text-muted-foreground">
        Đổi xong, các thiết bị khác sẽ bị đăng xuất. Tài khoản chỉ đăng nhập bằng Google chưa có mật
        khẩu nên không đổi ở đây được.
      </Text>
      <Button label="Cập nhật mật khẩu" onPress={luu} loading={dangGui} disabled={dangGui} />
    </ManCon>
  );
}
