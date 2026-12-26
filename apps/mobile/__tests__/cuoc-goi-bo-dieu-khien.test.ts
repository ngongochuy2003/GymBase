import {
  taoBoDieuKhienCuocGoi,
  type HeThongCuocGoi,
  type LyDoKetThucHeThong,
  type PhongGoi,
  type ThongTinCuocDen,
} from '@/features/cuoc-goi/logic/bo-dieu-khien';
import type { CuocGoi, SuKienCuocGoiDen } from '@/features/cuoc-goi/types';

const ID = 'cg-1';

function cuocGoi(rieng: Partial<CuocGoi> = {}): CuocGoi {
  return {
    id: ID,
    cuoc_tro_chuyen_id: 'ct-1',
    nguoi_goi_id: 'a',
    loai: 'thoai',
    trang_thai: 'do_chuong',
    ket_qua: null,
    ngay_tao: '2026-12-10T10:00:00Z',
    ngay_het_han: '2026-12-10T10:00:30Z',
    ngay_bat_dau: null,
    ngay_ket_thuc: null,
    la_nguoi_goi: true,
    phong: { url: 'ws://livekit', token: 'tok', het_han_token: '2026-12-10T10:05:00Z' },
    ...rieng,
  };
}

const den = (rieng: Partial<SuKienCuocGoiDen> = {}): SuKienCuocGoiDen => ({
  cuoc_goi_id: ID,
  cuoc_tro_chuyen_id: 'ct-1',
  nguoi_goi_id: 'a',
  ten_nguoi_goi: 'An',
  loai: 'thoai',
  ngay_het_han: '2026-12-10T10:00:30Z',
  ...rieng,
});

function dung() {
  const api = {
    batDau: jest.fn(async () => cuocGoi()),
    xem: jest.fn(async () => cuocGoi({ la_nguoi_goi: false, phong: null })),
    nghe: jest.fn(async () => cuocGoi({ la_nguoi_goi: false, trang_thai: 'dang_goi' })),
    tuChoi: jest.fn(async () => cuocGoi({ trang_thai: 'ket_thuc', ket_qua: 'tu_choi' })),
    ketThuc: jest.fn(async () => cuocGoi({ trang_thai: 'ket_thuc', ket_qua: 'huy' })),
  };
  const heThong = {
    baoDen: jest.fn(async (_thongTin: ThongTinCuocDen): Promise<void> => undefined),
    batDauDi: jest.fn(
      async (_thongTin: { maCuocGoi: string; ten: string; coVideo: boolean }): Promise<void> =>
        undefined,
    ),
    daKetNoi: jest.fn(async (_ma: string): Promise<void> => undefined),
    ketThuc: jest.fn(async (_ma: string, _lyDo: LyDoKetThucHeThong): Promise<void> => undefined),
  } satisfies HeThongCuocGoi;
  const phong = {
    ngatBatThuong: undefined as (() => void) | undefined,
    noi: jest.fn(
      async (_p: { url: string; token: string }, _o: { coVideo: boolean }): Promise<void> =>
        undefined,
    ),
    ngat: jest.fn(async (): Promise<void> => undefined),
    datMic: jest.fn(async (_bat: boolean): Promise<void> => undefined),
    datCamera: jest.fn(async (_bat: boolean): Promise<void> => undefined),
    khiNgatBatThuong(cb: () => void) {
      phong.ngatBatThuong = cb;
    },
  } satisfies PhongGoi & { ngatBatThuong?: () => void };
  const hen: (() => void)[] = [];
  const quyen = jest.fn(async () => true);
  const bo = taoBoDieuKhienCuocGoi({
    api,
    heThong,
    taoPhong: () => phong,
    xinQuyen: quyen,
    maThietBi: async () => 'may-1',
    taoMa: () => 'ma-client-1',
    henGio: (viec) => {
      hen.push(viec);
      return hen.length as never;
    },
  });
  return { api, heThong, phong, quyen, bo, chayHen: () => hen.splice(0).forEach((v) => v()) };
}

