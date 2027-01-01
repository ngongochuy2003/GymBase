import { ApiError } from '@/core/api/api-error';

/** Giới hạn độ dài một tin, khớp server (`NhanTinValidators`). */
export const DO_DAI_TIN_TOI_DA = 4000;

/** Các mã 4xx mà gửi lại nguyên tin vẫn có thể qua: hết phiên, quá thời gian, gửi quá nhanh. */
const MA_TAM_THOI = [401, 408, 429];

/**
 * Server từ chối hẳn tin (gửi lại cũng không qua) thì trả câu giải thích cho người gửi; lỗi tạm thời (mất mạng, 5xx) trả
 * `undefined`.
 */
export function lyDoTuChoi(loi: unknown): string | undefined {
  if (!(loi instanceof Error)) return undefined;
  const status = (loi as { status?: unknown }).status;
  if (typeof status !== 'number' || status < 400 || status >= 500 || MA_TAM_THOI.includes(status))
    return undefined;
  const loiTruong = loi instanceof ApiError ? Object.values(loi.fieldErrors).flat()[0] : undefined;
  return loiTruong ?? loi.message;
}
