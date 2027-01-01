import { useQuery } from '@tanstack/react-query';
import { getMobClient } from '@/core/api/mobile-client';
import { useSession } from '@/core/auth/session';

/**
 * Cân nặng (kg) đang ghi ở hồ sơ của mình; `undefined` khi chưa có, chưa tải xong hoặc `bat` tắt. Cùng khóa cache và
 * endpoint với `profileApi.getCongKhai`; gọi thẳng API vì tính năng hồ sơ đã import lộ trình.
 */
export function useCanNangHoSo(bat: boolean): number | undefined {
  const id = useSession().user?.id;
  const { data } = useQuery({
    queryKey: ['ho-so-cong-khai', id],
    queryFn: async () => {
      const { data: hoSo } = await getMobClient().get<{
        chi_so_co_the?: { can_nang_kg: number | null } | null;
      }>(`/ho-so/${id}`);
      return hoSo;
    },
    enabled: bat && Boolean(id),
  });
  return data?.chi_so_co_the?.can_nang_kg ?? undefined;
}
