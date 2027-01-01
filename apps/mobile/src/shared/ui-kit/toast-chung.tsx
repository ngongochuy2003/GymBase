import { useEffect, useSyncExternalStore } from 'react';
import { useToast } from './toast';

/** Câu đang chờ hiện. Mỗi lần báo là một đối tượng mới nên hai câu giống nhau liên tiếp vẫn hiện hai lần. */
let hienTai: { cau: string } | null = null;
const nguoiNghe = new Set<() => void>();

function dangKy(nghe: () => void) {
  nguoiNghe.add(nghe);
  return () => void nguoiNghe.delete(nghe);
}

/**
 * Báo một câu ngắn cho người dùng từ bất kỳ đâu (kể cả ngay trước khi rời màn, hoặc trong `onError` của mutation).
 * `ToastChung` ở layout vẽ nên câu báo không mất theo màn. Nằm dưới `Modal`: trong Modal dùng `useToast` tại chỗ.
 */
export function baoToast(cau: string) {
  hienTai = { cau };
  nguoiNghe.forEach((nghe) => nghe());
}

/** Đặt một lần ở layout, sau các màn. */
export function ToastChung() {
  const cho = useSyncExternalStore(dangKy, () => hienTai, () => hienTai);
  const { toast, show } = useToast(2800, { tranhBanPhim: true });
  useEffect(() => {
    if (!cho) return;
    show(cho.cau);
    // Đã hiện thì bỏ, để đăng xuất rồi đăng nhập lại (layout dựng lại) không hiện lại câu cũ.
    if (hienTai === cho) hienTai = null;
  }, [cho, show]);
  return toast;
}
