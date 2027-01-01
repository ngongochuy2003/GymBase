import {
  layNotificationAdapter,
  type NotificationAdapter,
  type ScheduledNotification,
} from './notification-adapter';
import { idKenhAndroid } from './notification-service';

/**
 * Nhắc ăn, nhắc tập (hai mốc) và nhắc cân nặng, ảnh cơ thể (một mốc đúng giờ) theo giờ cố định, đặt lịch ngay trên máy (ADR-2, quyết định 12 đến 16): chạy không cần mạng, không
 * phụ thuộc FCM hay APNs. Lịch trên máy là bản sao có hạn dùng của kế hoạch; `dongBoNhacGioAsync` tính lại toàn bộ rồi thêm,
 * sửa, hủy cho khớp, nên chạy bao nhiêu lần cũng không nhân đôi.
 */

export type LoaiNhac = 'nhac_an' | 'nhac_tap' | 'nhac_can_nang' | 'nhac_anh_co_the';
export type MocNhac = 'truoc15' | 'dung_luc';

/** Một sự kiện có giờ giấc cần nhắc, theo giờ của máy. */
export interface SuKienNhac {
  loai: LoaiNhac;
  /** Mã ổn định của sự kiện (ví dụ `{loTrinhId}:tap-1`), cùng ngày thì hai lần đồng bộ ra cùng identifier. */
  maSuKien: string;
  /** `yyyy-MM-dd`. */
  ngay: string;
  /** `HH:mm`. */
  gio: string;
  /** Lộ trình và nhiệm vụ của lịch, để bấm vào nhắc mở đúng màn check-in. */
  loTrinhId?: string;
  nhiemVuId?: string;
}

export interface NhacCanDat {
  identifier: string;
  loai: LoaiNhac;
  moc: MocNhac;
  luc: Date;
  tieuDe: string;
  noiDung: string;
  loTrinhId?: string;
  nhiemVuId?: string;
}

/** Quyết định 13: hai mốc cố định, người dùng không chỉnh. */
export const PHUT_NHAC_TRUOC = 15;
/** Quyết định 15: iOS giới hạn khoảng 64 lịch đang chờ, mỗi sự kiện tốn hai; đặt tối đa khoảng 50 nhắc gần nhất. */
export const SO_NHAC_TOI_DA = 50;
export const SO_NGAY_TOI_DA = 14;

const TIEN_TO = ['nhac_an:', 'nhac_tap:', 'nhac_can_nang:', 'nhac_anh_co_the:'];
// Nội dung trung tính (không tên bài tập, món ăn, giờ) vì thông báo hiện cả trên màn hình khóa.
const NOI_DUNG: Record<LoaiNhac, string> = {
  nhac_tap: 'Mở GymBase để xem buổi tập và check-in.',
  nhac_an: 'Mở GymBase để xem bữa ăn và check-in.',
  nhac_can_nang: 'Mở GymBase để ghi cân nặng.',
  nhac_anh_co_the: 'Mở GymBase để chụp ảnh cơ thể.',
};
const TIEU_DE: Record<LoaiNhac, Record<MocNhac, string>> = {
  nhac_tap: { truoc15: 'Còn 15 phút nữa đến giờ tập', dung_luc: 'Đến giờ tập' },
  nhac_an: { truoc15: 'Còn 15 phút nữa đến giờ ăn', dung_luc: 'Đến giờ ăn' },
  // Cân nặng và ảnh cơ thể mở cả ngày, không có khung giờ gấp: chỉ nhắc đúng giờ dự kiến, không có mốc trước 15 phút.
  nhac_can_nang: { truoc15: 'Sắp đến lúc cân', dung_luc: 'Đến lúc ghi cân nặng' },
  nhac_anh_co_the: { truoc15: 'Sắp đến lúc chụp ảnh', dung_luc: 'Đến lúc chụp ảnh cơ thể' },
};

const CHI_NHAC_DUNG_LUC: readonly LoaiNhac[] = ['nhac_can_nang', 'nhac_anh_co_the'];

const laNhacCuaMinh = (identifier: string) => TIEN_TO.some((t) => identifier.startsWith(t));

/**
 * Khóa đặt lịch. Đăng xuất thì khóa lại và hủy hết nhắc; lần đồng bộ đang chạy dở (đã đọc dữ liệu của tài khoản cũ) kiểm tra
 * khóa trước mỗi lần đặt nên không đặt lại nhắc sau khi đã hủy. `phien` tăng mỗi lần khóa để lần đồng bộ của phiên trước,
 * dù khóa đã mở lại khi đăng nhập tài khoản khác, vẫn bị bỏ.
 */