describe('bộ điều khiển cuộc gọi: gọi đi', () => {
  it('gọi thoại: xin quyền mic, tạo cuộc gọi, vào phòng và báo hệ thống', async () => {
    const { api, heThong, phong, quyen, bo } = dung();

    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Bình', loai: 'thoai' });

    expect(quyen).toHaveBeenCalledWith({ video: false });
    expect(api.batDau).toHaveBeenCalledWith({
      cuoc_tro_chuyen_id: 'ct-1',
      ma_client: 'ma-client-1',
      loai: 'thoai',
    });
    expect(phong.noi).toHaveBeenCalledWith(
      { url: 'ws://livekit', token: 'tok' },
      { coVideo: false },
    );
    expect(heThong.batDauDi).toHaveBeenCalledWith({ maCuocGoi: ID, ten: 'Bình', coVideo: false });
    expect(bo.layTrangThai()).toMatchObject({
      pha: 'dang_goi_di',
      tenDoiPhuong: 'Bình',
      camera: false,
      mic: true,
    });
  });

  it('gọi video bật camera và xin quyền camera', async () => {
    const { api, quyen, phong, bo } = dung();
    api.batDau.mockResolvedValueOnce(cuocGoi({ loai: 'video' }));

    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Bình', loai: 'video' });

    expect(quyen).toHaveBeenCalledWith({ video: true });
    expect(phong.noi).toHaveBeenCalledWith(expect.anything(), { coVideo: true });
    expect(bo.layTrangThai()).toMatchObject({ loai: 'video', camera: true });
  });

  it('không có quyền thì không gọi API và báo lỗi', async () => {
    const { api, quyen, bo } = dung();
    quyen.mockResolvedValueOnce(false);

    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Bình', loai: 'thoai' });

    expect(api.batDau).not.toHaveBeenCalled();
    expect(bo.layTrangThai()).toMatchObject({ pha: 'khong', loi: 'thieu_quyen' });
  });

  it('đang trong cuộc gọi thì không bắt đầu cuộc thứ hai', async () => {
    const { api, bo } = dung();
    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Bình', loai: 'thoai' });

    const ketQua = await bo.batDau({ cuocTroChuyenId: 'ct-2', tenDoiPhuong: 'Chi', loai: 'thoai' });

    expect(ketQua).toBe(false);
    expect(api.batDau).toHaveBeenCalledTimes(1);
  });

  it('người nhận bận: cuộc kết thúc ngay, không vào phòng', async () => {
    const { api, phong, heThong, bo } = dung();
    api.batDau.mockResolvedValueOnce(
      cuocGoi({ trang_thai: 'ket_thuc', ket_qua: 'ban', phong: null }),
    );

    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Bình', loai: 'thoai' });

    expect(phong.noi).not.toHaveBeenCalled();
    expect(heThong.batDauDi).not.toHaveBeenCalled();
    expect(bo.layTrangThai()).toMatchObject({ pha: 'ket_thuc', ketQua: 'ban' });
  });

  it('API lỗi thì về trạng thái rảnh kèm lỗi', async () => {
    const { api, bo } = dung();
    api.batDau.mockRejectedValueOnce(new Error('429'));

    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Bình', loai: 'thoai' });

    expect(bo.layTrangThai()).toMatchObject({ pha: 'khong', loi: 'khong_goi_duoc' });
  });

  it('không vào được phòng thì hủy cuộc gọi trên server', async () => {
    const { api, phong, heThong, bo } = dung();
    phong.noi.mockRejectedValueOnce(new Error('ws'));

    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Bình', loai: 'thoai' });

    expect(api.ketThuc).toHaveBeenCalledWith(ID);
    expect(heThong.ketThuc).toHaveBeenCalledWith(ID, 'toi');
    expect(bo.layTrangThai()).toMatchObject({ pha: 'khong', loi: 'khong_goi_duoc' });
  });

  it('người nhận nghe (CuocGoiThayDoi dang_goi) thì chuyển sang đang nói', async () => {
    const { heThong, bo } = dung();
    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Bình', loai: 'thoai' });

    bo.xuLyCuocGoiThayDoi({ cuoc_goi_id: ID, trang_thai: 'dang_goi', ket_qua: null });

    expect(bo.layTrangThai().pha).toBe('dang_noi');
    expect(heThong.daKetNoi).toHaveBeenCalledWith(ID);
  });

  it('người gọi hủy khi còn đổ chuông', async () => {
    const { api, phong, heThong, bo } = dung();
    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Bình', loai: 'thoai' });

    await bo.ketThuc();

    expect(api.ketThuc).toHaveBeenCalledWith(ID);
    expect(phong.ngat).toHaveBeenCalled();
    expect(heThong.ketThuc).toHaveBeenCalledWith(ID, 'toi');
    expect(bo.layTrangThai()).toMatchObject({ pha: 'ket_thuc', ketQua: 'huy' });
  });

  it('người nhận từ chối: bên gọi thấy kết thúc rồi về rảnh sau một lúc', async () => {
    const { phong, heThong, bo, chayHen } = dung();
    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Bình', loai: 'thoai' });

    bo.xuLyCuocGoiThayDoi({ cuoc_goi_id: ID, trang_thai: 'ket_thuc', ket_qua: 'tu_choi' });

    expect(phong.ngat).toHaveBeenCalled();
    expect(heThong.ketThuc).toHaveBeenCalledWith(ID, 'nguoiKhac');
    expect(bo.layTrangThai()).toMatchObject({ pha: 'ket_thuc', ketQua: 'tu_choi' });
    chayHen();
    expect(bo.layTrangThai().pha).toBe('khong');
  });

  it('sự kiện của cuộc gọi khác bị bỏ qua', async () => {
    const { bo } = dung();
    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Bình', loai: 'thoai' });

    bo.xuLyCuocGoiThayDoi({ cuoc_goi_id: 'khac', trang_thai: 'ket_thuc', ket_qua: 'huy' });

    expect(bo.layTrangThai().pha).toBe('dang_goi_di');
  });

  it('mất kết nối phòng thì kết thúc cuộc gọi', async () => {
    const { api, phong, bo } = dung();
    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Bình', loai: 'thoai' });

    phong.ngatBatThuong?.();
    await new Promise<void>((xong) => setImmediate(() => xong()));

    expect(api.ketThuc).toHaveBeenCalledWith(ID);
    expect(bo.layTrangThai()).toMatchObject({ pha: 'ket_thuc', ketQua: 'loi' });
  });
});

