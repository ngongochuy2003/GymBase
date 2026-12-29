import { useState } from 'react';
import { Alert } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { Text } from '@/components/ui/font-text';
import { toApiError } from '@/core/api/api-error';
import { authApi } from '@/core/api/auth-api';
import { useSession } from '@/core/auth/session';
import { Button, ErrorState, LoadingState, TextField } from '@/shared/components/ui';
import { ManCon } from '../components/man-con';

// Trùng XoaTaiKhoanService.ChuoiXacNhan của backend.
const CHUOI_XAC_NHAN = 'XOA';

export function XoaTaiKhoanScreen() {
  const { xoaTaiKhoan } = useSession();
  const cach = useQuery({
    queryKey: ['cach-xac-nhan-xoa'],
    queryFn: () => authApi.cachXacNhanXoa(),
    gcTime: 0,
  });
  const [nhap, setNhap] = useState('');
  const [loi, setLoi] = useState<string>();
  const [dangXoa, setDangXoa] = useState(false);
  const canMatKhau = cach.data?.can_mat_khau ?? true;

  const xoa = async () => {
    setDangXoa(true);
    try {
      await xoaTaiKhoan(canMatKhau ? { mat_khau: nhap } : { xac_nhan: nhap.trim() });
      Alert.alert('Đã xóa tài khoản', 'Tài khoản và dữ liệu của bạn đã được xóa.');
    } catch (error) {
      const { fieldErrors, message } = toApiError(error);
      const loiO = fieldErrors.mat_khau?.[0] ?? fieldErrors.xac_nhan?.[0];
      if (loiO) setLoi(loiO);
      else Alert.alert('Không xóa được tài khoản', message);
      setDangXoa(false);
    }
  };

  const hoi = () => {
    if (canMatKhau && !nhap) {
      setLoi('Nhập mật khẩu hiện tại.');
      return;
    }
    if (!canMatKhau && nhap.trim().toUpperCase() !== CHUOI_XAC_NHAN) {
      setLoi(`Hãy gõ ${CHUOI_XAC_NHAN} để xác nhận.`);
      return;
    }
    setLoi(undefined);
    Alert.alert('Xóa vĩnh viễn tài khoản?', 'Không thể khôi phục sau khi xóa.', [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Xóa tài khoản', style: 'destructive', onPress: () => void xoa() },
    ]);
  };

  return (
    <ManCon tieuDe="Xóa tài khoản">
      <Text className="text-base text-foreground">
        Hồ sơ, bài viết, ảnh, video, chỉ số cơ thể, check-in, bạn bè, gói dịch vụ và mọi phiên đăng
        nhập sẽ bị xóa vĩnh viễn. Lộ trình bạn đang quản lý sẽ đóng lại.
      </Text>
      <Text className="text-sm text-muted-foreground">
        Tin nhắn bạn đã gửi vẫn hiển thị với người nhận dưới tên “Người dùng đã xóa”.
      </Text>
      {cach.isPending && <LoadingState />}
      {cach.isError && (
        <ErrorState message={toApiError(cach.error).message} onRetry={() => void cach.refetch()} />
      )}
      {cach.data && (
        <>
          {canMatKhau ? (
            <TextField
              label="Mật khẩu hiện tại"
              value={nhap}
              onChangeText={setNhap}
              error={loi}
              passwordToggle
            />
          ) : (
            <TextField
              label={`Gõ ${CHUOI_XAC_NHAN} để xác nhận`}
              value={nhap}
              onChangeText={setNhap}
              error={loi}
              autoCapitalize="characters"
              autoCorrect={false}
            />
          )}
          <Button label="Xóa tài khoản vĩnh viễn" onPress={hoi} loading={dangXoa} disabled={dangXoa} />
        </>
      )}
    </ManCon>
  );
}
