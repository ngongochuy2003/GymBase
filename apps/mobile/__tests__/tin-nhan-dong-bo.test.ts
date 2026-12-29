import { waitFor } from '@testing-library/react-native';
import {
  apThayDoi,
  biNhaySo,
  gopTin,
  laNhomChat,
  nguoiDaXemTin,
  tenNguoiGui,
  thuTuThayDoiCuoi,
  tinDaXemCuoi,
} from '../src/features/tin-nhan/logic/dong-bo-tin';
import { taoKhoDangGui } from '../src/features/tin-nhan/logic/kho-dang-gui';
import type { ThanhVienNhom, TinNhan } from '../src/features/tin-nhan/types';

const tin = (thuTu: number, khac: Partial<TinNhan> = {}): TinNhan => ({
  id: `t${thuTu}`,
  cuoc_tro_chuyen_id: 'c1',
  nguoi_gui_id: 'u2',
  loai_tin_nhan: 'van_ban',
  noi_dung: `tin ${thuTu}`,
  ngay_gui: `2026-12-09T08:0${thuTu}:00Z`,
  la_cua_toi: false,
  thu_tu: thuTu,
  thu_tu_thay_doi: thuTu,
  da_xoa: false,
  ...khac,
});

describe('gopTin', () => {
  it('khử trùng theo id và giữ thứ tự tăng dần', () => {
    const kq = gopTin([tin(1), tin(3)], [tin(2), tin(3)]);
    expect(kq.map((t) => t.thu_tu)).toEqual([1, 2, 3]);
  });

  it('không lùi trạng thái khi sự kiện cũ đến sau', () => {
    const daThuHoi = tin(2, { da_xoa: true, noi_dung: null, thu_tu_thay_doi: 5 });
    const kq = gopTin([daThuHoi], [tin(2)]);
    expect(kq[0]?.da_xoa).toBe(true);
  });

  it('thay tin cũ khi bản mới có số thay đổi lớn hơn', () => {
    const kq = gopTin([tin(2)], [tin(2, { da_xoa: true, noi_dung: null, thu_tu_thay_doi: 6 })]);
    expect(kq[0]?.da_xoa).toBe(true);
    expect(thuTuThayDoiCuoi(kq)).toBe(6);
  });
});

describe('biNhaySo', () => {
  it('liền kề hoặc trùng thì không nhảy', () => {
    expect(biNhaySo(4, 5)).toBe(false);
    expect(biNhaySo(4, 4)).toBe(false);
  });
  it('lớn hơn số đang có cộng một thì nhảy', () => {
    expect(biNhaySo(4, 6)).toBe(true);
  });
  it('chưa có tin nào thì để lần tải đầu lo', () => {
    expect(biNhaySo(0, 9)).toBe(false);
  });
});

describe('apThayDoi', () => {
  it('tin bị thu hồi mất luôn tệp đính kèm và cảm xúc', () => {
    const coTep = {
      ...tin(2),
      tep_tin_id: 'f1',
      loai_tep: 'anh' as const,
      cam_xuc: [{ cam_xuc: '❤️', so_luong: 1, cua_toi: false }],
    };
    const [kq] = apThayDoi([coTep], { id: 't2', cuoc_tro_chuyen_id: 'c1', thu_tu_thay_doi: 3 });
    expect(kq).toMatchObject({ da_xoa: true, tep_tin_id: null, loai_tep: null, cam_xuc: [] });
  });

  it('đánh dấu thu hồi và bỏ nội dung', () => {
    const kq = apThayDoi([tin(1), tin(2)], {
      id: 't2',
      cuoc_tro_chuyen_id: 'c1',
      thu_tu_thay_doi: 3,
    });
    expect(kq[1]).toMatchObject({ da_xoa: true, noi_dung: null, thu_tu_thay_doi: 3 });
    expect(kq[0]?.da_xoa).toBe(false);
  });
  it('bỏ qua sự kiện có số không lớn hơn', () => {
    const kq = apThayDoi([tin(2)], { id: 't2', cuoc_tro_chuyen_id: 'c1', thu_tu_thay_doi: 2 });
    expect(kq[0]?.da_xoa).toBe(false);
  });
});

describe('tinDaXemCuoi', () => {
  const ds = [tin(1, { la_cua_toi: true }), tin(2, { la_cua_toi: true }), tin(3)];
  it('lấy tin của tôi mới nhất trước mốc đọc', () => {
    expect(tinDaXemCuoi(ds, '2026-12-09T08:01:30Z')?.id).toBe('t1');
    expect(tinDaXemCuoi(ds, '2026-12-09T09:00:00Z')?.id).toBe('t2');
  });
  it('chưa có mốc thì chưa ai xem', () => {
    expect(tinDaXemCuoi(ds, null)).toBeUndefined();
  });
});

