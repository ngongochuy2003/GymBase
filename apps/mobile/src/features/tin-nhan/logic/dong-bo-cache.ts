import type { InfiniteData, QueryClient } from '@tanstack/react-query';
import { tinNhanApi } from '../api/tin-nhan-api';
import type {
  CuocTroChuyen,
  SuKienCamXucThayDoi,
  SuKienDaDoc,
  SuKienHoiThoaiThayDoi,
  SuKienTinNhanThayDoi,
  ThanhVienNhom,
  TinNhan,
} from '../types';
import {
  apCamXuc,
  apThayDoi,
  biNhaySo,
  gopTin,
  laNhomChat,
  thuTuThayDoiCuoi,
  xemTruocTin,
} from './dong-bo-tin';

export const tinNhanKeys = {
  all: ['tin-nhan'] as const,
  hoiThoaiAll: () => [...tinNhanKeys.all, 'hoi-thoai'] as const,
  hoiThoais: (nhom: string) => [...tinNhanKeys.hoiThoaiAll(), nhom] as const,
  hoiThoai: (id: string) => [...tinNhanKeys.all, 'chi-tiet', id] as const,
  voiNguoiAll: () => [...tinNhanKeys.all, 'voi-nguoi'] as const,
  /** Hội thoại 1-1 với một người (`null` khi chưa có), để mở chat từ hồ sơ. */
  voiNguoi: (taiKhoanId: string) => [...tinNhanKeys.voiNguoiAll(), taiKhoanId] as const,
  tinNhans: (id: string) => [...tinNhanKeys.all, 'tin-nhan', id] as const,
  tepTins: (id: string) => [...tinNhanKeys.all, 'tep-tin', id] as const,
  thanhVienAll: () => [...tinNhanKeys.all, 'thanh-vien'] as const,
  thanhViens: (id: string) => [...tinNhanKeys.thanhVienAll(), id] as const,
};

export const SO_TIN_MOT_TRANG = 30;

/** Hội thoại đang mở trên màn hình: tin đến không cộng "chưa đọc" vì người dùng đang xem. */
let hoiThoaiDangMo: string | null = null;
export function datHoiThoaiDangMo(id: string | null) {
  hoiThoaiDangMo = id;
}
export function layHoiThoaiDangMo(): string | null {
  return hoiThoaiDangMo;
}
/** Màn của hội thoại `id` vừa khuất; màn chat khác có thể đã mở đè lên và nhận chỗ rồi. */
export function boHoiThoaiDangMo(id: string) {
  if (hoiThoaiDangMo === id) hoiThoaiDangMo = null;
}

/** Danh sách hội thoại có thể có thêm mục mới: tải lại, kể cả câu trả lời "chưa có hội thoại với người này". */
function lamMoiDanhSach(client: QueryClient) {
  void client.invalidateQueries({ queryKey: tinNhanKeys.hoiThoaiAll() });
  void client.invalidateQueries({ queryKey: tinNhanKeys.voiNguoiAll() });
}

const dangTaiBu = new Map<string, Promise<TinNhan[]>>();

/**
 * Mốc tải bù của từng hội thoại: số thay đổi lớn nhất đã biết. Lưu riêng vì danh sách chỉ giữ một cửa sổ tin; thu hồi
 * một tin cũ nằm ngoài cửa sổ vẫn phải đẩy mốc lên, nếu không sẽ tải bù lặp lại.
 */
const mocThayDoi = new Map<string, number>();
/**
 * Mốc ngay trước chỗ thủng: danh sách đã có một tin mới hơn (tin mình vừa gửi) nhưng còn thiếu các tin ở giữa. Còn mốc
 * này thì tải bù bắt đầu từ đây, tới khi lấy đủ (kể cả sau một lần tải bù lỗi mạng).
 */
