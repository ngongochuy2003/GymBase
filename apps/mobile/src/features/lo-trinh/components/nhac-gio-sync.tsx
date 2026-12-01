import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { dongBoNhacGioAsync, gopLanGoi, SO_NGAY_TOI_DA } from '@/shared/notifications';
import { useLoTrinhCuaToi } from '../hooks/use-lo-trinh-cua-toi';
import { useNhiemVuNhieuNgay } from '../hooks/use-nhiem-vu';
import { suKienNhacCuaLoTrinh } from '../utils/nhac-gio';

type LichCacLoTrinh = Parameters<typeof suKienNhacCuaLoTrinh>[0];

/** Dữ liệu mới nhất mà lần đồng bộ sắp chạy sẽ dùng; `null` khi chưa có lịch hoặc component đã gỡ (đăng xuất). */
let dauVao: LichCacLoTrinh | null = null;

/** Các lần gọi chồng nhau được gộp; mỗi lần chạy tính lại từ giờ hiện tại và dữ liệu mới nhất. */
const dongBo = gopLanGoi(async () => {
  if (!dauVao) return;
  await dongBoNhacGioAsync(suKienNhacCuaLoTrinh(dauVao), { now: new Date() });
});

/**
 * Giữ lịch nhắc ăn, nhắc tập trên máy khớp với lịch lộ trình từ API; không vẽ gì. Mount trong nhóm đã đăng nhập (ADR-2,
 * quyết định 14): đồng bộ khi vào app, khi lịch hoặc check-in đổi, và mỗi lần quay lại foreground (cũng là lúc quyền thông
 * báo có thể vừa đổi trong cài đặt hệ thống, và sang ngày mới thì cửa sổ nhắc được nạp lại). Chưa tải đủ lịch (đang tải,
 * mất mạng) thì giữ nguyên nhắc đã đặt.
 */
export function NhacGioSync() {
  const queryClient = useQueryClient();
  const { dangChayIds } = useLoTrinhCuaToi();
  // Thêm một ngày vì cửa sổ nhắc tính theo giờ nên lấn sang ngày thứ mười lăm.
  const lich = useNhiemVuNhieuNgay(dangChayIds, SO_NGAY_TOI_DA + 1);

  useEffect(() => {
    dauVao = lich ?? null;
    void dongBo();
  }, [lich]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void dongBo();
      void queryClient.invalidateQueries({ queryKey: ['lo-trinh'] });
    });
    return () => {
      sub.remove();
      dauVao = null;
    };
  }, [queryClient]);

  return null;
}
