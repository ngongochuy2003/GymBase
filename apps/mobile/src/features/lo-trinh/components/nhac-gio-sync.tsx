import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useSession } from '@/core/auth/session';
import {
  dongBoNhacGioAsync,
  gopLanGoi,
  huyNhacCuaNguoiKhacAsync,
  moKhoaNhacGio,
  SO_NGAY_TOI_DA,
  useCaiDatThongBao,
} from '@/shared/notifications';
import { useLoTrinhCuaToi } from '../hooks/use-lo-trinh-cua-toi';
import { useNhiemVuNhieuNgay } from '../hooks/use-nhiem-vu';
import { suKienNhacCuaLoTrinh } from '../utils/nhac-gio';

type LichCacLoTrinh = Parameters<typeof suKienNhacCuaLoTrinh>[0];

/** Tài khoản đang đăng nhập; `null` khi component đã gỡ. */
let nguoiDungId: string | null = null;

/** Dữ liệu mới nhất mà lần đồng bộ sắp chạy sẽ dùng; `null` khi chưa có lịch hoặc component đã gỡ (đăng xuất). */
let dauVao: { lich: LichCacLoTrinh; loaiDaTat: ReadonlySet<string> } | null = null;

/** Các lần gọi chồng nhau được gộp; mỗi lần chạy tính lại từ giờ hiện tại và dữ liệu mới nhất. */
const dongBo = gopLanGoi(async () => {
  if (!dauVao || !nguoiDungId) return;
  const { lich, loaiDaTat } = dauVao;
  // Loại đã tắt trong cài đặt thì không đặt, nhắc đã đặt của loại đó bị hủy.
  const suKien = suKienNhacCuaLoTrinh(lich).filter((s) => !loaiDaTat.has(s.loai));
  await dongBoNhacGioAsync(suKien, {
    now: new Date(),
    nguoiDungId,
  });
});

/**
 * Giữ lịch nhắc ăn, nhắc tập trên máy khớp với lịch lộ trình từ API; không vẽ gì. Mount trong nhóm đã đăng nhập (ADR-2,
 * quyết định 14): đồng bộ khi vào app, khi lịch hoặc check-in đổi, và mỗi lần quay lại foreground (cũng là lúc quyền thông
 * báo có thể vừa đổi trong cài đặt hệ thống). Lúc đó `ThongBaoSync` tải lại dữ liệu lộ trình nên sang ngày mới thì cửa sổ
 * nhắc được nạp lại. Chưa tải đủ lịch (đang tải, mất mạng) thì giữ nguyên nhắc đã đặt.
 */
export function NhacGioSync() {
  const userId = useSession().user?.id;
  const { dangChayIds } = useLoTrinhCuaToi();
  // Thêm một ngày vì cửa sổ nhắc tính theo giờ nên lấn sang ngày thứ mười lăm.
  const lich = useNhiemVuNhieuNgay(dangChayIds, SO_NGAY_TOI_DA + 1);

  const { data: caiDat, isPending: dangTaiCaiDat } = useCaiDatThongBao();

  // Vào nhóm đã đăng nhập hoặc đổi tài khoản: mở khóa (đăng xuất đã khóa), hủy nhắc của tài khoản trước rồi mới đồng bộ.
  useEffect(() => {
    if (!userId) return;
    nguoiDungId = userId;
    moKhoaNhacGio();
    void huyNhacCuaNguoiKhacAsync(userId)
      .catch(() => undefined)
      .then(() => dongBo());
    return () => {
      nguoiDungId = null;
    };
  }, [userId]);

  useEffect(() => {
    // Chưa biết cài đặt thì chờ, kẻo đặt lại nhắc người dùng đã tắt; tải lỗi thì coi như bật hết.
    dauVao =
      lich && !dangTaiCaiDat
        ? {
            lich,
            loaiDaTat: new Set(caiDat?.filter((c) => !c.bat).map((c) => c.loai_thong_bao)),
          }
        : null;
    void dongBo();
  }, [lich, caiDat, dangTaiCaiDat]);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') void dongBo();
    });
    return () => {
      sub.remove();
      dauVao = null;
    };
  }, []);

  return null;
}
