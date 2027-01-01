import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState, FlatList } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ApiError } from '@/core/api/api-error';
import {
  ChiTietChatScreen,
  DanhSachTinNhanScreen,
  tinNhanApi,
  tinNhanKeys,
  xoaTinDangGui,
} from '@/features/tin-nhan';
import type { CuocTroChuyen, TinNhan } from '@/features/tin-nhan';
import { nhanNgay, viTriDauNgay } from '@/features/tin-nhan/logic/thoi-gian';
import { choHoiLai, SO_LAN_HOI_LAI } from '@/features/tin-nhan/hooks/use-tep-tin';
import { layHoiThoaiDangMo } from '@/features/tin-nhan/logic/dong-bo-cache';
import { layUrlTep } from '@/shared/file/file-url';
import { ThemeProvider } from '@/shared/theme/theme';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
// Ionicons nạp font qua expo-font, không chạy được trong Jest.
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));
jest.mock('@/shared/components/main-tab-bar', () => ({ MainTabBar: () => null }));
jest.mock('@/shared/components/main-header', () => ({ MainHeader: () => null }));
jest.mock('@/shared/navigation', () => ({
  datHuyHieuTab: jest.fn(),
  useHeaderActions: () => ({ rightActions: [], onActionPress: jest.fn() }),
}));
jest.mock('@/shared/file/file-url', () => ({ layUrlTep: jest.fn() }));
jest.mock('@/features/tin-nhan/api/tin-nhan-api', () => ({
  tinNhanApi: {
    layDanhSachHoiThoai: jest.fn(),
    layHoiThoai: jest.fn(),
    layNguoiSapNhan: jest.fn(),
    layTinNhan: jest.fn(),
    taiBu: jest.fn(),
    danhDauDaDoc: jest.fn(),
    guiTinNhan: jest.fn(),
    moHoiThoai: jest.fn(),
  },
}));

const api = jest.mocked(tinNhanApi);
const layUrl = jest.mocked(layUrlTep);

const hoiThoai = (khac: Partial<CuocTroChuyen> = {}): CuocTroChuyen => ({
  id: 'h1',
  trang_thai_hoi_thoai: 'da_chap_nhan',
  la_nguoi_khoi_tao: true,
  doi_phuong_id: 'u2',
  doi_phuong_ten: 'Đỗ Văn Nam',
  doi_phuong_username: 'nam',
  doi_phuong_vai_tro: 'hoc_vien',
  doi_phuong_anh_id: null,
  tin_nhan_cuoi: 'Hẹn mai tập',
  ngay_cap_nhat: '2026-12-11T08:00:00Z',
  so_chua_doc: 0,
  bi_chan: false,
  la_ban_be: true,
  thu_tu_cuoi: 0,
  doi_phuong_doc_den: null,
  tat_thong_bao: false,
  ...khac,
});

const tin = (khac: Partial<TinNhan> = {}): TinNhan => ({
  id: 't1',
  cuoc_tro_chuyen_id: 'h1',
  nguoi_gui_id: 'u2',
  loai_tin_nhan: 'van_ban',
  noi_dung: 'Chào bạn',
  ngay_gui: new Date(2026, 11, 11, 8, 5).toISOString(),
  la_cua_toi: false,
  thu_tu: 1,
  thu_tu_thay_doi: 1,
  da_xoa: false,
  ...khac,
});

let client: QueryClient;
const ve = (man: ReactNode) =>
  render(
    <ThemeProvider>
      <QueryClientProvider client={client}>{man}</QueryClientProvider>
    </ThemeProvider>,
  );

beforeEach(() => {
  jest.resetAllMocks();
  // resetAllMocks xóa cả AppState giả của react-native.
  jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() });
  xoaTinDangGui();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } },
  });
  api.danhDauDaDoc.mockResolvedValue(undefined);
  api.layTinNhan.mockResolvedValue([]);
  api.layHoiThoai.mockResolvedValue(hoiThoai());
  api.layDanhSachHoiThoai.mockResolvedValue([]);
});
afterEach(() => client.clear());

