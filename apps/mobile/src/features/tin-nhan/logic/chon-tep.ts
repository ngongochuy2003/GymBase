import * as ImagePicker from 'expo-image-picker';
import { kiemTraVideoKhiChon } from '@/shared/file/file-uploader';
import type { TepGui } from '../types';

export type NguonTep = 'thu_vien' | 'chup_anh' | 'quay_video';

/**
 * Chụp, quay hoặc chọn một ảnh hay video để gửi. Trả `tep` khi chọn được; `loi` khi bị từ chối quyền hoặc video quá lớn;
 * rỗng cả hai khi người dùng hủy.
 */
export async function chonTep(nguon: NguonTep): Promise<{ tep?: TepGui; loi?: string }> {
  const mayAnh = nguon !== 'thu_vien';
  const quyen = mayAnh
    ? await ImagePicker.requestCameraPermissionsAsync()
    : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!quyen.granted) {
    return {
      loi: mayAnh
        ? 'GymBase cần quyền camera để chụp ảnh, quay video gửi đi.'
        : 'GymBase cần quyền truy cập thư viện ảnh để chọn ảnh, video gửi đi.',
    };
  }
  // Camera Android chỉ chụp hoặc quay trong một lần mở, nên hai việc là hai mục riêng.
  const ketQua = mayAnh
    ? await ImagePicker.launchCameraAsync({
        mediaTypes: nguon === 'quay_video' ? ['videos'] : ['images'],
        quality: 0.8,
      })
    : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 0.8 });
  const dau = ketQua.canceled ? undefined : ketQua.assets[0];
  if (!dau) return {};
  if (dau.type !== 'video') return { tep: { uri: dau.uri, loai: 'anh' } };
  const loi = kiemTraVideoKhiChon(dau.fileSize);
  if (loi) return { loi };
  return {
    tep: { uri: dau.uri, loai: 'video', mime: dau.mimeType ?? 'video/mp4', sizeBytes: dau.fileSize },
  };
}
