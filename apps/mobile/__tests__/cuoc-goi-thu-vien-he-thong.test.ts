import { requireOptionalNativeModule } from 'expo';
import type { BoDieuKhienCuocGoi } from '@/features/cuoc-goi/logic/bo-dieu-khien';
import { layThuVienHeThong, taoHeThongCuocGoi } from '@/features/cuoc-goi/services/he-thong-cuoc-goi';

jest.mock('expo', () => ({ requireOptionalNativeModule: jest.fn() }));

const mockThuVien = jest.fn(() => ({}));
jest.mock('expo-callkit-telecom', () => mockThuVien(), { virtual: true });

describe('layThuVienHeThong', () => {
  it('thiếu module native (Expo Go) thì trả null và không nạp thư viện', () => {
    jest.mocked(requireOptionalNativeModule).mockReturnValue(null);

    expect(layThuVienHeThong()).toBeNull();
    expect(mockThuVien).not.toHaveBeenCalled();
  });

  it('có module native (dev build) thì nạp thư viện', () => {
    jest.mocked(requireOptionalNativeModule).mockReturnValue({});

    expect(layThuVienHeThong()).not.toBeNull();
    expect(mockThuVien).toHaveBeenCalled();
  });
});

describe('bấm nghe trên thông báo khi app đã tắt', () => {
  const phien = {
    id: 'os-1',
    origin: 'incoming',
    incomingCallEvent: { serverCallId: 'cg-1', hasVideo: false, caller: { id: 'a', displayName: 'An' } },
  };

  it('sự kiện nghe phát lại trước khi biết phiên: chờ có phiên rồi nghe, không bỏ mất', async () => {
    const goi: string[] = [];
    const go = { remove: jest.fn() };
    const thu = {
      addCallSessionAddedListener: () => go,
      // Thư viện phát lại sự kiện đã xếp hàng ngay khi có người đăng ký.
      addCallAnsweredListener: (xuLy: (e: { id: string; requestId: string }) => void) => {
        xuLy({ id: 'os-1', requestId: 'yc-1' });
        return go;
      },
      addCallEndedListener: () => go,
      addCallSessionRemovedListener: () => go,
      addSetMutedActionListener: () => go,
      getActiveCallSession: async () => phien,
      fulfillIncomingCallConnected: jest.fn(async () => undefined),
      failIncomingCallConnected: jest.fn(async () => undefined),
    };
    const bo = {
      heThongDaBaoDen: jest.fn(async () => void goi.push('bao-den')),
      nguoiDungBamNghe: jest.fn(async () => void goi.push('nghe')),
    };
    const { batDau } = taoHeThongCuocGoi(
      thu as unknown as Parameters<typeof taoHeThongCuocGoi>[0],
      () => bo as unknown as BoDieuKhienCuocGoi,
    );

    batDau();
    await new Promise<void>((xong) => setImmediate(() => xong()));

    expect(goi).toEqual(['bao-den', 'nghe']);
    expect(bo.nguoiDungBamNghe).toHaveBeenCalledWith(expect.objectContaining({ maCuocGoi: 'cg-1' }));
    expect(thu.fulfillIncomingCallConnected).toHaveBeenCalledWith('yc-1');
    expect(thu.failIncomingCallConnected).not.toHaveBeenCalled();
  });
});