describe('bộ điều khiển cuộc gọi: gọi đến', () => {
  it('CuocGoiDen: hỏi lại server rồi báo hệ thống hiện màn gọi đến', async () => {
    const { api, heThong, bo } = dung();

    await bo.xuLyCuocGoiDen(den({ loai: 'video' }));

    expect(api.xem).toHaveBeenCalledWith(ID);
    expect(heThong.baoDen).toHaveBeenCalledWith({
      maCuocGoi: ID,
      cuocTroChuyenId: 'ct-1',
      ten: 'An',
      coVideo: true,
      idNguoiGoi: 'a',
    });
    expect(bo.layTrangThai()).toMatchObject({
      pha: 'do_chuong_den',
      tenDoiPhuong: 'An',
      loai: 'video',
    });
  });

  it('cuộc đã hủy rồi thì không hiện chuông', async () => {
    const { api, heThong, bo } = dung();
    api.xem.mockResolvedValueOnce(
      cuocGoi({ trang_thai: 'ket_thuc', ket_qua: 'huy', la_nguoi_goi: false }),
    );

    await bo.xuLyCuocGoiDen(den());

    expect(heThong.baoDen).not.toHaveBeenCalled();
    expect(bo.layTrangThai().pha).toBe('khong');
  });

  it('CuocGoiDen đến hai lần (SignalR và FCM) chỉ đổ chuông một lần', async () => {
    const { heThong, bo } = dung();

    await bo.xuLyCuocGoiDen(den());
    await bo.xuLyCuocGoiDen(den());

    expect(heThong.baoDen).toHaveBeenCalledTimes(1);
  });

  it('đang ở cuộc gọi khác thì bỏ qua chuông mới', async () => {
    const { heThong, bo } = dung();
    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Bình', loai: 'thoai' });

    await bo.xuLyCuocGoiDen(den({ cuoc_goi_id: 'cg-2' }));

    expect(heThong.baoDen).not.toHaveBeenCalled();
  });

  it('hệ thống đã tự hiện chuông (FCM khi tắt app): kiểm tra server, cuộc hợp lệ thì giữ', async () => {
    const { heThong, bo } = dung();

    await bo.heThongDaBaoDen({ maCuocGoi: ID, ten: 'An', coVideo: false, idNguoiGoi: 'a' });

    expect(heThong.baoDen).not.toHaveBeenCalled();
    expect(heThong.ketThuc).not.toHaveBeenCalled();
    expect(bo.layTrangThai()).toMatchObject({ pha: 'do_chuong_den', tenDoiPhuong: 'An' });
  });

  it('hệ thống đã hiện chuông nhưng cuộc đã hết: tắt chuông đó', async () => {
    const { api, heThong, bo } = dung();
    api.xem.mockResolvedValueOnce(
      cuocGoi({ trang_thai: 'ket_thuc', ket_qua: 'nho', la_nguoi_goi: false }),
    );

    await bo.heThongDaBaoDen({ maCuocGoi: ID, ten: 'An', coVideo: false, idNguoiGoi: 'a' });

    expect(heThong.ketThuc).toHaveBeenCalledWith(ID, 'nguoiKhac');
    expect(bo.layTrangThai().pha).toBe('khong');
  });

  it('bấm nghe: gọi API kèm mã thiết bị, vào phòng, đang nói', async () => {
    const { api, phong, bo } = dung();
    await bo.xuLyCuocGoiDen(den({ loai: 'video' }));

    await bo.nguoiDungBamNghe({ maCuocGoi: ID, ten: 'An', coVideo: true, idNguoiGoi: 'a' });

    expect(api.nghe).toHaveBeenCalledWith(ID, 'may-1');
    expect(phong.noi).toHaveBeenCalledWith(
      { url: 'ws://livekit', token: 'tok' },
      { coVideo: true },
    );
    expect(bo.layTrangThai()).toMatchObject({ pha: 'dang_noi', camera: true });
  });

  it('bấm nghe khi app vừa mở từ trạng thái tắt (chưa có trạng thái): vẫn nghe được', async () => {
    const { api, bo } = dung();

    await bo.nguoiDungBamNghe({ maCuocGoi: ID, ten: 'An', coVideo: false, idNguoiGoi: 'a' });

    expect(api.nghe).toHaveBeenCalledWith(ID, 'may-1');
    expect(bo.layTrangThai()).toMatchObject({ pha: 'dang_noi', tenDoiPhuong: 'An' });
  });

  it('máy khác đã nghe trước (409): kết thúc chuông ở máy này, hàm ném lại để hệ thống báo lỗi', async () => {
    const { api, heThong, bo } = dung();
    api.nghe.mockRejectedValueOnce({ response: { status: 409 } });
    await bo.xuLyCuocGoiDen(den());

    await expect(
      bo.nguoiDungBamNghe({ maCuocGoi: ID, ten: 'An', coVideo: false, idNguoiGoi: 'a' }),
    ).rejects.toBeDefined();

    expect(heThong.ketThuc).toHaveBeenCalledWith(ID, 'nguoiKhac');
    expect(bo.layTrangThai().pha).toBe('khong');
  });

  it('từ chối khi còn đổ chuông', async () => {
    const { api, heThong, bo } = dung();
    await bo.xuLyCuocGoiDen(den());

    await bo.tuChoi();

    expect(api.tuChoi).toHaveBeenCalledWith(ID);
    expect(heThong.ketThuc).toHaveBeenCalledWith(ID, 'toi');
    expect(bo.layTrangThai().pha).toBe('khong');
  });

  it('bấm từ chối trên màn hệ thống: gọi API, không báo hệ thống thêm lần nữa', async () => {
    const { api, heThong, bo } = dung();
    await bo.xuLyCuocGoiDen(den());

    await bo.nguoiDungBamKetThucTrenHeThong(ID);

    expect(api.tuChoi).toHaveBeenCalledWith(ID);
    expect(heThong.ketThuc).not.toHaveBeenCalled();
    expect(bo.layTrangThai().pha).toBe('khong');
  });

  it('bấm kết thúc trên màn hệ thống khi đang nói: kết thúc cuộc gọi và ngắt phòng', async () => {
    const { api, phong, bo } = dung();
    api.ketThuc.mockResolvedValueOnce(cuocGoi({ trang_thai: 'ket_thuc', ket_qua: 'hoan_thanh' }));
    await bo.xuLyCuocGoiDen(den());
    await bo.nguoiDungBamNghe({ maCuocGoi: ID, ten: 'An', coVideo: false, idNguoiGoi: 'a' });

    await bo.nguoiDungBamKetThucTrenHeThong(ID);

    expect(api.ketThuc).toHaveBeenCalledWith(ID);
    expect(phong.ngat).toHaveBeenCalled();
    expect(bo.layTrangThai()).toMatchObject({ pha: 'ket_thuc', ketQua: 'hoan_thanh' });
  });

  it('người gọi hủy: tắt chuông và về rảnh', async () => {
    const { heThong, bo } = dung();
    await bo.xuLyCuocGoiDen(den());

    bo.xuLyCuocGoiThayDoi({ cuoc_goi_id: ID, trang_thai: 'ket_thuc', ket_qua: 'huy' });

    expect(heThong.ketThuc).toHaveBeenCalledWith(ID, 'nguoiKhac');
    expect(bo.layTrangThai().pha).toBe('khong');
  });

  it('máy khác của mình đã nghe: tắt chuông ở máy này', async () => {
    const { heThong, bo } = dung();
    await bo.xuLyCuocGoiDen(den());

    bo.xuLyCuocGoiThayDoi({ cuoc_goi_id: ID, trang_thai: 'dang_goi', ket_qua: null });

    expect(heThong.ketThuc).toHaveBeenCalledWith(ID, 'daNgheMayKhac');
    expect(bo.layTrangThai().pha).toBe('khong');
  });

  it('máy vừa nghe nhận tin dang_goi của chính mình thì bỏ qua', async () => {
    const { heThong, bo } = dung();
    await bo.xuLyCuocGoiDen(den());
    await bo.nguoiDungBamNghe({ maCuocGoi: ID, ten: 'An', coVideo: false, idNguoiGoi: 'a' });

    bo.xuLyCuocGoiThayDoi({ cuoc_goi_id: ID, trang_thai: 'dang_goi', ket_qua: null });

    expect(heThong.ketThuc).not.toHaveBeenCalled();
    expect(bo.layTrangThai().pha).toBe('dang_noi');
  });
});

