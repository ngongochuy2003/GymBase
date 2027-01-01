import { Alert, Linking } from 'react-native';

/**
 * Báo thiếu một quyền của máy (camera, micro, thư viện ảnh) kèm lối vào cài đặt: đã từ chối hẳn thì hệ điều hành không hỏi lại
 * nữa, người dùng chỉ bật lại được ở đó.
 */
export function baoThieuQuyen(tieuDe: string, cau: string) {
  Alert.alert(tieuDe, cau, [
    { text: 'Để sau', style: 'cancel' },
    { text: 'Mở cài đặt', onPress: () => void Linking.openSettings() },
  ]);
}
