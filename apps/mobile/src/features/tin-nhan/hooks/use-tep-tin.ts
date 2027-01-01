import { ApiError } from '@/core/api/api-error';
import { useUrlTep } from '@/shared/components/user-avatar';

/** Tự hỏi lại tối đa chừng này lần (khoảng 6 phút), đủ cho một lượt kiểm duyệt thường; sau đó người xem tự bấm thử lại. */
export const SO_LAN_HOI_LAI = 20;
const CHO_LAN_DAU_MS = 3_000;
const CHO_TOI_DA_MS = 20_000;

/** Thời gian chờ tới lần hỏi URL kế tiếp sau `soLanLoi` lần chưa có; `false` khi đã hỏi đủ. */
export function choHoiLai(soLanLoi: number): number | false {
  if (soLanLoi >= SO_LAN_HOI_LAI) return false;
  return Math.min(CHO_LAN_DAU_MS * 1.5 ** Math.max(0, soLanLoi - 1), CHO_TOI_DA_MS);
}

/**
 * URL của tệp trong tin nhắn. Tệp người khác gửi chưa có URL khi còn kiểm duyệt: tự hỏi lại có giới hạn, `ghiChu` là câu
 * hiện thay cho tệp trong lúc đó (rỗng khi đã có URL hoặc đang tải lần đầu), `thuLai` có khi đã thôi tự hỏi.
 */
export function useTepTin(fileId?: string | null) {
  const { data, error, errorUpdateCount, refetch } = useUrlTep(fileId, (query) =>
    query.state.data ? false : choHoiLai(query.state.errorUpdateCount),
  );
  const url = data?.url;
  const urlNho = data?.thumbnailUrl ?? url;
  // Máy chủ trả lời nhưng không kèm URL thì lỗi không phải ApiError: tệp chưa được phép xem, khác với mất mạng.
  const loiMang = error instanceof ApiError;
  const conHoi = choHoiLai(errorUpdateCount) !== false;
  if (url || !error) return { url, urlNho };
  if (conHoi && !loiMang) return { url, urlNho, ghiChu: 'Đang kiểm duyệt' };
  return {
    url,
    urlNho,
    ghiChu: loiMang ? 'Không tải được. Chạm để thử lại' : 'Chưa xem được tệp. Chạm để thử lại',
    thuLai: () => void refetch(),
  };
}