describe('kho đang gửi', () => {
  const daGui = (ma: string, id = 'c1'): TinNhan =>
    tin(1, { id: ma, cuoc_tro_chuyen_id: id, la_cua_toi: true });
  const doi = () => new Promise<void>((r) => setTimeout(r, 0));

  it('gửi lần lượt từng tin trong một hội thoại', async () => {
    const thuTu: string[] = [];
    const kho = taoKhoDangGui({
      taiTep: jest.fn(),
      gui: async (i) => {
        thuTu.push(`bat-dau ${i.noi_dung}`);
        await doi();
        thuTu.push(`xong ${i.noi_dung}`);
        return daGui(i.ma_tin_nhan_client);
      },
      khiDaGui: jest.fn(),
    });
    kho.dua('c1', { ma_tin_nhan_client: 'a', noi_dung: '1', cuoc_tro_chuyen_id: 'c1' });
    kho.dua('c1', { ma_tin_nhan_client: 'b', noi_dung: '2', cuoc_tro_chuyen_id: 'c1' });
    await waitFor(() => expect(kho.lay('c1')).toHaveLength(0));
    expect(thuTu).toEqual(['bat-dau 1', 'xong 1', 'bat-dau 2', 'xong 2']);
  });

  it('tin lỗi dừng hàng đợi, tin sau cũng chờ gửi lại, gửi lại bằng cùng mã client', async () => {
    const mas: string[] = [];
    let hong = true;
    const kho = taoKhoDangGui({
      taiTep: jest.fn(),
      gui: async (i) => {
        mas.push(i.ma_tin_nhan_client);
        if (hong) throw new Error('mất mạng');
        return daGui(i.ma_tin_nhan_client);
      },
      khiDaGui: jest.fn(),
    });
    kho.dua('c1', { ma_tin_nhan_client: 'a', noi_dung: '1', cuoc_tro_chuyen_id: 'c1' });
    await waitFor(() => expect(kho.lay('c1')[0]?.trang_thai).toBe('loi'));
    kho.dua('c1', { ma_tin_nhan_client: 'b', noi_dung: '2', cuoc_tro_chuyen_id: 'c1' });
    expect(kho.lay('c1').map((t) => t.trang_thai)).toEqual(['loi', 'loi']);

    hong = false;
    kho.guiLai('c1');
    await waitFor(() => expect(kho.lay('c1')).toHaveLength(0));
    expect(mas).toEqual(['a', 'a', 'b']);
  });

  it('tin đầu của hội thoại mới tạo ra id cho các tin sau', async () => {
    const guiVao: (string | undefined)[] = [];
    const kho = taoKhoDangGui({
      taiTep: jest.fn(),
      gui: async (i) => {
        guiVao.push(i.cuoc_tro_chuyen_id ?? `nguoi:${i.nguoi_nhan_id}`);
        return daGui(i.ma_tin_nhan_client, 'moi-tao');
      },
      khiDaGui: jest.fn(),
    });
    kho.dua('moi:u9', { ma_tin_nhan_client: 'a', noi_dung: '1', nguoi_nhan_id: 'u9' });
    kho.dua('moi:u9', { ma_tin_nhan_client: 'b', noi_dung: '2', nguoi_nhan_id: 'u9' });
    await waitFor(() => expect(guiVao).toEqual(['nguoi:u9', 'moi-tao']));
  });
});

describe('Nhóm chat', () => {
  const tv = (
    id: string,
    docDen: string | null,
    khac: Partial<ThanhVienNhom> = {},
  ): ThanhVienNhom => ({
    tai_khoan_id: id,
    ten_hien_thi: `Tên ${id}`,
    anh_dai_dien_tep_tin_id: null,
    la_toi: false,
    la_pt: false,
    ngay_doc_den: docDen,
    ...khac,
  });

  it('laNhomChat: theo loai_cuoc_tro_chuyen, thiếu thì là chat 1-1', () => {
    expect(laNhomChat({ loai_cuoc_tro_chuyen: 'nhom' })).toBe(true);
    expect(laNhomChat({ loai_cuoc_tro_chuyen: 'truc_tiep' })).toBe(false);
    expect(laNhomChat({})).toBe(false);
    expect(laNhomChat(undefined)).toBe(false);
  });

  it('nguoiDaXemTin: người đã đọc tới sau lúc gửi, trừ người gửi và tôi', () => {
    const t = tin(2, { nguoi_gui_id: 'a', ngay_gui: '2026-12-09T08:02:00Z' });
    const ds = [
      tv('a', '2026-12-09T09:00:00Z'),
      tv('b', '2026-12-09T08:02:00Z'),
      tv('c', '2026-12-09T08:01:00Z'),
      tv('d', null),
      tv('me', '2026-12-09T09:00:00Z', { la_toi: true }),
    ];
    expect(nguoiDaXemTin(ds, t).map((x) => x.tai_khoan_id)).toEqual(['b']);
  });

  it('tenNguoiGui: thấy trong danh sách thì dùng tên, người đã rời thì tên chung', () => {
    const ds = [tv('a', null)];
    expect(tenNguoiGui(ds, 'a')).toBe('Tên a');
    expect(tenNguoiGui(ds, 'x')).toBe('Thành viên cũ');
    expect(tenNguoiGui(undefined, 'a')).toBe('Thành viên cũ');
  });
});

describe('kho đang gửi: báo lỗi gửi', () => {
  it('gửi lỗi thì gọi khiLoi với hội thoại của tin (để app đọc lại trạng thái, vd nhóm chỉ đọc)', async () => {
    const khiLoi = jest.fn();
    const kho = taoKhoDangGui({
      taiTep: jest.fn(),
      gui: async () => {
        throw new Error('422');
      },
      khiDaGui: jest.fn(),
      khiLoi,
    });
    kho.dua('c1', { ma_tin_nhan_client: 'a', noi_dung: '1', cuoc_tro_chuyen_id: 'c1' });
    await waitFor(() => expect(khiLoi).toHaveBeenCalledWith('c1'));
  });
});