it('đang xem tin cũ mà gửi tin mới: danh sách tự cuộn về đáy', async () => {
  const cuon = jest.spyOn(FlatList.prototype, 'scrollToOffset').mockImplementation(() => undefined);
  api.layTinNhan.mockResolvedValue([tin()]);
  let guiXong: (daGui: TinNhan) => void = () => undefined;
  api.guiTinNhan.mockReturnValue(new Promise((xong) => (guiXong = xong)));
  await ve(<ChiTietChatScreen cuocTroChuyenId="h1" />);
  await screen.findByText('Chào bạn');
  expect(cuon).not.toHaveBeenCalled();

  await fireEvent.changeText(screen.getByPlaceholderText('Nhắn tin'), 'Tối nay nhé');
  await fireEvent.press(screen.getByLabelText('Gửi'));

  await screen.findByText('Tối nay nhé');
  expect(cuon).toHaveBeenCalledWith({ offset: 0, animated: true });
  await act(async () => guiXong(tin({ id: 't2', la_cua_toi: true, noi_dung: 'Tối nay nhé', thu_tu: 2 })));
  cuon.mockRestore();
});

describe('mở chat từ hồ sơ (chỉ biết người nhận)', () => {
  it('đã có hội thoại: hiện tên và tin cũ, không mở hội thoại mới trên server', async () => {
    api.layDanhSachHoiThoai.mockResolvedValue([hoiThoai({ id: 'h0', doi_phuong_id: 'u9' }), hoiThoai()]);
    api.layTinNhan.mockResolvedValue([tin()]);

    await ve(<ChiTietChatScreen nguoiNhanId="u2" />);

    expect(await screen.findByText('Chào bạn')).toBeTruthy();
    expect(screen.getByText('Đỗ Văn Nam')).toBeTruthy();
    expect(api.moHoiThoai).not.toHaveBeenCalled();
  });

  it('hội thoại nằm ở trang sau vẫn tìm ra', async () => {
    const trangDau = Array.from({ length: 50 }, (_, i) => hoiThoai({ id: `k${i}`, doi_phuong_id: `k${i}` }));
    api.layDanhSachHoiThoai.mockImplementation(async (_nhom, sau) => (sau ? [hoiThoai()] : trangDau));
    api.layTinNhan.mockResolvedValue([tin()]);

    await ve(<ChiTietChatScreen nguoiNhanId="u2" />);

    expect(await screen.findByText('Chào bạn')).toBeTruthy();
    expect(api.layDanhSachHoiThoai).toHaveBeenLastCalledWith(undefined, trangDau[49]);
  });

  it('danh sách đã ở cache thì dùng luôn, không hỏi lại', async () => {
    client.setQueryData(tinNhanKeys.hoiThoais('chinh'), { pages: [[hoiThoai()]], pageParams: [undefined] });
    api.layTinNhan.mockResolvedValue([tin()]);

    await ve(<ChiTietChatScreen nguoiNhanId="u2" />);

    expect(await screen.findByText('Chào bạn')).toBeTruthy();
    expect(api.layDanhSachHoiThoai).not.toHaveBeenCalled();
  });

  it('chưa từng nhắn: hiện tên người nhận, gửi tin đầu bằng người nhận', async () => {
    api.layNguoiSapNhan.mockResolvedValue({ ten_hien_thi: 'Lê Thu', anh_dai_dien_tep_tin_id: null });
    api.guiTinNhan.mockResolvedValue(tin({ la_cua_toi: true }));

    await ve(<ChiTietChatScreen nguoiNhanId="u2" />);

    expect(await screen.findByText('Lê Thu')).toBeTruthy();
    expect(screen.getByText(/Hãy gửi tin nhắn đầu tiên/)).toBeTruthy();
    await fireEvent.changeText(screen.getByPlaceholderText('Nhắn tin'), 'Chào bạn');
    await fireEvent.press(screen.getByLabelText('Gửi'));
    await waitFor(() =>
      expect(api.guiTinNhan).toHaveBeenCalledWith(
        expect.objectContaining({ nguoi_nhan_id: 'u2', cuoc_tro_chuyen_id: undefined }),
      ),
    );
    expect(api.moHoiThoai).not.toHaveBeenCalled();
  });

  it('tin gửi lỗi từ hồ sơ vẫn thấy khi mở lại chat từ danh sách', async () => {
    api.layNguoiSapNhan.mockResolvedValue({ ten_hien_thi: 'Lê Thu', anh_dai_dien_tep_tin_id: null });
    api.guiTinNhan.mockRejectedValue(new Error('mất mạng'));
    const man = await ve(<ChiTietChatScreen nguoiNhanId="u2" />);
    await screen.findByText('Lê Thu');
    await fireEvent.changeText(screen.getByPlaceholderText('Nhắn tin'), 'Tin bị kẹt');
    await fireEvent.press(screen.getByLabelText('Gửi'));
    await screen.findByLabelText('Gửi lại');
    await man.unmount();

    await ve(<ChiTietChatScreen cuocTroChuyenId="h1" />);

    expect(await screen.findByText('Tin bị kẹt')).toBeTruthy();
    expect(screen.getByLabelText('Gửi lại')).toBeTruthy();
  });
});

