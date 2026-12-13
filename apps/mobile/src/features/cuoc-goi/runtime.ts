import { useSyncExternalStore } from 'react';
import { layMaThietBi } from '@/shared/notifications/device-id';
import { cuocGoiApi } from './api/cuoc-goi-api';
import { taoBoDieuKhienCuocGoi, type BoDieuKhienCuocGoi } from './logic/bo-dieu-khien';
import { layThuVienHeThong, taoHeThongCuocGoi } from './services/he-thong-cuoc-goi';
import { taoPhongLiveKit } from './services/phong-livekit';
import { xinQuyenGoi } from './services/quyen';

/** UUID v4 làm mã chống tạo trùng khi bấm gọi lại; không phải bí mật nên `Math.random` là đủ. */
function taoUuid(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = Math.floor(Math.random() * 16);
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

let boDieuKhien: BoDieuKhienCuocGoi | undefined;
let heThongThat: ReturnType<typeof taoHeThongCuocGoi> | undefined;

/** Bộ điều khiển dùng chung cả app (một cuộc gọi một lúc, sống ngoài vòng đời của màn hình). */
export function layBoDieuKhienCuocGoi(): BoDieuKhienCuocGoi {
  if (!boDieuKhien) {
    heThongThat = taoHeThongCuocGoi(layThuVienHeThong(), layBoDieuKhienCuocGoi);
    boDieuKhien = taoBoDieuKhienCuocGoi({
      api: cuocGoiApi,
      heThong: heThongThat.heThong,
      taoPhong: taoPhongLiveKit,
      xinQuyen: xinQuyenGoi,
      maThietBi: () => layMaThietBi(),
      taoMa: taoUuid,
    });
  }
  return boDieuKhien;
}

/** Đăng ký sự kiện của hệ điều hành; trả hàm gỡ. */
export function batDauHeThongCuocGoi(): () => void {
  layBoDieuKhienCuocGoi();
  return heThongThat?.batDau() ?? (() => undefined);
}

export function useCuocGoi() {
  const bo = layBoDieuKhienCuocGoi();
  return useSyncExternalStore(bo.dangKy, bo.layTrangThai, bo.layTrangThai);
}