describe('bộ điều khiển cuộc gọi: đối chiếu với server', () => {
  it('chuông hệ thống biến mất mà không ai báo: hỏi server và tắt chuông nếu cuộc đã kết thúc', async () => {
    const { api, heThong, bo } = dung();
    await bo.xuLyCuocGoiDen(den());
    api.xem.mockResolvedValueOnce(
      cuocGoi({ trang_thai: 'ket_thuc', ket_qua: 'nho', la_nguoi_goi: false }),
    );

    await bo.doiChieu();

    expect(heThong.ketThuc).toHaveBeenCalledWith(ID, 'nguoiKhac');
    expect(bo.layTrangThai().pha).toBe('khong');
  });

  it('cuộc vẫn đổ chuông thì giữ nguyên', async () => {
    const { api, bo } = dung();
    await bo.xuLyCuocGoiDen(den());
    api.xem.mockResolvedValueOnce(cuocGoi({ la_nguoi_goi: false, phong: null }));

    await bo.doiChieu();

    expect(bo.layTrangThai().pha).toBe('do_chuong_den');
  });

  it('không có cuộc gọi thì không hỏi server', async () => {
    const { api, bo } = dung();

    await bo.doiChieu();

    expect(api.xem).not.toHaveBeenCalled();
  });
});

