import { HttpError, HubConnectionBuilder, LogLevel } from '@microsoft/signalr';

/** Phần của `HubConnection` mà bộ quản lý dùng; test thay bằng bản giả. */
export interface HubLike {
  start(): Promise<void>;
  stop(): Promise<void>;
  on(suKien: string, xuLy: (duLieu: unknown) => void): void;
  onclose(xuLy: (loi?: Error) => void): void;
}

export type TaoHub = (url: string, layToken: () => Promise<string>) => HubLike;

export const HEARTBEAT_MS = 15_000;
export const TIMEOUT_MS = 30_000;
const NEN_MS = 1_000;
const TRAN_MS = 30_000;

/** Chờ lần nối thứ `lan` (từ 0): nhân đôi từ 1 giây tới trần 30 giây, rồi lấy ngẫu nhiên nửa sau để các máy không nối cùng lúc. */
export function doiTruocKhiNoiLai(lan: number, ngauNhien: () => number = Math.random): number {
  const tran = Math.min(TRAN_MS, NEN_MS * 2 ** Math.min(lan, 10));
  return Math.round(tran / 2 + (tran / 2) * ngauNhien());
}

export const taoHubSignalR: TaoHub = (url, layToken) => {
  const ketNoi = new HubConnectionBuilder()
    .withUrl(url, { accessTokenFactory: layToken })
    .configureLogging(LogLevel.None)
    .build();
  // Heartbeat 15 giây, timeout 30 giây khớp server (docs/architecture/nhan-tin-goi-dien.md, 2.7).
  ketNoi.keepAliveIntervalInMilliseconds = HEARTBEAT_MS;
  ketNoi.serverTimeoutInMilliseconds = TIMEOUT_MS;
  return ketNoi;
};

/**
 * Server từ chối vì token. Hỏng ngay ở bước bắt tay (negotiate) thì signalr bọc lại thành lỗi khác, không còn `statusCode`,
 * chỉ còn mã trong câu lỗi.
 */
function laHetHanToken(loi: unknown): boolean {
  if (loi instanceof HttpError) return loi.statusCode === 401;
  return (
    loi instanceof Error &&
    (loi as { errorType?: unknown }).errorType === 'FailedToNegotiateWithServerError' &&
    loi.message.includes("Status code '401'")
  );
}

type Deps = {
  url: string;
  /** Access token hiện có (có thể sắp hết hạn). */
  layToken(): Promise<string | null | undefined>;
  /** Xin token mới (đổi refresh token); trả `null` khi phiên đã hết. */
  lamMoiToken(): Promise<string | null | undefined>;
  /** Sự kiện server đẩy xuống, theo tên. */
  suKien: Record<string, (duLieu: unknown) => void>;
  /** Gọi sau mỗi lần nối được (lần đầu và các lần nối lại): nơi tải bù. */
  khiDaNoi(): void;
  taoHub?: TaoHub;
  ngauNhien?(): number;
  henGio?: typeof setTimeout;
  huyHen?: typeof clearTimeout;
};

/**
 * Giữ một kết nối hub: tự nối lại với thời gian chờ tăng dần có ngẫu nhiên, lấy token mới khi server từ chối (401,
 * kể cả khi server đóng vì token hết hạn). `dung()` đóng hẳn (app chuyển nền, đăng xuất); `batDau()` nối lại.
 */
export function taoKetNoiRealtime(deps: Deps) {
  const {
    url,
    layToken,
    lamMoiToken,
    suKien,
    khiDaNoi,
    taoHub = taoHubSignalR,
    ngauNhien = Math.random,
    henGio = setTimeout,
    huyHen = clearTimeout,
  } = deps;

  let hub: HubLike | undefined;
  let chay = false;
  let lanThu = 0;
  let hen: ReturnType<typeof setTimeout> | undefined;
  let dungToken: string | null | undefined;
  // Mỗi lần batDau/dung đổi thế hệ: kết quả của kết nối cũ đến muộn thì bỏ.
  let theHe = 0;

  const lenLich = (ms: number, the: number) => {
    huyHen(hen);
    hen = henGio(() => void noi(the), ms);
  };

  async function noi(the: number) {
    if (!chay || the !== theHe) return;
    const tokenMoi = dungToken;
    dungToken = undefined;
    const ketNoi = taoHub(url, async () => tokenMoi ?? (await layToken()) ?? '');
    for (const [ten, xuLy] of Object.entries(suKien)) ketNoi.on(ten, xuLy);
    ketNoi.onclose(() => {
      if (!chay || the !== theHe) return;
      hub = undefined;
      lenLich(doiTruocKhiNoiLai(lanThu++, ngauNhien), the);
    });
    hub = ketNoi;
    try {
      await ketNoi.start();
      if (!chay || the !== theHe) {
        void ketNoi.stop();
        return;
      }
      lanThu = 0;
      khiDaNoi();
    } catch (loi) {
      if (!chay || the !== theHe) return;
      hub = undefined;
      if (laHetHanToken(loi)) {
        // Token hết hạn: lấy token mới rồi nối ngay; không lấy được thì chờ như lỗi thường.
        try {
          dungToken = await lamMoiToken();
        } catch {
          dungToken = undefined;
        }
        if (dungToken) {
          lenLich(0, the);
          return;
        }
      }
      lenLich(doiTruocKhiNoiLai(lanThu++, ngauNhien), the);
    }
  }

  return {
    batDau() {
      if (chay) return;
      chay = true;
      lanThu = 0;
      void noi(++theHe);
    },
    dung() {
      if (!chay) return;
      chay = false;
      theHe++;
      huyHen(hen);
      const dong = hub;
      hub = undefined;
      void dong?.stop();
    },
    get dangChay() {
      return chay;
    },
  };
}
