import type { ImagePickerResult } from 'expo-image-picker';

/** Câu báo khi máy ảnh hoặc thư viện không trả được tệp, ví dụ tệp đã bị xóa khỏi máy. */
export const LOI_LAY_TEP = 'Không lấy được tệp. Vui lòng thử lại hoặc chọn tệp khác.';

/** Mở máy ảnh hoặc thư viện; máy báo lỗi thì trả `null` để màn hình báo, thay vì im lặng. */
export async function layTepTuMay(
  mo: () => Promise<ImagePickerResult>,
): Promise<ImagePickerResult | null> {
  try {
    return await mo();
  } catch {
    return null;
  }
}