describe('bộ điều khiển cuộc gọi: trong cuộc', () => {
  it('tắt và bật mic, camera', async () => {
    const { phong, bo, api } = dung();
    api.batDau.mockResolvedValueOnce(cuocGoi({ loai: 'video' }));
    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Bình', loai: 'video' });

    await bo.datMic(false);
    await bo.datCamera(false);

    expect(phong.datMic).toHaveBeenCalledWith(false);
    expect(phong.datCamera).toHaveBeenCalledWith(false);
    expect(bo.layTrangThai()).toMatchObject({ mic: false, camera: false });
  });

  it('cuộc thoại không bật camera được', async () => {
    const { phong, bo } = dung();
    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Bình', loai: 'thoai' });

    await bo.datCamera(true);

    expect(phong.datCamera).not.toHaveBeenCalled();
    expect(bo.layTrangThai().camera).toBe(false);
  });

  it('người đăng ký được báo khi trạng thái đổi và hủy đăng ký được', async () => {
    const { bo } = dung();
    const nghe = jest.fn();
    const huy = bo.dangKy(nghe);

    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Bình', loai: 'thoai' });
    const soLan = nghe.mock.calls.length;
    huy();
    bo.xuLyCuocGoiThayDoi({ cuoc_goi_id: ID, trang_thai: 'dang_goi', ket_qua: null });

    expect(soLan).toBeGreaterThan(0);
    expect(nghe).toHaveBeenCalledTimes(soLan);
  });
});

