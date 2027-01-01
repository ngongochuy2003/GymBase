import * as ImagePicker from 'expo-image-picker';
import { kiemTraVideoKhiChon, THOI_LUONG_VIDEO_TOI_DA_MS } from '@/shared/file/file-uploader';
import { LOI_LAY_TEP, layTepTuMay } from '@/shared/file/lay-tep-tu-may';
import type { TepGui } from '../types';

export type NguonTep = 'thu_vien' | 'chup_anh' | 'quay_video';

/** Số ảnh, video chọn tối đa trong một lần; mỗi tệp thành một tin. */
export const SO_TEP_MOT_LAN_CHON = 10;

/** Đổi một tệp vừa chọn sang tệp gửi, hoặc câu báo lỗi khi video quá dài, quá lớn. */
function doiTep(tep: ImagePicker.ImagePickerAsset): TepGui | string {
  const kichThuoc = { rong: tep.width, cao: tep.height };
  if (tep.type !== 'video') return { uri: tep.uri, loai: 'anh', ...kichThuoc };
  return (
    kiemTraVideoKhiChon(tep.fileSize, tep.duration) ?? {
      uri: tep.uri,
      loai: 'video',
      mime: tep.mimeType ?? 'video/mp4',
      sizeBytes: tep.fileSize,
      ...kichThuoc,
    }
  );
}

/**
 * Chụp, quay hoặc chọn nhiều ảnh, video để gửi. `teps` là các tệp gửi được (rỗng khi người dùng hủy); `loi` khi bị từ chối
 * quyền (kèm `thieuQuyen`), máy không trả được tệp, hoặc có video quá dài, quá lớn (các tệp còn lại vẫn nằm trong `teps`).
 */
export async function chonTep(
  nguon: NguonTep,
): Promise<{ teps: TepGui[]; loi?: string; thieuQuyen?: boolean }> {
  const mayAnh = nguon !== 'thu_vien';
  const quyen = mayAnh
    ? await ImagePicker.requestCameraPermissionsAsync()
    : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!quyen.granted) {
    return {
      teps: [],
      thieuQuyen: true,
      loi: mayAnh
        ? 'GymBase cần quyền camera để chụp ảnh, quay video gửi đi.'
        : 'GymBase cần quyền truy cập thư viện ảnh để chọn ảnh, video gửi đi.',
    };
  }
  // Camera Android chỉ chụp hoặc quay trong một lần mở, nên hai việc là hai mục riêng.
  const ketQua = await layTepTuMay(() =>
    mayAnh
      ? ImagePicker.launchCameraAsync({
          mediaTypes: nguon === 'quay_video' ? ['videos'] : ['images'],
          quality: 0.8,
          videoMaxDuration: THOI_LUONG_VIDEO_TOI_DA_MS / 1000,
        })
      : ImagePicker.launchImageLibraryAsync({
          mediaTypes: ['images', 'videos'],
          quality: 0.8,
          allowsMultipleSelection: true,
          orderedSelection: true,
          selectionLimit: SO_TEP_MOT_LAN_CHON,
        }),
  );
  if (!ketQua) return { teps: [], loi: LOI_LAY_TEP };
  if (ketQua.canceled) return { teps: [] };
  // Máy Android không có bộ chọn ảnh mới có thể bỏ qua `selectionLimit`.
  const daDoi = ketQua.assets.slice(0, SO_TEP_MOT_LAN_CHON).map(doiTep);
  const teps = daDoi.filter((t) => typeof t !== 'string');
  const cauLoi = [...new Set(daDoi.filter((t) => typeof t === 'string'))];
  return { teps, loi: cauLoi.length ? cauLoi.join('\n') : undefined };
}
