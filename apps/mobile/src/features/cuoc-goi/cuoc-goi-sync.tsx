import { useEffect } from 'react';
import { Alert, AppState, Linking } from 'react-native';
import { usePathname, useRouter } from 'expo-router';
import { ManGoiDen } from './components/man-goi-den';
import { batDauHeThongCuocGoi, layBoDieuKhienCuocGoi, useCuocGoi } from './runtime';

const DUONG_DAN_MAN_GOI = '/cuoc-goi';

/**
 * Giữ cuộc gọi chạy khi đã đăng nhập; chỉ vẽ màn gọi đến trong app. Mount trong nhóm đã đăng nhập.
 * - Đăng ký sự kiện màn gọi của hệ điều hành (nghe, kết thúc, tắt tiếng) và đối chiếu với server mỗi lần quay lại foreground.
 * - Mở màn gọi khi có cuộc gọi đi hoặc đã nghe, đóng khi xong. Cuộc gọi đang đổ chuông do hệ điều hành báo,
 *   thêm `ManGoiDen` khi app đang mở.
 * - Báo lỗi (thiếu quyền, không gọi được) một lần.
 */
export function CuocGoiSync() {
  const router = useRouter();
  const pathname = usePathname();
  const trangThai = useCuocGoi();

  useEffect(() => {
    const goDangKy = batDauHeThongCuocGoi();
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') void layBoDieuKhienCuocGoi().doiChieu();
    });
    return () => {
      // Phiên hết hạn hoặc bị thu hồi giữa cuộc gọi: bộ điều khiển sống ngoài React nên phải tự rời phòng, không thì micro và
      // camera vẫn mở ở màn đăng nhập.
      void layBoDieuKhienCuocGoi().ketThuc();
      goDangKy();
      appState.remove();
    };
  }, []);

  const canManGoi = trangThai.pha !== 'khong' && trangThai.pha !== 'do_chuong_den';
  useEffect(() => {
    if (canManGoi && pathname !== DUONG_DAN_MAN_GOI) router.push(DUONG_DAN_MAN_GOI);
    if (!canManGoi && pathname === DUONG_DAN_MAN_GOI) {
      if (router.canGoBack()) router.back();
      else router.dismissTo('/route');
    }
  }, [canManGoi, pathname, router]);

  useEffect(() => {
    if (trangThai.pha !== 'khong' || !trangThai.loi) return;
    if (trangThai.loi === 'thieu_quyen') {
      Alert.alert(
        'Cần quyền micro và camera',
        'Cho phép GymBase dùng micro (và camera khi gọi video) trong cài đặt để gọi.',
        [
          { text: 'Để sau', style: 'cancel' },
          { text: 'Mở cài đặt', onPress: () => void Linking.openSettings() },
        ],
      );
    } else if (trangThai.loi === 'day_nguoi') {
      Alert.alert('Cuộc gọi đã đủ người', 'Hãy thử tham gia lại sau khi có người rời cuộc gọi.');
    } else {
      Alert.alert(
        'Không gọi được',
        trangThai.lyDoLoi ?? 'Vui lòng kiểm tra mạng và thử lại sau.',
      );
    }
  }, [trangThai]);

  return <ManGoiDen />;
}