describe('không tải được tin', () => {
  it('báo lỗi kèm nút thử lại, không mời gửi tin đầu tiên; tên lấy từ danh sách', async () => {
    client.setQueryData(tinNhanKeys.hoiThoais('chinh'), { pages: [[hoiThoai()]], pageParams: [undefined] });
    api.layHoiThoai.mockRejectedValue(new ApiError('mất mạng'));
    api.layTinNhan.mockRejectedValueOnce(new ApiError('mất mạng'));
    api.layTinNhan.mockResolvedValue([tin()]);

    await ve(<ChiTietChatScreen cuocTroChuyenId="h1" />);

    expect(await screen.findByText(/Không tải được tin nhắn/)).toBeTruthy();
    expect(screen.queryByText(/Hãy gửi tin nhắn đầu tiên/)).toBeNull();
    expect(screen.getByText('Đỗ Văn Nam')).toBeTruthy();

    await fireEvent.press(screen.getByText('Thử lại'));
    expect(await screen.findByText('Chào bạn')).toBeTruthy();
  });
});

describe('tin quá dài', () => {
  it('hơn 4000 ký tự thì báo rõ và khóa nút gửi', async () => {
    await ve(<ChiTietChatScreen cuocTroChuyenId="h1" />);
    const o = await screen.findByPlaceholderText('Nhắn tin');

    await fireEvent.changeText(o, 'a'.repeat(4001));
    expect(screen.getByText('Tin nhắn tối đa 4000 ký tự (đang 4001).')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Gửi'));
    expect(api.guiTinNhan).not.toHaveBeenCalled();

    await fireEvent.changeText(o, 'a'.repeat(4000));
    expect(screen.queryByText(/Tin nhắn tối đa/)).toBeNull();
  });

  it('tin chữ bị server từ chối thì bỏ được', async () => {
    api.guiTinNhan.mockRejectedValue(new ApiError('Không gửi được tin này.', 422));
    await ve(<ChiTietChatScreen cuocTroChuyenId="h1" />);
    await fireEvent.changeText(await screen.findByPlaceholderText('Nhắn tin'), 'hỏng');
    await fireEvent.press(screen.getByLabelText('Gửi'));

    expect(await screen.findByText(/Không gửi được tin này\./)).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Bỏ tin này'));
    expect(screen.queryByText('hỏng')).toBeNull();
  });
});

describe('hội thoại bị từ chối', () => {
  it.each([
    [true, 'Cuộc trò chuyện này chưa được chấp nhận nên bạn chưa thể nhắn tiếp.'],
    [false, 'Bạn đã từ chối tin nhắn chờ này.'],
  ])('người khởi tạo %s thấy câu giải thích, ô nhập khóa', async (la_nguoi_khoi_tao, cau) => {
    api.layHoiThoai.mockResolvedValue(hoiThoai({ trang_thai_hoi_thoai: 'tu_choi', la_nguoi_khoi_tao }));
    await ve(<ChiTietChatScreen cuocTroChuyenId="h1" />);

    expect(await screen.findByText(cau)).toBeTruthy();
    expect(screen.getByPlaceholderText('Không thể nhắn tin').props.editable).toBe(false);
  });
});

describe('giờ và ngày của tin', () => {
  it('mỗi tin có giờ gửi, mỗi ngày một nhãn', async () => {
    api.layTinNhan.mockResolvedValue([
      tin(),
      tin({ id: 't2', thu_tu: 2, noi_dung: 'Hai', ngay_gui: new Date(2026, 11, 11, 9, 30).toISOString() }),
      tin({ id: 't3', thu_tu: 3, noi_dung: 'Ba', ngay_gui: new Date(2026, 11, 12, 7, 0).toISOString() }),
    ]);
    await ve(<ChiTietChatScreen cuocTroChuyenId="h1" />);

    expect(await screen.findByText('08:05')).toBeTruthy();
    expect(screen.getByText('09:30')).toBeTruthy();
    expect(screen.getAllByText('11/12/2026')).toHaveLength(1);
    expect(screen.getAllByText('12/12/2026')).toHaveLength(1);
  });

  it('nhãn hôm nay, hôm qua và chỗ đặt nhãn (danh sách mới nhất trước)', () => {
    const luc = (ngay: number, gio: number) => new Date(2026, 11, ngay, gio).toISOString();
    const bayGio = new Date(2026, 11, 30, 10);
    expect(nhanNgay(luc(30, 1), bayGio)).toBe('Hôm nay');
    expect(nhanNgay(luc(29, 23), bayGio)).toBe('Hôm qua');
    expect(nhanNgay(luc(5, 8), bayGio)).toBe('05/12/2026');
    expect([...viTriDauNgay([luc(30, 9), luc(30, 8), luc(29, 8)])]).toEqual([1, 2]);
  });
});

describe('tệp đang kiểm duyệt', () => {
  const tinAnh = tin({ noi_dung: null, loai_tin_nhan: 'tep_tin', tep_tin_id: 'f1', loai_tep: 'anh' });

  it('hiện "Đang kiểm duyệt" rồi tự hiện ảnh khi được duyệt', async () => {
    api.layTinNhan.mockResolvedValue([tinAnh]);
    layUrl.mockRejectedValueOnce(new Error('Không lấy được URL tệp'));
    layUrl.mockResolvedValue({ url: 'https://kho.test/f1', hetHanMs: Date.now() + 600_000 });
    await ve(<ChiTietChatScreen cuocTroChuyenId="h1" />);

    expect(await screen.findByText('Đang kiểm duyệt')).toBeTruthy();
    expect(await screen.findByLabelText('Ảnh trong tin nhắn', {}, { timeout: 6000 })).toBeTruthy();
    expect(screen.queryByText('Đang kiểm duyệt')).toBeNull();
  }, 15_000);

  it('mất mạng thì nói tải lỗi, chạm để thử lại', async () => {
    api.layTinNhan.mockResolvedValue([tinAnh]);
    layUrl.mockRejectedValueOnce(new ApiError('mất mạng'));
    layUrl.mockResolvedValue({ url: 'https://kho.test/f1', hetHanMs: Date.now() + 600_000 });
    await ve(<ChiTietChatScreen cuocTroChuyenId="h1" />);

    await fireEvent.press(await screen.findByText('Không tải được. Chạm để thử lại'));
    expect(await screen.findByLabelText('Ảnh trong tin nhắn')).toBeTruthy();
  });

  it('số lần tự hỏi lại có giới hạn, giãn dần', () => {
    expect(choHoiLai(1)).toBe(3000);
    expect(choHoiLai(2)).toBe(4500);
    expect(choHoiLai(SO_LAN_HOI_LAI - 1)).toBe(20_000);
    expect(choHoiLai(SO_LAN_HOI_LAI)).toBe(false);
  });
});

describe('hội thoại đang mở', () => {
  it('chỉ tính khi màn chat đang hiện, đóng màn thì thôi', async () => {
    const man = await ve(<ChiTietChatScreen cuocTroChuyenId="h1" />);
    await screen.findByText('Đỗ Văn Nam');
    expect(layHoiThoaiDangMo()).toBe('h1');
    await man.unmount();
    expect(layHoiThoaiDangMo()).toBeNull();
  });

  it('tới lượt báo đã xem mà app ở nền: quay lại app thì báo', async () => {
    const goc = AppState.currentState;
    const nghe: ((trangThai: 'active') => void)[] = [];
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_loai, xuLy) => {
      nghe.push(xuLy as never);
      return { remove: jest.fn() } as never;
    });
    try {
      AppState.currentState = 'background';
      api.layTinNhan.mockResolvedValue([tin()]);
      await ve(<ChiTietChatScreen cuocTroChuyenId="h1" />);
      await screen.findByText('Chào bạn');
      await act(async () => new Promise((giai) => setTimeout(giai, 50)));
      expect(api.danhDauDaDoc).not.toHaveBeenCalled();

      AppState.currentState = 'active';
      await act(async () => nghe.forEach((xuLy) => xuLy('active')));

      await waitFor(() => expect(api.danhDauDaDoc).toHaveBeenCalledWith('h1'));
    } finally {
      AppState.currentState = goc;
    }
  });
});

