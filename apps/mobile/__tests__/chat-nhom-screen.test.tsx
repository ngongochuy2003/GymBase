import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { AppState } from 'react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { ChiTietChatScreen, DanhSachTinNhanScreen, tinNhanApi } from '@/features/tin-nhan';
import type { CuocTroChuyen, ThanhVienNhom, TinNhan } from '@/features/tin-nhan';
import { cuocGoiApi } from '@/features/cuoc-goi/api/cuoc-goi-api';
import type { CuocGoi } from '@/features/cuoc-goi/types';
import { ThemeProvider } from '@/shared/theme/theme';

const mockRouterPush = jest.fn();

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
// Ionicons nạp font qua expo-font, không chạy được trong Jest.
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({
    push: mockRouterPush,
    back: jest.fn(),
    navigate: jest.fn(),
    canGoBack: () => true,
  }),
}));
jest.mock('@/shared/components/main-tab-bar', () => ({ MainTabBar: () => null }));
jest.mock('@/shared/navigation', () => ({
  ...jest.requireActual('@/shared/navigation/mo-man'),
  useHeaderActions: () => ({ rightActions: [], onActionPress: jest.fn() }),
}));
jest.mock('@/shared/components/main-header', () => ({ MainHeader: () => null }));
const mockBaoToast = jest.fn();
jest.mock('@/shared/ui-kit', () => ({
  AppHeader: () => null,
  baoToast: (cau: string) => mockBaoToast(cau),
}));
jest.mock('@/shared/components/user-avatar', () => ({ UserAvatar: () => null }));
jest.mock('@/features/tin-nhan/api/tin-nhan-api', () => ({
  tinNhanApi: {
    layDanhSachHoiThoai: jest.fn(),
    layHoiThoai: jest.fn(),
    layTinNhan: jest.fn(),
    taiBu: jest.fn(),
    layThanhVienNhom: jest.fn(),
    datTatThongBao: jest.fn(),
    danhDauDaDoc: jest.fn(),
    guiTinNhan: jest.fn(),
  },
}));
jest.mock('@/features/cuoc-goi/api/cuoc-goi-api', () => ({
  cuocGoiApi: { dangDienRa: jest.fn() },
}));
const api = jest.mocked(tinNhanApi);
const apiGoi = jest.mocked(cuocGoiApi);

const nhom = (khac: Partial<CuocTroChuyen> = {}): CuocTroChuyen => ({
  id: 'g1',
  loai_cuoc_tro_chuyen: 'nhom',
  trang_thai_hoi_thoai: 'da_chap_nhan',
  la_nguoi_khoi_tao: false,
  doi_phuong_id: null,
  doi_phuong_ten: null,
  doi_phuong_username: null,
  doi_phuong_vai_tro: null,
  doi_phuong_anh_id: null,
  tin_nhan_cuoi: 'Chào cả nhóm',
  ngay_cap_nhat: '2026-12-09T08:00:00Z',
  so_chua_doc: 0,
  bi_chan: false,
  la_ban_be: false,
  thu_tu_cuoi: 2,
  doi_phuong_doc_den: null,
  tat_thong_bao: false,
  ten_nhom: 'Nhóm Giảm mỡ',
  lo_trinh_id: 'l1',
  so_thanh_vien: 3,
  chi_doc: false,
  ...khac,
});

const tin = (n: number, khac: Partial<TinNhan> = {}): TinNhan => ({
  id: `t${n}`,
  cuoc_tro_chuyen_id: 'g1',
  nguoi_gui_id: 'pt',
  loai_tin_nhan: 'van_ban',
  noi_dung: `Tin số ${n}`,
  ngay_gui: `2026-12-09T08:0${n}:00Z`,
  la_cua_toi: false,
  thu_tu: n,
  thu_tu_thay_doi: n,
  da_xoa: false,
  ...khac,
});

const thanhViens: ThanhVienNhom[] = [
  {
    tai_khoan_id: 'pt',
    ten_hien_thi: 'Huấn luyện viên Lan',
    anh_dai_dien_tep_tin_id: null,
    la_toi: false,
    la_pt: true,
    ngay_doc_den: null,
  },
  {
    tai_khoan_id: 'me',
    ten_hien_thi: 'Tôi',
    anh_dai_dien_tep_tin_id: null,
    la_toi: true,
    la_pt: false,
    ngay_doc_den: null,
  },
  {
    tai_khoan_id: 'hv',
    ten_hien_thi: 'Học viên Nam',
    anh_dai_dien_tep_tin_id: null,
    la_toi: false,
    la_pt: false,
    ngay_doc_den: '2026-12-09T09:00:00Z',
  },
];

function wrapper() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <ThemeProvider>
        <QueryClientProvider client={client}>{children}</QueryClientProvider>
      </ThemeProvider>
    );
  }
  return Wrapper;
}

