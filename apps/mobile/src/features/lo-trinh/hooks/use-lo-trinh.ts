import { useMemo } from 'react';
import { taoChiTietQuanLyMau, taoDuLieuMau } from '../data/seed';

/**
 * Nguồn dữ liệu của màn Lộ trình. Hiện trả dữ liệu mẫu đồng bộ; giữ hình dạng của một query để sau đổi sang API mà màn
 * hình không phải sửa.
 */
// TODO(ROUTE): chuyển sang useQuery gọi API lộ trình; thêm isPending, isError, phân trang theo bộ lọc (trạng thái, tháng).
export function useLoTrinh() {
  return useMemo(() => {
    const homNay = new Date();
    return { homNay, ...taoDuLieuMau(homNay) };
  }, []);
}

/** Chi tiết một lộ trình ở góc nhìn PT (PT-03); trả `null` khi không có lộ trình mang id đó. */
// TODO(ROUTE): chuyển sang useQuery gọi API chi tiết lộ trình của PT theo id; thêm isPending, isError.
export function useChiTietQuanLy(id: string | undefined) {
  const { homNay, quanLy } = useLoTrinh();
  return useMemo(() => {
    const lo = quanLy.find((l) => l.id === id);
    return lo ? taoChiTietQuanLyMau(lo, homNay) : null;
  }, [homNay, quanLy, id]);
}
