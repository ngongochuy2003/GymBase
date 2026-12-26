import { useEffect, useRef } from 'react';
import { AppState, Platform } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { duongDanCuaThongBaoAsync, thongBaoTuPhanHoi, type TraCuuDieuHuong } from './dieu-huong';
import { THONG_BAO_QUERY_KEY } from './hooks';
import { gopLanGoi } from './gop-lan-goi';
import { layNotificationAdapter, type NotificationSubscription, type PhanHoiThongBao } from './notification-adapter';
import { setupNotificationChannelsAsync, xinQuyenThongBaoAsync } from './notification-service';
import { dongBoThietBiAsync } from './thiet-bi';

/**
 * Mã của lần bấm thông báo đã mở màn. `getLastNotificationResponseAsync` vẫn trả lần bấm cũ khi màn này mount lại (đăng nhập
 * lại, layout dựng lại), nên nhớ mã để không mở lại màn đó.
 */
let phanHoiCuoiDaMo: string | undefined;

/**
 * Giữ thông báo chạy khi đã đăng nhập; không vẽ gì. Mount trong nhóm đã đăng nhập, nên đăng xuất thì tự gỡ.
 * - Vào app: tạo kênh, xin quyền, đăng ký thiết bị và token.
 * - Quay lại foreground: đăng ký lại và tải lại hộp thư (push chỉ là cái chuông, hộp thư mới là nguồn sự thật).
 * - Token đổi: đăng ký lại. Nhận push hoặc bấm vào push: tải lại hộp thư, bấm thì mở màn của đối tượng push trỏ tới
 *   (kể cả khi bấm lúc app đang tắt hẳn: lần bấm đó được đọc lại khi vào app).
 */
export function ThongBaoSync({ traCuu }: { traCuu?: Partial<TraCuuDieuHuong> } = {}) {
  const client = useQueryClient();
  const router = useRouter();
  // Giữ trong ref để đổi tra cứu (ví dụ đổi người dùng) không làm effect chạy lại và đăng ký thiết bị lần nữa.
  const traCuuRef = useRef(traCuu);
  useEffect(() => {
    traCuuRef.current = traCuu;
  });

  useEffect(() => {
    let dangChay = true;
    const lamMoi = () => {
      void client.invalidateQueries({ queryKey: THONG_BAO_QUERY_KEY });
      // Lời mời và câu trả lời lời mời đến bằng thông báo, nên tải lại cả dữ liệu lộ trình.
      void client.invalidateQueries({ queryKey: ['lo-trinh'] });
      // Admin duyệt, từ chối hay thu hồi xác minh PT cũng đến bằng thông báo.
      void client.invalidateQueries({ queryKey: ['quyen-han'] });
      void client.invalidateQueries({ queryKey: ['ho-so-cong-khai'] });
    };
    // Các lần đồng bộ đến chồng nhau (vào app, foreground, token đổi) được gộp, tránh nhiều request đăng ký cùng lúc.
    // Token đã gửi lên server. `getDevicePushTokenAsync` của expo-notifications tự phát sự kiện token đổi mỗi lần lấy token,
    // nên nếu listener đồng bộ vô điều kiện thì đồng bộ → lấy token → sự kiện → đồng bộ... lặp vô hạn (spam PUT /thiet-bi).
    let tokenDaGui: string | null = null;
    const dongBoMotLan = gopLanGoi(async () => {
      const kq = await dongBoThietBiAsync();
      tokenDaGui = kq.token;
    });
    const dongBo = () => void dongBoMotLan();

    void (async () => {
      await setupNotificationChannelsAsync().catch(() => undefined);
      await xinQuyenThongBaoAsync().catch(() => undefined);
      if (dangChay) dongBo();
    })();

    const adapter = Platform.OS === 'web' ? null : layNotificationAdapter();
    const moMan = (phanHoi: PhanHoiThongBao) => {
      phanHoiCuoiDaMo = phanHoi.notification?.request?.identifier;
      void duongDanCuaThongBaoAsync(thongBaoTuPhanHoi(phanHoi), traCuuRef.current).then((href) =>
        router.push(href),
      );
    };
    // Bấm thông báo khi app đang tắt hẳn: không có sự kiện nào để nghe, phải hỏi lần bấm cuối.
    void adapter
      ?.getLastNotificationResponseAsync?.()
      .then((phanHoi) => {
        const ma = phanHoi?.notification?.request?.identifier;
        if (dangChay && phanHoi && ma !== undefined && ma !== phanHoiCuoiDaMo) moMan(phanHoi);
      })
      .catch(() => undefined);
    const dangKy: (NotificationSubscription | undefined)[] = [];
    if (adapter) {
      // Expo Go từ SDK 53 bỏ remote push trên Android và ném lỗi khi gọi addPushTokenListener;
      // bắt lỗi để không sập app và vẫn giữ các listener cho thông báo local bên dưới.
      try {
        dangKy.push(
          adapter.addPushTokenListener((token) => {
            if (typeof token?.data === 'string' && token.data === tokenDaGui) return;
            dongBo();
          }),
        );
      } catch {
        // Không hỗ trợ remote push token listener (ví dụ chạy trên Expo Go Android).
      }
      dangKy.push(
        adapter.addNotificationReceivedListener(lamMoi),
        adapter.addNotificationResponseReceivedListener((phanHoi) => {
          lamMoi();
          moMan(phanHoi);
        }),
      );
    }
    const appState = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        lamMoi();
        dongBo();
      }
    });

    return () => {
      dangChay = false;
      appState.remove();
      // Bản giả của expo-notifications trong Jest trả về undefined thay vì subscription.
      dangKy.forEach((sub) => (sub as { remove?: () => void } | undefined)?.remove?.());
    };
  }, [client, router]);

  return null;
}
