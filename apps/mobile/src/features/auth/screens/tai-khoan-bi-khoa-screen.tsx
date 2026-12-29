import { useState } from 'react';
import { Linking, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from '@tanstack/react-query';
import { Text } from '@/components/ui/font-text';
import { toApiError } from '@/core/api/api-error';
import { authApi, type TinhTrangKhoa } from '@/core/api/auth-api';
import { useSession } from '@/core/auth/session';
import { env } from '@/core/config/env';
import { Button, ErrorState, LoadingState, Screen, TextField } from '@/shared/components/ui';
import { AuthHeader } from '../components/auth-header';

const ngay = (value: string) => new Date(value).toLocaleDateString('vi-VN');

/** Thông báo tài khoản bị khóa, câu trả lời của quản trị viên và ô gửi yêu cầu hỗ trợ. */
export function TaiKhoanBiKhoaScreen() {
  const { maKhangCao, dongKhangCao } = useSession();
  const tinhTrang = useQuery({
    queryKey: ['tinh-trang-khoa', maKhangCao],
    queryFn: () => authApi.tinhTrangKhoa(maKhangCao!),
    enabled: !!maKhangCao,
    gcTime: 0,
  });

  const veDangNhap = () => {
    dongKhangCao();
    router.replace('/login');
  };

  return (
    <Screen bottomInset>
      <AuthHeader onBack={veDangNhap} />
      {!maKhangCao ? (
        <Text className="text-center text-base text-foreground">
          Hãy đăng nhập để xem tình trạng tài khoản.
        </Text>
      ) : tinhTrang.data ? (
        <NoiDung
          ma={maKhangCao}
          tinhTrang={tinhTrang.data}
          onDaGui={() => void tinhTrang.refetch()}
        />
      ) : tinhTrang.isError ? (
        <ErrorState
          message={toApiError(tinhTrang.error).message}
          onRetry={() => void tinhTrang.refetch()}
        />
      ) : (
        <LoadingState />
      )}
      <Button
        secondary
        label="Gửi email hỗ trợ"
        onPress={() => void Linking.openURL(`mailto:${env.supportEmail}`).catch(() => undefined)}
      />
      <Button secondary label="Về màn đăng nhập" onPress={veDangNhap} />
    </Screen>
  );
}

function NoiDung({
  ma,
  tinhTrang,
  onDaGui,
}: {
  ma: string;
  tinhTrang: TinhTrangKhoa;
  onDaGui(): void;
}) {
  const [noiDung, setNoiDung] = useState('');
  const [loi, setLoi] = useState<string>();
  const [dangGui, setDangGui] = useState(false);
  const { bi_khoa, ly_do_khoa, ngay_khoa, khang_cao } = tinhTrang;

  if (!bi_khoa) {
    return (
      <Text className="text-center text-base text-foreground">
        Tài khoản đã được mở khóa. Bạn có thể đăng nhập lại.
      </Text>
    );
  }

  const gui = async () => {
    if (!noiDung.trim()) {
      setLoi('Nhập nội dung yêu cầu.');
      return;
    }
    setLoi(undefined);
    setDangGui(true);
    try {
      await authApi.guiKhangCao(ma, noiDung.trim());
      setNoiDung('');
      onDaGui();
    } catch (error) {
      setLoi(toApiError(error).message);
    } finally {
      setDangGui(false);
    }
  };

  return (
    <View className="gap-4">
      <Text className="text-center text-xl font-bold text-foreground">Tài khoản đã bị khóa</Text>
      {ngay_khoa ? (
        <Text className="text-sm text-muted-foreground">Khóa từ ngày {ngay(ngay_khoa)}</Text>
      ) : null}
      {ly_do_khoa ? <Text className="text-base text-foreground">Lý do: {ly_do_khoa}</Text> : null}
      {khang_cao?.trang_thai === 'cho_duyet' ? (
        <Text accessibilityRole="alert" className="text-base text-foreground">
          Yêu cầu gửi ngày {ngay(khang_cao.ngay_tao)} đang chờ duyệt.
        </Text>
      ) : (
        <>
          {khang_cao?.trang_thai === 'tu_choi' ? (
            <Text className="text-base text-destructive">
              Yêu cầu trước bị từ chối: {khang_cao.phan_hoi}
            </Text>
          ) : null}
          <TextField
            label="Nội dung yêu cầu hỗ trợ"
            value={noiDung}
            onChangeText={setNoiDung}
            error={loi}
            multiline
            maxLength={1000}
          />
          <Button label="Gửi yêu cầu" onPress={() => void gui()} loading={dangGui} />
        </>
      )}
    </View>
  );
}
