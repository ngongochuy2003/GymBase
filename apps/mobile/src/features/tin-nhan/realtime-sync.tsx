import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { authRuntime } from '@/core/api/auth-api';
import { resolveApiOrigin } from '@/core/config/api-origin';
import { taoKetNoiRealtime } from '@/core/realtime/ket-noi-realtime';
import {
  apDaDoc,
  apHoiThoaiThayDoi,
  apTinNhanMoi,
  apTinNhanThayDoi,
  dongBoSauKhiNoiLai,
  xoaMocTaiBu,
} from './logic/dong-bo-cache';
import { datHuyHieuTab } from '@/shared/navigation';
import { useTongChuaDoc, xoaTinDangGui } from './hooks/use-tin-nhan';
import type { SuKienDaDoc, SuKienHoiThoaiThayDoi, SuKienTinNhanThayDoi, TinNhan } from './types';

/**
 * Giữ kết nối realtime khi đã đăng nhập và app ở foreground; không vẽ gì. Chuyển nền thì đóng (nhờ push báo tin), quay
 * lại thì nối và tải bù. Sự kiện chỉ là cái chuông: có thể rớt, trùng hoặc đảo thứ tự, dữ liệu thật lấy qua REST.
 */
export function TinNhanRealtimeSync() {
  const client = useQueryClient();

  // Số tin chưa đọc hiện trên tab Tin nhắn.
  const soChuaDoc = useTongChuaDoc();
  useEffect(() => {
    datHuyHieuTab('messages', soChuaDoc);
  }, [soChuaDoc]);
  useEffect(() => () => datHuyHieuTab('messages', 0), []);

  useEffect(() => {
    const ketNoi = taoKetNoiRealtime({
      url: `${resolveApiOrigin()}/hubs/realtime`,
      layToken: () => authRuntime.transport.getAccessToken(),
      lamMoiToken: () => authRuntime.transport.refresh(),
      suKien: {
        TinNhanMoi: (d) => apTinNhanMoi(client, d as TinNhan),
        TinNhanThayDoi: (d) => apTinNhanThayDoi(client, d as SuKienTinNhanThayDoi),
        DaDoc: (d) => apDaDoc(client, d as SuKienDaDoc),
        HoiThoaiThayDoi: (d) => apHoiThoaiThayDoi(client, d as SuKienHoiThoaiThayDoi),
      },
      khiDaNoi: () => dongBoSauKhiNoiLai(client),
    });
    const theoTrangThai = (trangThai: string) =>
      // `inactive` (iOS: kéo thanh thông báo, chuyển app) chưa phải nền: giữ kết nối.
      trangThai === 'background' ? ketNoi.dung() : ketNoi.batDau();
    theoTrangThai(AppState.currentState ?? 'active');
    const dangKy = AppState.addEventListener('change', theoTrangThai);
    return () => {
      dangKy.remove();
      ketNoi.dung();
      // Layout đã đăng nhập gỡ ra (đăng xuất): tin chưa gửi không được sang phiên sau.
      xoaTinDangGui();
      xoaMocTaiBu();
    };
  }, [client]);

  return null;
}
