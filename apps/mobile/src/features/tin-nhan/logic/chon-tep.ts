import * as ImagePicker from 'expo-image-picker';
import type { TepGui } from '../types';

/**
 * Chụp hoặc chọn một ảnh để gửi. Trả `tep` khi chọn được; `loi` khi bị từ chối quyền; rỗng cả hai khi người dùng hủy.
 */
export async function chonTep(
  nguon: 'thu_vien' | 'may_anh',
): Promise<{ tep?: TepGui; loi?: string }> {
  const mayAnh = nguon === 'may_anh';
  const quyen = mayAnh
    ? await ImagePicker.requestCameraPermissionsAsync()
    : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!quyen.granted) {
    return {
      loi: mayAnh
        ? 'GymBase cần quyền camera để chụp ảnh gửi đi.'
        : 'GymBase cần quyền truy cập thư viện ảnh để chọn ảnh gửi đi.',
    };
  }
  const mo = mayAnh ? ImagePicker.launchCameraAsync : ImagePicker.launchImageLibraryAsync;
  const ketQua = await mo({ mediaTypes: ['images'], quality: 0.8 });
  const dau = ketQua.canceled ? undefined : ketQua.assets[0];
  return dau ? { tep: { uri: dau.uri, loai: 'anh' } } : {};
}
