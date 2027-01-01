import { type InfiniteData, QueryClient } from '@tanstack/react-query';
import { tinNhanApi } from '../src/features/tin-nhan/api/tin-nhan-api';
import {
  apDaDoc,
  apHoiThoaiThayDoi,
  apTatThongBao,
  apTinDaGui,
  apTinNhanMoi,
  apTinNhanThayDoi,
  datHoiThoaiDangMo,
  taiBuHoiThoai,
  tinNhanKeys,
  xoaMocTaiBu,
} from '../src/features/tin-nhan/logic/dong-bo-cache';
import type { CuocTroChuyen, ThanhVienNhom, TinNhan } from '../src/features/tin-nhan/types';

jest.mock('../src/features/tin-nhan/api/tin-nhan-api', () => ({
  tinNhanApi: { layTinNhan: jest.fn(), taiBu: jest.fn() },
}));
const api = tinNhanApi as unknown as { layTinNhan: jest.Mock; taiBu: jest.Mock };

const tin = (n: number, khac: Partial<TinNhan> = {}): TinNhan => ({
  id: `t${n}`,
  cuoc_tro_chuyen_id: 'c1',
  nguoi_gui_id: 'u2',
  loai_tin_nhan: 'van_ban',
  noi_dung: `tin ${n}`,
  ngay_gui: '2026-12-09T08:00:00Z',
  la_cua_toi: false,
  thu_tu: n,
  thu_tu_thay_doi: n,
  da_xoa: false,
  ...khac,
});

const hoiThoai = (khac: Partial<CuocTroChuyen> = {}): CuocTroChuyen => ({
  id: 'c1',
  trang_thai_hoi_thoai: 'da_chap_nhan',
  la_nguoi_khoi_tao: true,
  doi_phuong_id: 'u2',
  doi_phuong_ten: 'PT',
  doi_phuong_username: null,
  doi_phuong_vai_tro: 'pt',
  doi_phuong_anh_id: null,
  tin_nhan_cuoi: 'tin 2',
  ngay_cap_nhat: '2026-12-09T08:00:00Z',
  so_chua_doc: 0,
  bi_chan: false,
  la_ban_be: true,
  thu_tu_cuoi: 2,
  doi_phuong_doc_den: null,
  tat_thong_bao: false,
  ...khac,
});

function taoClient() {
  const client = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
  client.setQueryData(tinNhanKeys.tinNhans('c1'), [tin(1), tin(2)]);
  client.setQueryData(tinNhanKeys.hoiThoais('chinh'), { pages: [[hoiThoai()]], pageParams: [undefined] });
  return client;
}
const tinTrongCache = (c: QueryClient) => c.getQueryData<TinNhan[]>(tinNhanKeys.tinNhans('c1'))!;
const hoiThoaiTrongCache = (c: QueryClient) =>
  c.getQueryData<InfiniteData<CuocTroChuyen[]>>(tinNhanKeys.hoiThoais('chinh'))!.pages[0]![0]!;

beforeEach(() => {
  jest.resetAllMocks();
  datHoiThoaiDangMo(null);
  xoaMocTaiBu();
});