let daKhoa = false;
let phien = 0;

/** Cho đặt lịch lại; gọi khi nhóm đã đăng nhập dựng lên (`NhacGioSync` mount). */
export function moKhoaNhacGio(): void {
  daKhoa = false;
}

/** Đọc `yyyy-MM-dd` và `HH:mm` thành giờ địa phương; sai định dạng hoặc ngày giờ không tồn tại thì `null`. */
function docThoiDiem(ngay: string, gio: string): Date | null {
  const n = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ngay);
  const g = /^(\d{2}):(\d{2})$/.exec(gio);
  if (!n || !g) return null;
  const [nam, thang, ngayTrongThang, gioSo, phut] = [n[1], n[2], n[3], g[1], g[2]].map(Number) as [
    number,
    number,
    number,
    number,
    number,
  ];
  const ketQua = new Date(nam, thang - 1, ngayTrongThang, gioSo, phut, 0, 0);
  const dung =
    ketQua.getFullYear() === nam &&
    ketQua.getMonth() === thang - 1 &&
    ketQua.getDate() === ngayTrongThang &&
    gioSo < 24 &&
    phut < 60;
  return dung ? ketQua : null;
}

/**
 * Các nhắc cần có trên máy: hai mốc cho mỗi sự kiện, bỏ mốc đã qua, chỉ trong `soNgayToiDa` ngày tới, và tối đa
 * `soNhacToiDa` nhắc gần nhất. Nội dung trung tính (không ghi giờ hay bài tập): nhắc hiện trên màn hình khóa.
 */
export function tinhLichNhac(
  suKien: readonly SuKienNhac[],
  now: Date,
  { soNgayToiDa = SO_NGAY_TOI_DA, soNhacToiDa = SO_NHAC_TOI_DA } = {},
): NhacCanDat[] {
  const gioiHan = now.getTime() + soNgayToiDa * 24 * 60 * 60 * 1000;
  const theoIdentifier = new Map<string, NhacCanDat>();

  for (const sk of suKien) {
    const batDau = docThoiDiem(sk.ngay, sk.gio);
    if (!batDau) continue;
    const moc: [MocNhac, Date][] = [['dung_luc', batDau]];
    if (!CHI_NHAC_DUNG_LUC.includes(sk.loai)) {
      moc.unshift(['truoc15', new Date(batDau.getTime() - PHUT_NHAC_TRUOC * 60 * 1000)]);
    }
    for (const [ten, luc] of moc) {
      if (luc.getTime() <= now.getTime() || luc.getTime() > gioiHan) continue;
      const identifier = `${sk.loai}:${sk.maSuKien}:${sk.ngay}:${ten}`;
      theoIdentifier.set(identifier, {
        identifier,
        loai: sk.loai,
        moc: ten,
        luc,
        tieuDe: TIEU_DE[sk.loai][ten],
        noiDung: NOI_DUNG[sk.loai],
        loTrinhId: sk.loTrinhId,
        nhiemVuId: sk.nhiemVuId,
      });
    }
  }

  return [...theoIdentifier.values()]
    .sort((a, b) => a.luc.getTime() - b.luc.getTime() || a.identifier.localeCompare(b.identifier))
    .slice(0, soNhacToiDa);
}

/** Nhắc có ghi đúng chủ không; không truyền `nguoiDungId` thì không kiểm tra. */
const dungChu = (r: ScheduledNotification, nguoiDungId: string | undefined) =>
  nguoiDungId === undefined || r.content.data?.nguoi_dung_id === nguoiDungId;

export interface KetQuaDongBoNhac {
  them: number;
  doi: number;
  huy: number;
  giuNguyen: number;
  loi: number;
}

/**
 * Đồng bộ lịch nhắc trên máy với `suKien`: thêm nhắc còn thiếu, đặt lại nhắc đổi giờ (cùng identifier nên thay thế), hủy nhắc
 * không còn cần (sự kiện bị hủy, đã xong, hoặc đã hết hạn). Chỉ chạm vào nhắc có tiền tố của mình. Lỗi ở một nhắc được đếm và
 * bỏ qua để các nhắc còn lại vẫn được đặt.
 */
