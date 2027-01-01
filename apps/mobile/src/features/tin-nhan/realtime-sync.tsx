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
  apCamXucThayDoi,
  dongBoSauKhiNoiLai,
  layHoiThoaiDangMo,
  xoaMocTaiBu,
} from './logic/dong-bo-cache';
import { cuocGoiKeys, layBoDieuKhienCuocGoi } from '@/features/cuoc-goi';
import { datHuyHieuTab } from '@/shared/navigation';
import { dangKyHoiThoaiDangMo } from '@/shared/notifications';
import { useTongChuaDoc } from './hooks/use-tin-nhan';
import type { SuKienCuocGoiDen, SuKienCuocGoiThayDoi } from '@/features/cuoc-goi';
import type { SuKienCamXucThayDoi, SuKienDaDoc, SuKienHoiThoaiThayDoi, SuKienTinNhanThayDoi, TinNhan } from './types';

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

  // Đang đọc hội thoại nào thì tin mới của nó không hiện banner đè lên.
  useEffect(() => dangKyHoiThoaiDangMo(layHoiThoaiDangMo), []);

  useEffect(() => {
    const ketNoi = taoKetNoiRealtime({
      url: `${resolveApiOrigin()}/hubs/realtime`,
      layToken: () => authRuntime.transport.getAccessToken(),
      lamMoiToken: () => authRuntime.transport.refresh(),
      suKien: {
        TinNhanMoi: (d) => apTinNhanMoi(client, d as TinNhan),
        TinNhanThayDoi: (d) => apTinNhanThayDoi(client, d as SuKienTinNhanThayDoi),
        CamXucThayDoi: (d) => apCamXucThayDoi(client, d as SuKienCamXucThayDoi),
        DaDoc: (d) => apDaDoc(client, d as SuKienDaDoc),
        HoiThoaiThayDoi: (d) => {
          apHoiThoaiThayDoi(client, d as SuKienHoiThoaiThayDoi);
          // Server phát sự kiện này cả khi có người chấp nhận kết bạn.
          void client.invalidateQueries({ queryKey: ['ket-noi'] });
        },
        // Cuộc gọi: chuông thật do hệ điều hành hiện (bộ điều khiển kiểm tra server rồi nhờ hệ thống hiện).
        // Làm mới luôn "nhóm đang gọi" (nút Tham gia trong khung chat nhóm).
        CuocGoiDen: (d) => {
          void client.invalidateQueries({ queryKey: cuocGoiKeys.dangDienRaAll });
          void layBoDieuKhienCuocGoi().xuLyCuocGoiDen(d as SuKienCuocGoiDen);
        },
        CuocGoiThayDoi: (d) => {
          void client.invalidateQueries({ queryKey: cuocGoiKeys.dangDienRaAll });
          layBoDieuKhienCuocGoi().xuLyCuocGoiThayDoi(d as SuKienCuocGoiThayDoi);
        },
      },
      khiDaNoi: () => {
        dongBoSauKhiNoiLai(client);
        void client.invalidateQueries({ queryKey: cuocGoiKeys.dangDienRaAll });
        // Sự kiện cuộc gọi có thể rớt lúc mất mạng: hỏi lại server về cuộc đang có.
        void layBoDieuKhienCuocGoi().doiChieu();
      },
    });
    const theoTrangThai = (trangThai: string) =>
      // `inactive` (iOS: kéo thanh thông báo, chuyển app) chưa phải nền: giữ kết nối.
      trangThai === 'background' ? ketNoi.dung() : ketNoi.batDau();
    theoTrangThai(AppState.currentState ?? 'active');
    const dangKy = AppState.addEventListener('change', theoTrangThai);
    return () => {
      dangKy.remove();
      ketNoi.dung();
      xoaMocTaiBu();
    };
  }, [client]);

  return null;
}