describe('sự kiện TinNhanMoi', () => {
  it('số liền kề thì chèn ngay, cộng chưa đọc, cập nhật dòng xem trước', () => {
    const c = taoClient();
    apTinNhanMoi(c, tin(3));
    expect(tinTrongCache(c).map((t) => t.thu_tu)).toEqual([1, 2, 3]);
    expect(hoiThoaiTrongCache(c)).toMatchObject({ so_chua_doc: 1, thu_tu_cuoi: 3, tin_nhan_cuoi: 'tin 3' });
    expect(api.taiBu).not.toHaveBeenCalled();
  });

  it('sự kiện đến trùng không cộng chưa đọc hai lần', () => {
    const c = taoClient();
    apTinNhanMoi(c, tin(3));
    apTinNhanMoi(c, tin(3));
    expect(hoiThoaiTrongCache(c).so_chua_doc).toBe(1);
    expect(tinTrongCache(c)).toHaveLength(3);
  });

  it('đang mở đúng hội thoại thì không cộng chưa đọc', () => {
    const c = taoClient();
    datHoiThoaiDangMo('c1');
    apTinNhanMoi(c, tin(3));
    expect(hoiThoaiTrongCache(c).so_chua_doc).toBe(0);
  });

  it('nhảy số thì tải bù các tin còn thiếu', async () => {
    const c = taoClient();
    api.taiBu.mockResolvedValue({ tin_nhan: [tin(3), tin(4), tin(5)], con_nua: false });
    apTinNhanMoi(c, tin(5));
    await new Promise((r) => setTimeout(r, 0));
    expect(api.taiBu).toHaveBeenCalledWith('c1', 2);
    expect(tinTrongCache(c).map((t) => t.thu_tu)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe('sự kiện TinNhanThayDoi', () => {
  it('thu hồi thì thay nội dung bằng trạng thái đã thu hồi', () => {
    const c = taoClient();
    apTinNhanThayDoi(c, { id: 't2', cuoc_tro_chuyen_id: 'c1', thu_tu_thay_doi: 3 });
    expect(tinTrongCache(c)[1]).toMatchObject({ da_xoa: true, noi_dung: null });
  });
});

describe('sự kiện DaDoc', () => {
  it('mốc đã xem chỉ tiến lên', () => {
    const c = taoClient();
    apDaDoc(c, { cuoc_tro_chuyen_id: 'c1', tai_khoan_id: 'u2', ngay_doc_den: '2026-12-09T09:00:00Z' });
    apDaDoc(c, { cuoc_tro_chuyen_id: 'c1', tai_khoan_id: 'u2', ngay_doc_den: '2026-12-09T08:30:00Z' });
    expect(hoiThoaiTrongCache(c).doi_phuong_doc_den).toBe('2026-12-09T09:00:00Z');
  });
});

describe('taiBuHoiThoai', () => {
  it('chưa có cache thì lấy trang mới nhất', async () => {
    const c = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    api.layTinNhan.mockResolvedValue([tin(1), tin(2)]);
    const ds = await taiBuHoiThoai(c, 'c1');
    expect(ds).toHaveLength(2);
  });

  it('lặp qua các trang tới hết và dùng chung một lần tải', async () => {
    const c = taoClient();
    api.taiBu
      .mockResolvedValueOnce({ tin_nhan: [tin(3)], con_nua: true })
      .mockResolvedValueOnce({ tin_nhan: [tin(4)], con_nua: false });
    const [a, b] = await Promise.all([taiBuHoiThoai(c, 'c1'), taiBuHoiThoai(c, 'c1')]);
    expect(a).toBe(b);
    expect(api.taiBu).toHaveBeenNthCalledWith(1, 'c1', 2);
    expect(api.taiBu).toHaveBeenNthCalledWith(2, 'c1', 3);
    expect(api.taiBu).toHaveBeenCalledTimes(2);
  });
});

describe('thu hồi tin cũ ngoài cửa sổ đã tải', () => {
  it('không chèn tin cũ vào danh sách và không tải bù lặp lại', async () => {
    const c = new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } });
    c.setQueryData(tinNhanKeys.tinNhans('c9'), [
      tin(10, { cuoc_tro_chuyen_id: 'c9' }),
      tin(11, { cuoc_tro_chuyen_id: 'c9' }),
    ]);
    api.taiBu.mockResolvedValue({
      tin_nhan: [tin(2, { cuoc_tro_chuyen_id: 'c9', da_xoa: true, noi_dung: null, thu_tu_thay_doi: 12 })],
      con_nua: false,
    });
    const ds = await taiBuHoiThoai(c, 'c9');
    expect(ds.map((t) => t.thu_tu)).toEqual([10, 11]);
    await taiBuHoiThoai(c, 'c9');
    expect(api.taiBu).toHaveBeenLastCalledWith('c9', 12);
  });
});

describe('Nhóm chat', () => {
  const thanhVien = (id: string, docDen: string | null): ThanhVienNhom => ({
    tai_khoan_id: id,
    ten_hien_thi: id,
    anh_dai_dien_tep_tin_id: null,
    la_toi: id === 'me',
    la_pt: id === 'pt',
    ngay_doc_den: docDen,
  });
  const nhom = () =>
    hoiThoai({
      loai_cuoc_tro_chuyen: 'nhom',
      doi_phuong_id: null,
      doi_phuong_ten: null,
      doi_phuong_vai_tro: null,
      ten_nhom: 'Nhóm A',
      so_thanh_vien: 3,
    });
  const taoNhom = () => {
    const c = taoClient();
    c.setQueryData(tinNhanKeys.hoiThoais('chinh'), { pages: [[nhom()]], pageParams: [undefined] });
    c.setQueryData(tinNhanKeys.hoiThoai('c1'), nhom());
    c.setQueryData(tinNhanKeys.thanhViens('c1'), [
      thanhVien('pt', null),
      thanhVien('me', null),
      thanhVien('hv', '2026-12-09T08:00:00Z'),
    ]);
    return c;
  };
  const thanhVienTrongCache = (c: QueryClient) =>
    c.getQueryData<ThanhVienNhom[]>(tinNhanKeys.thanhViens('c1'))!;

  it('DaDoc cập nhật mốc của đúng thành viên, chỉ tiến lên, không đụng doi_phuong_doc_den', () => {
    const c = taoNhom();
    apDaDoc(c, { cuoc_tro_chuyen_id: 'c1', tai_khoan_id: 'pt', ngay_doc_den: '2026-12-09T09:00:00Z' });
    apDaDoc(c, { cuoc_tro_chuyen_id: 'c1', tai_khoan_id: 'pt', ngay_doc_den: '2026-12-09T08:30:00Z' });
    expect(thanhVienTrongCache(c).find((t) => t.tai_khoan_id === 'pt')!.ngay_doc_den).toBe('2026-12-09T09:00:00Z');
    expect(thanhVienTrongCache(c).find((t) => t.tai_khoan_id === 'me')!.ngay_doc_den).toBeNull();
    expect(hoiThoaiTrongCache(c).doi_phuong_doc_den).toBeNull();
  });

  it('HoiThoaiThayDoi làm mới hội thoại và danh sách thành viên', () => {
    const c = taoNhom();
    apHoiThoaiThayDoi(c, { cuoc_tro_chuyen_id: 'c1', loai_thay_doi: 'thanh_vien' });
    expect(c.getQueryState(tinNhanKeys.thanhViens('c1'))!.isInvalidated).toBe(true);
    expect(c.getQueryState(tinNhanKeys.hoiThoai('c1'))!.isInvalidated).toBe(true);
    expect(c.getQueryState(tinNhanKeys.hoiThoais('chinh'))!.isInvalidated).toBe(true);
  });

  it('hội thoại ở trang sau có tin mới thì nhảy lên đầu, giữ nguyên cỡ các trang', () => {
    const c = taoClient();
    const h = (id: string, gio: number) => ({ ...hoiThoai(), id, ngay_cap_nhat: `2026-12-09T0${gio}:00:00Z` });
    c.setQueryData(tinNhanKeys.hoiThoais('chinh'), {
      pages: [[h('a', 5), h('b', 4)], [h('c1', 3)]],
      pageParams: [undefined, h('b', 4)],
    });
    apTinNhanMoi(c, { ...tin(3), ngay_gui: '2026-12-09T09:00:00Z' });
    const trang = c.getQueryData<InfiniteData<CuocTroChuyen[]>>(tinNhanKeys.hoiThoais('chinh'))!.pages;
    expect(trang.map((ds) => ds.map((x) => x.id))).toEqual([['c1', 'a'], ['b']]);
  });

  it('tắt chuông áp ngay vào danh sách và chi tiết', () => {
    const c = taoNhom();
    apTatThongBao(c, 'c1', true);
    expect(hoiThoaiTrongCache(c).tat_thong_bao).toBe(true);
    expect(c.getQueryData<CuocTroChuyen>(tinNhanKeys.hoiThoai('c1'))!.tat_thong_bao).toBe(true);
    apTatThongBao(c, 'c1', false);
    expect(hoiThoaiTrongCache(c).tat_thong_bao).toBe(false);
  });
});

describe('lỡ sự kiện rồi mình gửi tin', () => {
  const tren = (client: QueryClient) =>
    client.getQueryData<TinNhan[]>(tinNhanKeys.tinNhans('c1'))!.map((t) => t.thu_tu);
  const server = [1, 2, 3, 4, 5].map((n) => tin(n, { la_cua_toi: n === 5 }));

  beforeEach(() => {
    xoaMocTaiBu();
    api.layTinNhan.mockReset();
    api.taiBu.mockReset();
    api.taiBu.mockImplementation(async (_id: string, sau: number) => ({
      tin_nhan: server.filter((t) => t.thu_tu_thay_doi > sau),
      con_nua: false,
    }));
  });

  it('tin của người kia ở giữa được lấy bù', async () => {
    const client = new QueryClient();
    client.setQueryData(tinNhanKeys.tinNhans('c1'), server.slice(0, 2));

    apTinDaGui(client, server[4]!);
    expect(tren(client)).toEqual([1, 2, 5]);
    await taiBuHoiThoai(client, 'c1');

    expect(tren(client)).toEqual([1, 2, 3, 4, 5]);
  });

  it('lần lấy bù đầu lỗi mạng thì lần sau vẫn lấy từ chỗ thủng', async () => {
    const client = new QueryClient();
    client.setQueryData(tinNhanKeys.tinNhans('c1'), server.slice(0, 2));
    api.taiBu.mockRejectedValueOnce(new Error('Network Error'));

    apTinDaGui(client, server[4]!);
    await taiBuHoiThoai(client, 'c1').catch(() => undefined);
    await taiBuHoiThoai(client, 'c1');

    expect(tren(client)).toEqual([1, 2, 3, 4, 5]);
  });

  it('hội thoại đang mở chưa có tin: tin đầu tiên của người khác hiện ra', async () => {
    const client = new QueryClient();
    client.setQueryData(tinNhanKeys.tinNhans('c1'), []);
    api.layTinNhan.mockResolvedValue([tin(1)]);

    apTinNhanMoi(client, tin(1));
    await taiBuHoiThoai(client, 'c1');

    expect(tren(client)).toEqual([1]);
  });
});
