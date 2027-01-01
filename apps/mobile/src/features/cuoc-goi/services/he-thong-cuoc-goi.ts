import { requireOptionalNativeModule } from 'expo';
import { Platform } from 'react-native';
import type {
  BoDieuKhienCuocGoi,
  HeThongCuocGoi,
  LyDoKetThucHeThong,
  ThongTinCuocDen,
} from '../logic/bo-dieu-khien';

type Thu = typeof import('expo-callkit-telecom');

/** Thư viện native; `null` trên web, trong Expo Go và Jest (không có module native). */
export function layThuVienHeThong(): Thu | null {
  if (Platform.OS === 'web') return null;
  // Kiểm tra module native trước khi nạp: thiếu thì Metro tự báo lỗi (màn đỏ) ngay khi nạp, kể cả khi đã bọc try/catch.
  if (!requireOptionalNativeModule('ExpoCallKitTelecom')) return null;
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('expo-callkit-telecom') as Thu;
  } catch {
    return null;
  }
}

/**
 * Nối bộ điều khiển với màn gọi của hệ điều hành qua `expo-callkit-telecom`: CallKit (iOS), Core-Telecom (Android).
 * Service FCM native của thư viện đọc push `incomingCall` và `callEnded` của server ngay cả khi app đã tắt rồi mới đánh thức JS.
 * Trả về `heThong` cho bộ điều khiển và `batDau()` để đăng ký các sự kiện hệ thống (gọi một lần khi vào app, trả hàm gỡ).
 */
export function taoHeThongCuocGoi(thu: Thu | null, layBo: () => BoDieuKhienCuocGoi) {
  // id phiên của hệ điều hành <-> id cuộc gọi trên server
  const theoMa = new Map<string, string>();
  const theoPhien = new Map<string, ThongTinCuocDen>();
  const phienGoiDi = new Set<string>();
  // phiên do chính app kết thúc: sự kiện kết thúc của nó không phải do người dùng bấm trên màn hệ thống
  const daKetThucTuApp = new Set<string>();
  const daBamTrenHeThong = new Set<string>();
  // Đã bấm nghe lúc app còn tắt: thư viện phát lại ngay khi đăng ký, trước khi biết phiên đó là cuộc nào.
  const ngheChoPhien = new Map<string, string>();

  const nhoPhien = (osId: string, thongTin: ThongTinCuocDen) => {
    theoMa.set(thongTin.maCuocGoi, osId);
    theoPhien.set(osId, thongTin);
  };
  const quenPhien = (osId: string) => {
    const ma = theoPhien.get(osId)?.maCuocGoi;
    if (ma) theoMa.delete(ma);
    theoPhien.delete(osId);
    phienGoiDi.delete(osId);
    daKetThucTuApp.delete(osId);
    daBamTrenHeThong.delete(osId);
    ngheChoPhien.delete(osId);
  };

  const heThong: HeThongCuocGoi = {
    async baoDen(thongTin) {
      if (!thu || theoMa.has(thongTin.maCuocGoi)) return;
      await thu.reportIncomingCall({
        eventId: thongTin.maCuocGoi,
        serverCallId: thongTin.maCuocGoi,
        hasVideo: thongTin.coVideo,
        caller: { id: thongTin.idNguoiGoi, displayName: thongTin.ten },
      });
    },
    async batDauDi({ maCuocGoi, ten, coVideo }) {
      if (!thu) return;
      const osId = await thu.startOutgoingCall(
        { id: maCuocGoi, displayName: ten },
        { hasVideo: coVideo },
      );
      nhoPhien(osId, { maCuocGoi, ten, coVideo, idNguoiGoi: '' });
      phienGoiDi.add(osId);
    },
    async nghe(maCuocGoi) {
      const osId = theoMa.get(maCuocGoi);
      if (!thu || !osId) return false;
      await thu.answerCall(osId);
      return true;
    },
    async daKetNoi(maCuocGoi) {
      const osId = theoMa.get(maCuocGoi);
      if (thu && osId && phienGoiDi.has(osId)) await thu.reportOutgoingCallConnected(osId);
    },
    async ketThuc(maCuocGoi, lyDo: LyDoKetThucHeThong) {
      const osId = theoMa.get(maCuocGoi);
      if (!thu || !osId) return;
      daKetThucTuApp.add(osId);
      if (lyDo === 'toi') await thu.endCall(osId);
      else
        await thu.reportCallEnded(
          osId,
          lyDo === 'daNgheMayKhac' ? 'answeredElsewhere' : 'remoteEnded',
        );
      quenPhien(osId);
    },
  };

  const nghePhien = async (osId: string, requestId: string, thongTin: ThongTinCuocDen) => {
    if (!thu) return;
    try {
      await layBo().nguoiDungBamNghe(thongTin);
      await thu.fulfillIncomingCallConnected(requestId);
    } catch {
      await thu.failIncomingCallConnected(osId, requestId).catch(() => undefined);
    }
  };

  const khiCoPhien = (phien: import('expo-callkit-telecom').CallSession) => {
    const goc = phien.incomingCallEvent;
    if (phien.origin !== 'incoming' || !goc) return;
    const thongTin: ThongTinCuocDen = {
      maCuocGoi: goc.serverCallId,
      ten: goc.caller.displayName ?? '',
      coVideo: goc.hasVideo ?? false,
      idNguoiGoi: goc.caller.id,
    };
    nhoPhien(phien.id, thongTin);
    void layBo().heThongDaBaoDen(thongTin);
    const requestId = ngheChoPhien.get(phien.id);
    if (!requestId) return;
    ngheChoPhien.delete(phien.id);
    void nghePhien(phien.id, requestId, thongTin);
  };

  const batDau = (): (() => void) => {
    if (!thu) return () => undefined;
    const goKhi = [
      thu.addCallSessionAddedListener(({ session }) => khiCoPhien(session)),
      thu.addCallAnsweredListener(({ id, requestId }) => {
        const thongTin = theoPhien.get(id);
        if (thongTin) void nghePhien(id, requestId, thongTin);
        else ngheChoPhien.set(id, requestId);
      }),
      thu.addCallEndedListener(({ id }) => {
        const ma = theoPhien.get(id)?.maCuocGoi;
        if (!ma || daKetThucTuApp.has(id)) return;
        daBamTrenHeThong.add(id);
        void layBo().nguoiDungBamKetThucTrenHeThong(ma);
      }),
      thu.addCallSessionRemovedListener(({ id }) => {
        // Phiên biến mất mà người dùng không bấm gì (push callEnded xử lý native): hỏi server cuộc gọi ra sao.
        const bamTay = daBamTrenHeThong.has(id) || daKetThucTuApp.has(id);
        const ma = theoPhien.get(id)?.maCuocGoi;
        quenPhien(id);
        if (!bamTay && ma) void layBo().chuongHeThongDaTat(ma);
      }),
      thu.addSetMutedActionListener(({ isMuted }) => void layBo().datMic(!isMuted)),
    ];
    // App vừa được dựng dậy bởi một cuộc gọi hệ thống đã có: các sự kiện thêm phiên có thể đã trôi qua.
    void thu.getActiveCallSession().then((phien) => phien && khiCoPhien(phien));
    return () => goKhi.forEach((g) => g.remove());
  };

  return { heThong, batDau };
}