export async function dongBoNhacGioAsync(
  suKien: readonly SuKienNhac[],
  {
    adapter = layNotificationAdapter(),
    now = new Date(),
    nguoiDungId,
  }: { adapter?: NotificationAdapter | null; now?: Date; nguoiDungId?: string } = {},
): Promise<KetQuaDongBoNhac> {
  const ketQua: KetQuaDongBoNhac = { them: 0, doi: 0, huy: 0, giuNguyen: 0, loi: 0 };
  if (!adapter || daKhoa) return ketQua;
  const phienLucDau = phien;
  const conHieuLuc = () => !daKhoa && phien === phienLucDau;

  const canCo = tinhLichNhac(suKien, now);
  const canCoTheoId = new Map(canCo.map((n) => [n.identifier, n]));
  const daLap = (await adapter.getAllScheduledNotificationsAsync()).filter((r) =>
    laNhacCuaMinh(r.identifier),
  );
  const daLapTheoId = new Map(daLap.map((r) => [r.identifier, r]));

  for (const r of daLap) {
    if (!conHieuLuc()) return ketQua;
    // Nhắc của tài khoản khác (hoặc đặt từ bản chưa ghi chủ) thì hủy dù sự kiện có trùng mã.
    if (canCoTheoId.has(r.identifier) && dungChu(r, nguoiDungId)) continue;
    try {
      await adapter.cancelScheduledNotificationAsync(r.identifier);
      ketQua.huy++;
    } catch {
      ketQua.loi++;
    }
  }

  for (const nhac of canCo) {
    if (!conHieuLuc()) return ketQua;
    const hienCo = daLapTheoId.get(nhac.identifier);
    const kenh = idKenhAndroid(nhac.loai);
    // Nhắc đặt từ bản cũ chưa mang mã nhiệm vụ thì đặt lại để bấm vào mở đúng màn; đặt vào kênh đã bị xóa cũng vậy.
    if (
      hienCo &&
      dungChu(hienCo, nguoiDungId) &&
      hienCo.content.data?.luc === nhac.luc.getTime() &&
      hienCo.content.data?.nhiem_vu_id === nhac.nhiemVuId &&
      hienCo.content.data?.kenh === kenh
    ) {
      ketQua.giuNguyen++;
      continue;
    }
    try {
      await adapter.scheduleNotificationAsync({
        identifier: nhac.identifier,
        content: {
          title: nhac.tieuDe,
          body: nhac.noiDung,
          data: {
            loai_thong_bao: nhac.loai,
            luc: nhac.luc.getTime(),
            lo_trinh_id: nhac.loTrinhId,
            nhiem_vu_id: nhac.nhiemVuId,
            nguoi_dung_id: nguoiDungId,
            kenh,
          },
        },
        trigger: { type: 'date', date: nhac.luc, channelId: kenh },
      });
      // Khóa vừa đóng trong lúc đang đặt: hủy ngay nhắc vừa lọt vào.
      if (!conHieuLuc()) {
        await adapter.cancelScheduledNotificationAsync(nhac.identifier).catch(() => undefined);
        return ketQua;
      }
      if (hienCo) ketQua.doi++;
      else ketQua.them++;
    } catch {
      ketQua.loi++;
    }
  }

  return ketQua;
}

/**
 * Chỉ để thử: đặt ngay một nhắc tập trên máy sau `giay` giây, đi qua đúng đường (kênh, quyền, lịch hệ thống) như nhắc thật. Mang tiền tố
 * riêng nên đồng bộ không dọn nó. Trả identifier, hoặc `null` khi không có adapter.
 */
// TODO(THONGBAO): bỏ cùng nút thử ở màn thông báo khi đã thử xong nhắc giờ trên máy thật.
export async function datNhacThuAsync(
  giay: number,
  {
    adapter = layNotificationAdapter(),
    now = new Date(),
  }: { adapter?: NotificationAdapter | null; now?: Date } = {},
): Promise<string | null> {
  if (!adapter) return null;
  const identifier = `nhac_thu:${now.getTime()}`;
  await adapter.scheduleNotificationAsync({
    identifier,
    content: {
      title: TIEU_DE.nhac_tap.dung_luc,
      body: NOI_DUNG.nhac_tap,
      data: { loai_thong_bao: 'nhac_tap' },
    },
    trigger: {
      type: 'date',
      date: new Date(now.getTime() + giay * 1000),
      channelId: idKenhAndroid('nhac_tap'),
    },
  });
  return identifier;
}

