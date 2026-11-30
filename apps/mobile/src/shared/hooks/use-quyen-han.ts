import { useQuery } from '@tanstack/react-query';
import { quyenHanApi } from '@/shared/api/quyen-han-api';

/** Quyền của người đang đăng nhập; cache bị xóa khi đăng xuất. */
export function useQuyenHan() {
  return useQuery({ queryKey: ['quyen-han'], queryFn: () => quyenHanApi.get() });
}
