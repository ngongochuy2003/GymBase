import { useEffect, useState } from 'react';
import { AppState } from 'react-native';
import { layNotificationAdapter } from './notification-adapter';

/** Hệ điều hành đang tắt thông báo của app. Đọc lại khi quay về app, vì người dùng vừa có thể đổi trong cài đặt máy. */
export function useMayDangChanThongBao(): boolean {
  const [dangChan, setDangChan] = useState(false);
  useEffect(() => {
    const adapter = layNotificationAdapter();
    if (!adapter) return undefined;
    let conMo = true;
    const doc = () =>
      void adapter
        .getPermissionsAsync()
        .then((quyen) => conMo && setDangChan(!quyen.granted))
        .catch(() => undefined);
    doc();
    const dangKy = AppState.addEventListener('change', (trangThai) => {
      if (trangThai === 'active') doc();
    });
    return () => {
      conMo = false;
      dangKy.remove();
    };
  }, []);
  return dangChan;
}