const mocThung = new Map<string, number>();
/** Quên mốc đã nhớ (đăng xuất, hoặc test). */
export function xoaMocTaiBu() {
  mocThayDoi.clear();
  mocThung.clear();
}
function mocCua(id: string, tins: readonly TinNhan[]): number {
  return mocThung.get(id) ?? Math.max(thuTuThayDoiCuoi(tins), mocThayDoi.get(id) ?? 0);
}
function ghiNhanMoc(id: string, soThayDoi: number) {
  if (soThayDoi > (mocThayDoi.get(id) ?? 0)) mocThayDoi.set(id, soThayDoi);
}
/** Tin cũ hơn cửa sổ đang giữ không chèn vào (sẽ tạo lỗ hổng); lần cuộn lên sau lấy đủ từ server. */
function trongCuaSo(hienCo: readonly TinNhan[], tins: readonly TinNhan[]): TinNhan[] {
  const cuNhat = hienCo[0]?.thu_tu;
  return cuNhat === undefined ? [...tins] : tins.filter((t) => t.thu_tu >= cuNhat);
}

/**
 * Đưa danh sách tin của hội thoại về đúng trạng thái server. Chưa có trong cache thì lấy trang mới nhất; đã có thì tải
 * các thay đổi sau mốc đang có (lặp tới hết). Nhiều nơi gọi cùng lúc (sự kiện nhảy số, nối lại, mở màn) dùng chung một lần tải.
 */
export function taiBuHoiThoai(client: QueryClient, id: string): Promise<TinNhan[]> {
  const dangChay = dangTaiBu.get(id);
  if (dangChay) return dangChay;
  const tac = (async () => {
    const key = tinNhanKeys.tinNhans(id);
    const hienCo = client.getQueryData<TinNhan[]>(key);
    if (!hienCo || hienCo.length === 0) {
      const trang = await tinNhanApi.layTinNhan(id, SO_TIN_MOT_TRANG);
      const ds = gopTin(client.getQueryData<TinNhan[]>(key) ?? [], trang);
      ghiNhanMoc(id, thuTuThayDoiCuoi(ds));
      client.setQueryData(key, ds);
      return ds;
    }
    let ds = hienCo;
    let thung = mocThung.get(id);
    let moc = mocCua(id, ds);
    for (;;) {
      const kq = await tinNhanApi.taiBu(id, moc);
      const dangCo = client.getQueryData<TinNhan[]>(key) ?? ds;
      ds = gopTin(dangCo, trongCuaSo(dangCo, kq.tin_nhan));
      ghiNhanMoc(id, thuTuThayDoiCuoi(kq.tin_nhan));
      client.setQueryData(key, ds);
      if (kq.con_nua && kq.tin_nhan.length > 0) {
        moc = thuTuThayDoiCuoi(kq.tin_nhan);
        continue;
      }
      const thungMoi = mocThung.get(id);
      if (thungMoi === thung) {
        mocThung.delete(id);
        return ds;
      }
      // Trong lúc tải lại có thêm chỗ thủng: lấy tiếp từ đó.
      thung = thungMoi;
      moc = mocCua(id, ds);
    }
  })().finally(() => dangTaiBu.delete(id));
  dangTaiBu.set(id, tac);
  return tac;
}

type VaHoiThoai = (h: CuocTroChuyen) => CuocTroChuyen;

/** Sửa hội thoại trong mọi cache (các danh sách và chi tiết); trả `true` nếu thấy trong ít nhất một danh sách. */
function vaHoiThoai(client: QueryClient, id: string, va: VaHoiThoai): boolean {
  let thay = false;
  client.setQueriesData<InfiniteData<CuocTroChuyen[]>>({ queryKey: tinNhanKeys.hoiThoaiAll() }, (data) => {
    const ds = data?.pages.flat();
    if (!data || !ds?.some((h) => h.id === id)) return data;
    thay = true;
    const moi = ds
      .map((h) => (h.id === id ? va(h) : h))
      .sort((a, b) => new Date(b.ngay_cap_nhat).getTime() - new Date(a.ngay_cap_nhat).getTime());
    // Sắp trên toàn bộ rồi chia lại đúng cỡ từng trang: hội thoại ở trang sau có thể nhảy lên đầu.
    let dau = 0;
    return { ...data, pages: data.pages.map((trang) => moi.slice(dau, (dau += trang.length))) };
  });
  client.setQueryData<CuocTroChuyen>(tinNhanKeys.hoiThoai(id), (h) => (h ? va(h) : h));
  return thay;
}

