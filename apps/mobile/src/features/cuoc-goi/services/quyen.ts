import { PermissionsAndroid, Platform, type Permission } from 'react-native';

/**
 * Xin quyền micro (và camera khi gọi video) trước khi vào phòng. `false` khi người dùng từ chối.
 * Android xin ở đây; iOS hỏi lúc WebRTC mở micro, camera lần đầu và từ chối thì `room.connect` hoặc bật track ném lỗi.
 * TODO(CALL): iOS kiểm trước quyền (AVCaptureDevice) để báo "cần quyền" thay vì lỗi chung; cần máy iOS thật.
 */
export async function xinQuyenGoi({ video }: { video: boolean }): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  const can: Permission[] = [PermissionsAndroid.PERMISSIONS.RECORD_AUDIO];
  if (video) can.push(PermissionsAndroid.PERMISSIONS.CAMERA);
  const ketQua = await PermissionsAndroid.requestMultiple(can);
  return can.every((q) => ketQua[q] === PermissionsAndroid.RESULTS.GRANTED);
}