export interface ChanDoanNhac {
  quyenThongBao: boolean;
  /** Android 12 trở lên: có được đặt báo thức chính xác không. `null` khi nền tảng không có khái niệm này hoặc không đọc được. */
  baoThucChinhXac: boolean | null;
  /** Mọi thông báo đang chờ trên máy (kể cả nhắc thử). */
  soDangCho: number;
  /** Trong đó là nhắc ăn, nhắc tập theo kế hoạch. */
  soNhacCuaKeHoach: number;
}

/**
 * Tình trạng nhắc trên máy, để biết vì sao nhắc không tới: thiếu quyền thông báo, thiếu quyền báo thức chính xác (nhắc có thể
 * trễ vài phút khi máy ngủ sâu), hay chưa có nhắc nào được đặt. Trả `null` khi không có adapter.
 */
// TODO(THONGBAO): chỉ dùng ở màn dev; bỏ khi đã thử xong nhắc giờ trên máy thật.
export async function chanDoanNhacGioAsync(
  adapter: NotificationAdapter | null = layNotificationAdapter(),
): Promise<ChanDoanNhac | null> {
  if (!adapter) return null;
  const [quyen, daLap] = await Promise.all([
    adapter.getPermissionsAsync(),
    adapter.getAllScheduledNotificationsAsync(),
  ]);
  let baoThucChinhXac: boolean | null = null;
  try {
    baoThucChinhXac = adapter.getExactAlarmPermissionsAsync
      ? (await adapter.getExactAlarmPermissionsAsync()).granted
      : null;
  } catch {
    baoThucChinhXac = null;
  }
  return {
    quyenThongBao: quyen.granted,
    baoThucChinhXac,
    soDangCho: daLap.length,
    soNhacCuaKeHoach: daLap.filter((r) => laNhacCuaMinh(r.identifier)).length,
  };
}

/**
 * Mở màn cài đặt hệ thống để cấp quyền báo thức chính xác (Android 12 trở lên; từ Android 14 mặc định bị từ chối). Trả kết quả,
 * hoặc `null` khi nền tảng không hỗ trợ.
 */
export async function xinBaoThucChinhXacAsync(
  adapter: NotificationAdapter | null = layNotificationAdapter(),
): Promise<boolean | null> {
  if (!adapter?.requestExactAlarmPermissionsAsync) return null;
  try {
    return (await adapter.requestExactAlarmPermissionsAsync()).granted;
  } catch {
    return null;
  }
}

/**
 * Hủy mọi nhắc của mình và khóa đặt lịch, dùng khi đăng xuất để máy dùng chung không nhắc theo lịch của người trước. Khóa
 * trước rồi mới hủy nên lần đồng bộ đang chạy dở không đặt lại được. Một nhắc hủy lỗi không chặn các nhắc còn lại.
 */
export async function huyTatCaNhacGioAsync(
  adapter: NotificationAdapter | null = layNotificationAdapter(),
): Promise<void> {
  daKhoa = true;
  phien++;
  if (!adapter) return;
  let loi: unknown;
  for (const r of await adapter.getAllScheduledNotificationsAsync()) {
    if (!laNhacCuaMinh(r.identifier)) continue;
    try {
      await adapter.cancelScheduledNotificationAsync(r.identifier);
    } catch (e) {
      loi = e;
    }
  }
  if (loi) throw loi;
}

/**
 * Hủy nhắc không thuộc `nguoiDungId` (của tài khoản trước trên máy, hoặc đặt từ bản chưa ghi chủ). Gọi khi vào app và khi đổi
 * tài khoản, trước cả lúc lịch mới tải xong, vì chưa tải được lịch thì đồng bộ giữ nguyên nhắc cũ.
 */
export async function huyNhacCuaNguoiKhacAsync(
  nguoiDungId: string,
  adapter: NotificationAdapter | null = layNotificationAdapter(),
): Promise<void> {
  if (!adapter) return;
  const phienLucDau = phien;
  for (const r of await adapter.getAllScheduledNotificationsAsync()) {
    if (daKhoa || phien !== phienLucDau) return;
    if (laNhacCuaMinh(r.identifier) && !dungChu(r, nguoiDungId)) {
      await adapter.cancelScheduledNotificationAsync(r.identifier).catch(() => undefined);
    }
  }
}