function moChat(h: CuocTroChuyen, tins: TinNhan[]) {
  api.layHoiThoai.mockResolvedValue(h);
  api.layTinNhan.mockResolvedValue(tins);
  api.layThanhVienNhom.mockResolvedValue(thanhViens);
  return render(<ChiTietChatScreen cuocTroChuyenId="g1" />, { wrapper: wrapper() });
}

beforeEach(() => {
  jest.resetAllMocks();
  // resetAllMocks xóa cả AppState giả của react-native.
  jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() });
  api.danhDauDaDoc.mockResolvedValue(undefined);
  api.datTatThongBao.mockResolvedValue(undefined);
});

describe('khung chat nhóm', () => {
  it('hiện tên nhóm, số thành viên và tên người gửi trên tin của người khác', async () => {
    await moChat(nhom(), [tin(1), tin(2, { nguoi_gui_id: 'hv', noi_dung: 'Em chào thầy' })]);

    expect(await screen.findByText('Nhóm Giảm mỡ')).toBeTruthy();
    expect(screen.getByText('3 thành viên')).toBeTruthy();
    expect(await screen.findByText('Huấn luyện viên Lan')).toBeTruthy();
    expect(await screen.findByText('Học viên Nam')).toBeTruthy();
    expect(screen.getByText('Em chào thầy')).toBeTruthy();
  });

  it('dưới tin cuối của tôi ghi số người đã xem, bấm mở danh sách người đã xem', async () => {
    await moChat(nhom(), [
      tin(1),
      tin(2, { nguoi_gui_id: 'me', la_cua_toi: true, noi_dung: 'Em đã tập xong' }),
    ]);

    const dong = await screen.findByText('Đã xem bởi 1');
    fireEvent.press(dong);

    expect(await screen.findByText('Học viên Nam')).toBeTruthy();
    expect(screen.queryByText('Chưa có ai xem tin này.')).toBeNull();
  });

  it('nhóm chỉ đọc không có ô nhập, có thông báo chỉ đọc', async () => {
    await moChat(nhom({ chi_doc: true }), [tin(1)]);

    expect(await screen.findByText('Lộ trình đã kết thúc, nhóm chỉ còn để đọc lại.')).toBeTruthy();
    expect(screen.queryByPlaceholderText('Nhắn tin')).toBeNull();
    expect(screen.getByText(/Chỉ đọc/)).toBeTruthy();
  });

  it('nhóm đang mở có ô nhập tin', async () => {
    await moChat(nhom(), [tin(1)]);
    expect(await screen.findByPlaceholderText('Nhắn tin')).toBeTruthy();
  });

  it('bấm chuông trên đầu màn tắt chuông nhóm rồi bật lại', async () => {
    await moChat(nhom(), [tin(1)]);
    // Server ghi nhận: lần đọc lại sau đó trả đúng trạng thái chuông mới.
    api.datTatThongBao.mockImplementation(async (_id, tat) => {
      api.layHoiThoai.mockResolvedValue(nhom({ tat_thong_bao: tat }));
    });

    fireEvent.press(await screen.findByLabelText('Tắt chuông nhóm'));
    await waitFor(() => expect(api.datTatThongBao).toHaveBeenCalledWith('g1', true));
    fireEvent.press(await screen.findByLabelText('Bật chuông nhóm'));
    await waitFor(() => expect(api.datTatThongBao).toHaveBeenLastCalledWith('g1', false));
  });

  it('tắt chuông lỗi thì trả chuông về như cũ', async () => {
    api.datTatThongBao.mockRejectedValue(new Error('lỗi'));
    await moChat(nhom(), [tin(1)]);

    fireEvent.press(await screen.findByLabelText('Tắt chuông nhóm'));
    await waitFor(() => expect(screen.getByLabelText('Tắt chuông nhóm')).toBeTruthy());
    await waitFor(() => expect(mockBaoToast).toHaveBeenCalledTimes(1));
  });

  it('mở màn thông tin nhóm từ nút thông tin', async () => {
    await moChat(nhom(), [tin(1)]);

    fireEvent.press(await screen.findByLabelText('Thông tin cuộc trò chuyện'));
    expect(mockRouterPush).toHaveBeenCalledWith({ pathname: '/thong-tin-chat', params: { id: 'g1' } });
  });
});

