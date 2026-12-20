import { useQuery } from '@tanstack/react-query';
import { loTrinhApi } from '../api/lo-trinh-api';

/**
 * Buổi tập của PT từ `tu` đến `den` (`yyyy-MM-dd`). Mỗi khoảng ngày một khóa riêng nên phản hồi muộn của khoảng đã rời đi
 * không ghi đè khoảng đang xem.
 */
export function useLichTap(tu: string, den: string) {
  const query = useQuery({
    queryKey: ['lo-trinh', 'lich-tap', tu, den],
    queryFn: () => loTrinhApi.lichTap(tu, den),
  });
  return {
    buoi: query.data?.buoi,
    dangTai: query.isPending,
    loi: query.isError,
    thuLai: () => void query.refetch(),
  };
}
