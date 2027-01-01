import { useQuery } from '@tanstack/react-query';
import { getMobClient } from '@/core/api/mobile-client';
import { useOptionalSession } from '@/core/auth/session';

/**
 * `file_id` ảnh đại diện và tên hiển thị của người đang đăng nhập (chưa có hồ sơ thì lấy họ tên của tài khoản). Cùng khóa cache và endpoint với `profileApi.getCongKhai` ở menu, trang cá
 * nhân; gọi thẳng API để bảng tin không kéo theo cả tính năng hồ sơ.
 */
export function useAnhTenCuaToi(bat = true): { anh?: string | null; ten: string } {
  const user = useOptionalSession()?.user;
  const taiKhoanId = user?.id ?? '';
  const { data } = useQuery({
    queryKey: ['ho-so-cong-khai', taiKhoanId],
    queryFn: async () => {
      const { data: hoSo } = await getMobClient().get<{
        anh_dai_dien_tep_tin_id: string | null;
        ten_hien_thi: string;
      }>(`/ho-so/${taiKhoanId}`);
      return hoSo;
    },
    enabled: bat && Boolean(taiKhoanId),
  });
  return { anh: data?.anh_dai_dien_tep_tin_id, ten: data?.ten_hien_thi ?? user?.ho_ten ?? '' };
}