describe('danh sách tin nhắn', () => {
  it('tab Tất cả nhắc có tin nhắn chờ, bấm thì sang tab Tin nhắn chờ', async () => {
    api.layDanhSachHoiThoai.mockImplementation(async (nhom) =>
      nhom === 'cho'
        ? [hoiThoai({ id: 'c9', doi_phuong_ten: 'Người lạ', trang_thai_hoi_thoai: 'dang_cho', la_nguoi_khoi_tao: false })]
        : [hoiThoai()],
    );
    await ve(<DanhSachTinNhanScreen />);

    await fireEvent.press(await screen.findByText('Bạn có 1 tin nhắn chờ'));
    expect(await screen.findByText('Người lạ')).toBeTruthy();
    expect(screen.queryByText('Bạn có 1 tin nhắn chờ')).toBeNull();
  });

  it('tìm không dấu ra tên có dấu; không thấy thì nói không tìm thấy', async () => {
    api.layDanhSachHoiThoai.mockImplementation(async (nhom) => (nhom === 'cho' ? [] : [hoiThoai({ doi_phuong_username: 'nam.do' })]));
    await ve(<DanhSachTinNhanScreen />);
    await screen.findByText('Đỗ Văn Nam');
    const o = screen.getByPlaceholderText(/Tìm tin nhắn/);

    await fireEvent.changeText(o, 'do van');
    expect(screen.getByText('Đỗ Văn Nam')).toBeTruthy();
    await fireEvent.changeText(o, '@nam.do');
    expect(screen.getByText('Đỗ Văn Nam')).toBeTruthy();
    await fireEvent.changeText(o, 'zzz');
    expect(screen.getByText('Không tìm thấy cuộc trò chuyện nào.')).toBeTruthy();
  });
});