/** Sự kiện `TinNhanMoi`. */
export function apTinNhanMoi(client: QueryClient, tin: TinNhan) {
  const key = tinNhanKeys.tinNhans(tin.cuoc_tro_chuyen_id);
  const hienCo = client.getQueryData<TinNhan[]>(key);
  if (hienCo) {
    // Danh sách rỗng (nhóm mới, chưa ai nhắn): không có mốc để ghép nên lấy lại trang mới nhất.
    if (
      hienCo.length === 0 ||
      biNhaySo(mocCua(tin.cuoc_tro_chuyen_id, hienCo), tin.thu_tu_thay_doi)
    ) {
      void taiBuHoiThoai(client, tin.cuoc_tro_chuyen_id).catch(() => undefined);
    } else {
      ghiNhanMoc(tin.cuoc_tro_chuyen_id, tin.thu_tu_thay_doi);
      client.setQueryData(key, gopTin(hienCo, [tin]));
    }
  }
  const dangMo = hoiThoaiDangMo === tin.cuoc_tro_chuyen_id;
  const thay = vaHoiThoai(client, tin.cuoc_tro_chuyen_id, (h) =>
    // Tin đã tính rồi (sự kiện đến trùng): không cộng chưa đọc hai lần.
    tin.thu_tu <= h.thu_tu_cuoi
      ? h
      : {
          ...h,
          tin_nhan_cuoi: xemTruocTin(tin),
          ngay_cap_nhat: tin.ngay_gui,
          thu_tu_cuoi: tin.thu_tu,
          so_chua_doc: dangMo || tin.la_cua_toi ? h.so_chua_doc : h.so_chua_doc + 1,
        },
  );
  // Hội thoại chưa có trong danh sách (mới, hoặc vừa chuyển nhóm): tải lại danh sách.
  if (!thay) lamMoiDanhSach(client);
}

/**
 * Một tin trong hội thoại đổi (thu hồi, cảm xúc): áp vào cache nếu liền số, nhảy số thì tải bù.
 */
function apDoiTin(
  client: QueryClient,
  suKien: SuKienTinNhanThayDoi,
  ap: (ds: TinNhan[]) => TinNhan[],
) {
  const key = tinNhanKeys.tinNhans(suKien.cuoc_tro_chuyen_id);
  const hienCo = client.getQueryData<TinNhan[]>(key);
  if (!hienCo?.length) return;
  if (biNhaySo(mocCua(suKien.cuoc_tro_chuyen_id, hienCo), suKien.thu_tu_thay_doi)) {
    void taiBuHoiThoai(client, suKien.cuoc_tro_chuyen_id).catch(() => undefined);
  } else {
    ghiNhanMoc(suKien.cuoc_tro_chuyen_id, suKien.thu_tu_thay_doi);
    client.setQueryData(key, ap(hienCo));
  }
}

/** Sự kiện `TinNhanThayDoi` (thu hồi). */
export function apTinNhanThayDoi(client: QueryClient, suKien: SuKienTinNhanThayDoi) {
  apDoiTin(client, suKien, (ds) => apThayDoi(ds, suKien));
  // Tin cuối có thể là tin vừa thu hồi: lấy lại dòng xem trước từ server.
  void client.invalidateQueries({ queryKey: tinNhanKeys.hoiThoaiAll() });
}

/** Sự kiện `CamXucThayDoi`, cũng dùng cho kết quả thả cảm xúc của chính mình. */
export function apCamXucThayDoi(client: QueryClient, suKien: SuKienCamXucThayDoi) {
  apDoiTin(client, suKien, (ds) => apCamXuc(ds, suKien));
}

/**
 * Sự kiện `DaDoc`: chat 1-1 thì đối phương đã xem đến một mốc; nhóm thì mốc của đúng thành viên đó trong danh sách
 * thành viên. Mốc chỉ tiến lên.
 */