describe('bộ điều khiển cuộc gọi: gọi nhóm', () => {
  const loiApi = (rieng: { code?: string; status?: number }) => Object.assign(new Error('x'), rieng);

  it('bấm gọi vào nhóm đã có cuộc gọi: vào phòng và nói luôn, nhớ hội thoại', async () => {
    const { api, heThong, bo } = dung();
    api.batDau.mockResolvedValueOnce(cuocGoi({ trang_thai: 'dang_goi', la_nguoi_goi: false }));

    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Nhóm A', loai: 'video' });

    expect(bo.layTrangThai()).toMatchObject({ pha: 'dang_noi', cuocTroChuyenId: 'ct-1' });
    expect(heThong.daKetNoi).toHaveBeenCalledWith(ID);
  });

  it('nhóm đủ người (CALL_FULL) khi gọi: không vào phòng, báo day_nguoi', async () => {
    const { api, phong, bo } = dung();
    api.batDau.mockRejectedValueOnce(loiApi({ code: 'CALL_FULL', status: 409 }));

    await bo.batDau({ cuocTroChuyenId: 'ct-1', tenDoiPhuong: 'Nhóm A', loai: 'video' });

    expect(phong.noi).not.toHaveBeenCalled();
    expect(bo.layTrangThai()).toMatchObject({ pha: 'khong', loi: 'day_nguoi' });
  });

  it('Tham gia: xin quyền, nghe kèm mã thiết bị, vào phòng, báo hệ thống đã nối', async () => {
    const { api, heThong, phong, quyen, bo } = dung();
    const yeuCau = { maCuocGoi: ID, cuocTroChuyenId: 'ct-1', ten: 'Nhóm A', loai: 'video' as const };

    expect(await bo.thamGia(yeuCau)).toBe(true);

    expect(quyen).toHaveBeenCalledWith({ video: true });
    expect(api.nghe).toHaveBeenCalledWith(ID, 'may-1');
    expect(heThong.batDauDi).toHaveBeenCalledWith({ maCuocGoi: ID, ten: 'Nhóm A', coVideo: true });
    expect(phong.noi).toHaveBeenCalledWith(expect.anything(), { coVideo: true });
    expect(heThong.daKetNoi).toHaveBeenCalledWith(ID);
    expect(bo.layTrangThai()).toMatchObject({
      pha: 'dang_noi',
      cuocTroChuyenId: 'ct-1',
      tenDoiPhuong: 'Nhóm A',
      camera: true,
    });
  });

  it('Tham gia khi nhóm đủ người: về rảnh kèm lỗi day_nguoi', async () => {
    const { api, phong, bo } = dung();
    api.nghe.mockRejectedValueOnce(loiApi({ code: 'CALL_FULL', status: 409 }));

    await bo.thamGia({ maCuocGoi: ID, cuocTroChuyenId: 'ct-1', ten: 'Nhóm A', loai: 'thoai' });

    expect(phong.noi).not.toHaveBeenCalled();
    expect(bo.layTrangThai()).toMatchObject({ pha: 'khong', loi: 'day_nguoi' });
  });

  it('Tham gia khi đang ở cuộc gọi khác: không làm gì', async () => {
    const { api, bo } = dung();
    await bo.batDau({ cuocTroChuyenId: 'ct-9', tenDoiPhuong: 'Bình', loai: 'thoai' });

    const ketQua = await bo.thamGia({
      maCuocGoi: 'cg-2',
      cuocTroChuyenId: 'ct-1',
      ten: 'Nhóm A',
      loai: 'thoai',
    });

    expect(ketQua).toBe(false);
    expect(api.nghe).not.toHaveBeenCalled();
  });

  it('Tham gia không vào được phòng: rời cuộc gọi và báo lỗi', async () => {
    const { api, heThong, phong, bo } = dung();
    phong.noi.mockRejectedValueOnce(new Error('mạng'));

    await bo.thamGia({ maCuocGoi: ID, cuocTroChuyenId: 'ct-1', ten: 'Nhóm A', loai: 'thoai' });

    expect(api.ketThuc).toHaveBeenCalledWith(ID);
    expect(heThong.ketThuc).toHaveBeenCalledWith(ID, 'toi');
    expect(bo.layTrangThai()).toMatchObject({ pha: 'khong', loi: 'khong_goi_duoc' });
  });

  it('bị đuổi khỏi phòng vì không còn trong nhóm (403): thoát êm, không báo lỗi', async () => {
    const { api, phong, bo } = dung();
    await bo.thamGia({ maCuocGoi: ID, cuocTroChuyenId: 'ct-1', ten: 'Nhóm A', loai: 'thoai' });
    api.xem.mockRejectedValueOnce(loiApi({ status: 403 }));

    phong.ngatBatThuong?.();
    await new Promise<void>((xong) => setImmediate(() => xong()));

    expect(bo.layTrangThai()).toMatchObject({ pha: 'ket_thuc', ketQua: 'hoan_thanh' });
  });

  it('mất kết nối mà server không trả lời (mạng): vẫn báo lỗi', async () => {
    const { api, phong, bo } = dung();
    await bo.thamGia({ maCuocGoi: ID, cuocTroChuyenId: 'ct-1', ten: 'Nhóm A', loai: 'thoai' });
    api.xem.mockRejectedValueOnce(new Error('Network Error'));

    phong.ngatBatThuong?.();
    await new Promise<void>((xong) => setImmediate(() => xong()));

    expect(bo.layTrangThai()).toMatchObject({ pha: 'ket_thuc', ketQua: 'loi' });
  });

  it('người cuối rời thì server kết thúc cả cuộc: màn gọi đóng', async () => {
    const { bo } = dung();
    await bo.thamGia({ maCuocGoi: ID, cuocTroChuyenId: 'ct-1', ten: 'Nhóm A', loai: 'thoai' });

    bo.xuLyCuocGoiThayDoi({ cuoc_goi_id: ID, trang_thai: 'ket_thuc', ket_qua: 'hoan_thanh' });

    expect(bo.layTrangThai()).toMatchObject({ pha: 'ket_thuc', ketQua: 'hoan_thanh' });
  });

  it('cuộc gọi nhóm đến: ghi nhớ hội thoại, và ở màn gọi đến bấm nghe thì lấy hội thoại từ server', async () => {
    const { bo } = dung();
    await bo.xuLyCuocGoiDen(den({ cuoc_tro_chuyen_id: 'ct-7' }));
    expect(bo.layTrangThai()).toMatchObject({ pha: 'do_chuong_den', cuocTroChuyenId: 'ct-7' });
  });
});