it('chữ đang gõ dở còn nguyên khi rời chat rồi mở lại, gửi xong thì ô trống', async () => {
  api.guiTinNhan.mockResolvedValue(tin({ id: 't2', la_cua_toi: true, noi_dung: 'Đang gõ dở', thu_tu: 2 }));
  const man = await ve(<ChiTietChatScreen cuocTroChuyenId="h1" />);
  await fireEvent.changeText(await screen.findByPlaceholderText('Nhắn tin'), 'Đang gõ dở');
  await man.unmount();

  const lan2 = await ve(<ChiTietChatScreen cuocTroChuyenId="h1" />);
  expect((await screen.findByPlaceholderText('Nhắn tin')).props.value).toBe('Đang gõ dở');
  await fireEvent.press(screen.getByLabelText('Gửi'));
  await waitFor(() => expect(api.guiTinNhan).toHaveBeenCalledTimes(1));
  await lan2.unmount();

  await ve(<ChiTietChatScreen cuocTroChuyenId="h1" />);
  expect((await screen.findByPlaceholderText('Nhắn tin')).props.value).toBe('');
});

it('phản hồi chưa về mà danh sách đã có tin mình gửi thì chỉ còn một bong bóng, không báo "Gửi lỗi"', async () => {
  api.layTinNhan.mockResolvedValue([tin()]);
  let hong: (loi: Error) => void = () => undefined;
  api.guiTinNhan.mockReturnValue(new Promise((_xong, tuChoi) => (hong = tuChoi)));
  await ve(<ChiTietChatScreen cuocTroChuyenId="h1" />);
  await screen.findByText('Chào bạn');
  await fireEvent.changeText(screen.getByPlaceholderText('Nhắn tin'), 'treo');
  await fireEvent.press(screen.getByLabelText('Gửi'));
  await waitFor(() => expect(api.guiTinNhan).toHaveBeenCalledTimes(1));
  const ma = api.guiTinNhan.mock.calls[0]![0].ma_tin_nhan_client;

  await act(async () => {
    client.setQueryData(
      tinNhanKeys.tinNhans('h1'),
      [tin(), tin({ id: 't2', la_cua_toi: true, noi_dung: 'treo', thu_tu: 2, thu_tu_thay_doi: 2, ma_tin_nhan_client: ma })],
    );
    await new Promise((xong) => setTimeout(xong, 20));
  });
  expect(screen.getAllByText('treo')).toHaveLength(1);

  await act(async () => hong(new Error('quá giờ')));
  expect(screen.getAllByText('treo')).toHaveLength(1);
  expect(screen.queryByText(/Gửi lỗi/)).toBeNull();
});

it('mở chat từ danh sách hay từ hồ sơ vẫn là một nháp', async () => {
  api.layDanhSachHoiThoai.mockResolvedValue([hoiThoai()]);
  const tuDanhSach = await ve(<ChiTietChatScreen cuocTroChuyenId="h1" />);
  await fireEvent.changeText(await screen.findByPlaceholderText('Nhắn tin'), 'gõ dở');
  await tuDanhSach.unmount();

  await ve(<ChiTietChatScreen nguoiNhanId={hoiThoai().doi_phuong_id!} />);
  expect((await screen.findByPlaceholderText('Nhắn tin')).props.value).toBe('gõ dở');
});
