import { useSyncExternalStore } from 'react';

const DA_GUI = 'Đã gửi đánh giá cho học viên';
const DA_SUA = 'Đã lưu kế hoạch.';
const DA_SUA_LICH = `${DA_SUA} Thay đổi áp dụng từ ngày mai.`;
/** Câu đang chờ hiện ở PT-03 và lộ trình của nó; `null` là không có. */
let cho: { loTrinhId: string; chu: string } | null = null;
const nguoiNghe = new Set<() => void>();

function dat(moi: typeof cho) {
  cho = moi;
  nguoiNghe.forEach((nghe) => nghe());
}

function dangKy(nghe: () => void) {
  nguoiNghe.add(nghe);
  return () => nguoiNghe.delete(nghe);
}

/** Toast ở PT-03 của đúng lộ trình đó sau khi PT-04 mở từ PT-03 gửi đánh giá xong. */
export function datThongBaoDanhGia(loTrinhId: string) {
  dat({ loTrinhId, chu: DA_GUI });
}

/** Toast ở PT-03 sau khi PT-06 lưu xong. Chỉ thay đổi về lịch (`doiLich`) mới chờ tới ngày mai. */
export function datThongBaoSuaKeHoach(loTrinhId: string, doiLich: boolean) {
  dat({ loTrinhId, chu: doiLich ? DA_SUA_LICH : DA_SUA });
}

export function xoaToastQuanLy() {
  dat(null);
}

export function useChuToastQuanLy(loTrinhId: string | undefined): string | null {
  return useSyncExternalStore(dangKy, () =>
    cho !== null && cho.loTrinhId === loTrinhId ? cho.chu : null,
  );
}