describe('gọi nhóm trong khung chat', () => {
  const dangGoi = (khac: Partial<CuocGoi> = {}): CuocGoi => ({
    id: 'cg1',
    cuoc_tro_chuyen_id: 'g1',
    nguoi_goi_id: 'pt',
    loai: 'video',
    trang_thai: 'dang_goi',
    ket_qua: null,
    ngay_tao: '2026-12-09T08:00:00Z',
    ngay_het_han: '2026-12-09T08:00:30Z',
    ngay_bat_dau: '2026-12-09T08:00:10Z',
    ngay_ket_thuc: null,
    la_nguoi_goi: false,
    phong: null,
    ...khac,
  });

  it('nhóm có nút gọi thoại và gọi video', async () => {
    apiGoi.dangDienRa.mockResolvedValue(null);
    await moChat(nhom(), [tin(1)]);

    expect(await screen.findByLabelText('Gọi thoại')).toBeTruthy();
    expect(screen.getByLabelText('Gọi video')).toBeTruthy();
    expect(screen.queryByText('Tham gia')).toBeNull();
  });

  it('nhóm đang có cuộc gọi: hiện dòng và nút Tham gia', async () => {
    apiGoi.dangDienRa.mockResolvedValue(dangGoi());
    await moChat(nhom(), [tin(1)]);

    expect(await screen.findByText('Nhóm đang gọi video')).toBeTruthy();
    expect(screen.getByLabelText('Tham gia cuộc gọi nhóm')).toBeTruthy();
    expect(apiGoi.dangDienRa).toHaveBeenCalledWith('g1');
  });

  it('nhóm chỉ đọc: không có nút gọi, không hỏi cuộc gọi đang diễn ra', async () => {
    await moChat(nhom({ chi_doc: true }), [tin(1)]);

    expect(await screen.findByText('Nhóm Giảm mỡ')).toBeTruthy();
    expect(screen.getByLabelText('Gọi thoại').props.accessibilityState?.disabled).toBe(true);
    expect(apiGoi.dangDienRa).not.toHaveBeenCalled();
  });
});

describe('gửi vào nhóm vừa chuyển chỉ đọc', () => {
  it('gửi lỗi thì đọc lại hội thoại và thay ô nhập bằng thông báo chỉ đọc', async () => {
    await moChat(nhom(), [tin(1)]);
    api.guiTinNhan.mockImplementation(async () => {
      api.layHoiThoai.mockResolvedValue(nhom({ chi_doc: true }));
      throw new Error('422 GROUP_CHAT_READ_ONLY');
    });

    const o = await screen.findByPlaceholderText('Nhắn tin');
    await fireEvent.changeText(o, 'xin chào');
    await fireEvent.press(screen.getByLabelText('Gửi'));

    expect(await screen.findByText('Lộ trình đã kết thúc, nhóm chỉ còn để đọc lại.')).toBeTruthy();
  });
});

describe('danh sách có nhóm', () => {
  const rieng: CuocTroChuyen = nhom({
    id: 'c1',
    loai_cuoc_tro_chuyen: 'truc_tiep',
    doi_phuong_id: 'u2',
    doi_phuong_ten: 'Trần Văn B',
    doi_phuong_vai_tro: 'pt',
    ten_nhom: null,
    tin_nhan_cuoi: 'Chào bạn',
  });

  it('hiện cả nhóm và chat riêng; chip Nhóm chỉ còn nhóm', async () => {
    api.layDanhSachHoiThoai.mockResolvedValue([nhom({ tat_thong_bao: true }), rieng]);
    await render(<DanhSachTinNhanScreen />, { wrapper: wrapper() });

    expect(await screen.findByText('Nhóm Giảm mỡ')).toBeTruthy();
    expect(screen.getByText('Trần Văn B')).toBeTruthy();

    await fireEvent.press(screen.getByText('Nhóm'));
    expect(screen.getByText('Nhóm Giảm mỡ')).toBeTruthy();
    expect(screen.queryByText('Trần Văn B')).toBeNull();
  });

  it('đủ một trang thì tải thêm từ hội thoại cuối', async () => {
    const trangDau = Array.from({ length: 50 }, (_, i) => nhom({ id: `g${i}`, ten_nhom: `Nhóm ${i}` }));
    api.layDanhSachHoiThoai.mockImplementation(async (_nhom, sau) => (sau ? [rieng] : trangDau));
    await render(<DanhSachTinNhanScreen />, { wrapper: wrapper() });
    await screen.findByText('Nhóm 0');

    // Chip PT của tôi không có gì ở trang đầu nên phải tự tải tiếp.
    await fireEvent.press(screen.getByText('PT của tôi'));
    expect(await screen.findByText('Trần Văn B')).toBeTruthy();
    expect(api.layDanhSachHoiThoai).toHaveBeenCalledWith('chinh', trangDau[49]);
  });

  it('chip PT của tôi không lẫn nhóm', async () => {
    api.layDanhSachHoiThoai.mockResolvedValue([nhom(), rieng]);
    await render(<DanhSachTinNhanScreen />, { wrapper: wrapper() });
    await screen.findByText('Nhóm Giảm mỡ');

    await fireEvent.press(screen.getByText('PT của tôi'));
    expect(screen.queryByText('Nhóm Giảm mỡ')).toBeNull();
    expect(screen.getByText('Trần Văn B')).toBeTruthy();
  });
});
