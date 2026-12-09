import { QueryClient } from '@tanstack/react-query';
import { tinNhanApi } from '../src/features/tin-nhan/api/tin-nhan-api';
import {
  apDaDoc,
  apTinNhanMoi,
  apTinNhanThayDoi,
  datHoiThoaiDangMo,
  taiBuHoiThoai,
  tinNhanKeys,
  xoaMocTaiBu,
} from '../src/features/tin-nhan/logic/dong-bo-cache';
import type { CuocTroChuyen, TinNhan } from '../src/features/tin-nhan/types';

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
  client.setQueryData(tinNhanKeys.hoiThoais('chinh'), [hoiThoai()]);
  return client;
}
const tinTrongCache = (c: QueryClient) => c.getQueryData<TinNhan[]>(tinNhanKeys.tinNhans('c1'))!;
const hoiThoaiTrongCache = (c: QueryClient) =>
  c.getQueryData<CuocTroChuyen[]>(tinNhanKeys.hoiThoais('chinh'))![0]!;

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
