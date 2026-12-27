import { useState } from 'react';
import { Alert } from 'react-native';
import { Text } from '@/components/ui/font-text';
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
    // TODO(CAIDAT): gọi POST /auth/change-password (mat_khau_cu, mat_khau_moi), hiện lỗi server ở đúng ô và xử lý
    //   tài khoản chỉ đăng nhập bằng Google (chưa có mật khẩu).
    Alert.alert('Chưa hoạt động', 'Đổi mật khẩu sẽ được nối với máy chủ sau.');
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
        Đổi xong, các thiết bị khác sẽ bị đăng xuất.
      </Text>
      <Button label="Cập nhật mật khẩu" onPress={luu} />
    </ManCon>
  );
}
