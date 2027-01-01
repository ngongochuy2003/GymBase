import { HttpError } from '@microsoft/signalr';
import {
  doiTruocKhiNoiLai,
  taoKetNoiRealtime,
  type HubLike,
} from '../src/core/realtime/ket-noi-realtime';

type HubGia = HubLike & {
  token: () => Promise<string>;
  dong: () => void;
  phat: (ten: string, duLieu: unknown) => void;
  start: jest.Mock;
  stop: jest.Mock;
};

function taoMoi(ketQuaStart: (Error | null)[] = []) {
  const hubs: HubGia[] = [];
  const taoHub = jest.fn((_url: string, token: () => Promise<string>) => {
    let dongCb: (l?: Error) => void = () => {};
    const xuLy = new Map<string, (d: unknown) => void>();
    const hub: HubGia = {
      token,
      start: jest.fn(async () => {
        const loi = ketQuaStart.shift();
        if (loi) throw loi;
      }),
      stop: jest.fn(async () => {}),
      on: (ten, cb) => xuLy.set(ten, cb),
      onclose: (cb) => (dongCb = cb),
      dong: () => dongCb(),
      phat: (ten, d) => xuLy.get(ten)?.(d),
    };
    hubs.push(hub);
    return hub;
  });
  const hen: { ms: number; fn: () => void }[] = [];
  const henGio = ((fn: () => void, ms: number) => {
    hen.push({ ms, fn });
    return hen.length as unknown as ReturnType<typeof setTimeout>;
  }) as unknown as typeof setTimeout;
  const khiDaNoi = jest.fn();
  const lamMoiToken = jest.fn(async () => 'token-moi');
  const kn = taoKetNoiRealtime({
    url: 'http://x/hubs/realtime',
    layToken: async () => 'token-cu',
    lamMoiToken,
    suKien: { TinNhanMoi: jest.fn() },
    khiDaNoi,
    taoHub,
    ngauNhien: () => 0.5,
    henGio,
    huyHen: (() => {}) as typeof clearTimeout,
  });
  const chayHen = async () => {
    hen.shift()?.fn();
    await Promise.resolve();
    await Promise.resolve();
  };
  return { kn, hubs, hen, khiDaNoi, lamMoiToken, chayHen, taoHub };
}

const doi = () => new Promise((r) => setTimeout(r, 0));

describe('doiTruocKhiNoiLai', () => {
  it('tăng dần, có trần 30 giây và luôn nằm trong nửa sau của mức đó', () => {
    expect(doiTruocKhiNoiLai(0, () => 0)).toBe(500);
    expect(doiTruocKhiNoiLai(0, () => 1)).toBe(1000);
    expect(doiTruocKhiNoiLai(3, () => 0)).toBe(4000);
    expect(doiTruocKhiNoiLai(20, () => 1)).toBe(30000);
  });
});

describe('kết nối realtime', () => {
  it('nối, báo đã nối để tải bù và chuyển sự kiện', async () => {
    const m = taoMoi();
    m.kn.batDau();
    await doi();
    expect(m.khiDaNoi).toHaveBeenCalledTimes(1);
    expect(await m.hubs[0]!.token()).toBe('token-cu');
  });

  it('mất kết nối thì nối lại sau một khoảng chờ rồi lại tải bù', async () => {
    const m = taoMoi();
    m.kn.batDau();
    await doi();
    m.hubs[0]!.dong();
    expect(m.hen).toHaveLength(1);
    expect(m.hen[0]!.ms).toBeGreaterThanOrEqual(500);
    await m.chayHen();
    await doi();
    expect(m.hubs).toHaveLength(2);
    expect(m.khiDaNoi).toHaveBeenCalledTimes(2);
  });

  it('lùi dần khi nối lỗi liên tiếp', async () => {
    const m = taoMoi([new Error('a'), new Error('b'), new Error('c')]);
    m.kn.batDau();
    await doi();
    const cho = [m.hen[0]!.ms];
    await m.chayHen();
    await doi();
    cho.push(m.hen[0]!.ms);
    await m.chayHen();
    await doi();
    cho.push(m.hen[0]!.ms);
    expect(cho[1]!).toBeGreaterThan(cho[0]!);
    expect(cho[2]!).toBeGreaterThan(cho[1]!);
  });

  it('401 thì lấy token mới rồi nối ngay', async () => {
    const m = taoMoi([new HttpError('hết hạn', 401)]);
    m.kn.batDau();
    await doi();
    expect(m.lamMoiToken).toHaveBeenCalled();
    expect(m.hen[0]!.ms).toBe(0);
    await m.chayHen();
    await doi();
    expect(await m.hubs[1]!.token()).toBe('token-moi');
    expect(m.khiDaNoi).toHaveBeenCalledTimes(1);
  });

  it('401 lúc bắt tay (signalr bọc lại, mất statusCode) cũng lấy token mới', async () => {
    const loi = Object.assign(
      new Error(
        "Failed to complete negotiation with the server: Error: Unauthorized: Status code '401'",
      ),
      { errorType: 'FailedToNegotiateWithServerError' },
    );
    const m = taoMoi([loi]);
    m.kn.batDau();
    await doi();
    expect(m.lamMoiToken).toHaveBeenCalled();
    expect(m.hen[0]!.ms).toBe(0);
  });

  it('lỗi bắt tay khác 401 thì không xin token', async () => {
    const loi = Object.assign(new Error("Unavailable: Status code '503'"), {
      errorType: 'FailedToNegotiateWithServerError',
    });
    const m = taoMoi([loi]);
    m.kn.batDau();
    await doi();
    expect(m.lamMoiToken).not.toHaveBeenCalled();
  });

  it('dừng thì đóng hẳn và không nối lại', async () => {
    const m = taoMoi();
    m.kn.batDau();
    await doi();
    m.kn.dung();
    expect(m.hubs[0]!.stop).toHaveBeenCalled();
    m.hubs[0]!.dong();
    expect(m.hen).toHaveLength(0);
  });

  it('dừng rồi bắt đầu lại thì nối mới và bỏ kết nối cũ đến muộn', async () => {
    const m = taoMoi();
    m.kn.batDau();
    m.kn.dung();
    m.kn.batDau();
    await doi();
    expect(m.khiDaNoi).toHaveBeenCalledTimes(1);
    expect(m.hubs.length).toBeGreaterThanOrEqual(1);
  });
});