export function apDaDoc(client: QueryClient, suKien: SuKienDaDoc) {
  const tienLen = (cu: string | null | undefined) =>
    !cu || new Date(suKien.ngay_doc_den).getTime() > new Date(cu).getTime();
  client.setQueryData<ThanhVienNhom[]>(tinNhanKeys.thanhViens(suKien.cuoc_tro_chuyen_id), (ds) =>
    ds?.map((tv) =>
      tv.tai_khoan_id === suKien.tai_khoan_id && tienLen(tv.ngay_doc_den)
        ? { ...tv, ngay_doc_den: suKien.ngay_doc_den }
        : tv,
    ),
  );
  vaHoiThoai(client, suKien.cuoc_tro_chuyen_id, (h) =>
    !laNhomChat(h) && tienLen(h.doi_phuong_doc_den) ? { ...h, doi_phuong_doc_den: suKien.ngay_doc_den } : h,
  );
}

/** Sự kiện `HoiThoaiThayDoi` (nhóm có người vào hoặc rời, hoặc nhóm mới): tải lại hội thoại và danh sách thành viên. */
export function apHoiThoaiThayDoi(client: QueryClient, suKien: SuKienHoiThoaiThayDoi) {
  lamMoiDanhSach(client);
  void client.invalidateQueries({ queryKey: tinNhanKeys.hoiThoai(suKien.cuoc_tro_chuyen_id) });
  void client.invalidateQueries({ queryKey: tinNhanKeys.thanhViens(suKien.cuoc_tro_chuyen_id) });
}

/** Bật hoặc tắt chuông của hội thoại: áp ngay vào danh sách và chi tiết, không đợi server. */
export function apTatThongBao(client: QueryClient, id: string, tat: boolean) {
  vaHoiThoai(client, id, (h) => (h.tat_thong_bao === tat ? h : { ...h, tat_thong_bao: tat }));
}

/** Mình vừa xem hội thoại: số chưa đọc về 0 ngay, không đợi server. */
export function apDaXem(client: QueryClient, id: string) {
  vaHoiThoai(client, id, (h) => (h.so_chua_doc ? { ...h, so_chua_doc: 0 } : h));
}

/** Server đã nhận tin của mình (kể cả khi gửi lại). */
export function apTinDaGui(client: QueryClient, tin: TinNhan) {
  const key = tinNhanKeys.tinNhans(tin.cuoc_tro_chuyen_id);
  const hienCo = client.getQueryData<TinNhan[]>(key);
  if (hienCo) {
    const moc = mocCua(tin.cuoc_tro_chuyen_id, hienCo);
    if (biNhaySo(moc, tin.thu_tu_thay_doi)) {
      mocThung.set(tin.cuoc_tro_chuyen_id, moc);
      void taiBuHoiThoai(client, tin.cuoc_tro_chuyen_id).catch(() => undefined);
    }
    client.setQueryData(key, gopTin(hienCo, [tin]));
  }
  // Chưa có cache: hội thoại mới tạo hoặc chưa mở, màn chat tải khi cần.
  else void client.invalidateQueries({ queryKey: key });
  const thay = vaHoiThoai(client, tin.cuoc_tro_chuyen_id, (h) =>
    tin.thu_tu <= h.thu_tu_cuoi
      ? h
      : { ...h, tin_nhan_cuoi: xemTruocTin(tin), ngay_cap_nhat: tin.ngay_gui, thu_tu_cuoi: tin.thu_tu },
  );
  if (!thay) lamMoiDanhSach(client);
}

/** Nối lại được hoặc quay lại foreground: danh sách hội thoại và mọi cuộc trò chuyện đã tải về đều bù lại. */
export function dongBoSauKhiNoiLai(client: QueryClient) {
  lamMoiDanhSach(client);
  void client.invalidateQueries({ queryKey: tinNhanKeys.thanhVienAll() });
  for (const [key] of client.getQueriesData<TinNhan[]>({ queryKey: [...tinNhanKeys.all, 'tin-nhan'] })) {
    const id = key[2];
    if (typeof id === 'string') void taiBuHoiThoai(client, id).catch(() => undefined);
  }
}
