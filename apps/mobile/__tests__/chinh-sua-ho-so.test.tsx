import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, BackHandler } from 'react-native';
import { ApiError } from '@/core/api/api-error';
import { type HoSo, profileApi } from '@/features/profile/api/profile-api';
import { ChinhSuaHoSoScreen } from '@/features/profile/screens/chinh-sua-ho-so-screen';
import { danhMucApi } from '@/shared/api/danh-muc-api';
import { ThemeProvider } from '@/shared/theme/theme';
import { ToastChung } from '@/shared/ui-kit';

const mockRouter = {
  back: jest.fn(),
  push: jest.fn(),
  replace: jest.fn(),
  canGoBack: () => true,
};
let mockThamSo: { muc?: string } = {};
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => mockRouter,
  useLocalSearchParams: () => mockThamSo,
  Redirect: () => null,
}));

jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true, status: 'granted' })),
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///a.jpg', mimeType: 'image/jpeg' }],
  })),
}));
const mockTaiTep = jest.fn();
jest.mock('@/shared/file/file-uploader', () => ({
  ...jest.requireActual('@/shared/file/file-uploader'),
  uploadMultipartFile: (...doi: unknown[]) => mockTaiTep(...doi),
}));

const mockCuonToi = jest.fn();
jest.mock('@/features/profile/hooks/use-cuon-toi-o', () => ({
  useCuonToiO: () => ({
    cuonRef: { current: null },
    ghiViTri: () => () => undefined,
    cuonToi: mockCuonToi,
  }),
}));

const hocVien: HoSo = {
  loai_nguoi_dung: 'hoc_vien',
  ten_hien_thi: 'Minh Anh',
  ngay_sinh: null,
  gioi_tinh: 'nu',
  trinh_do_tap: 'co_nen_tang',
  muc_tieu_tap_luyen: 'tang_co',
  khu_vuc_hoat_dong: null,
  chuyen_mon: null,
  so_nam_kinh_nghiem: null,
  gioi_thieu: 'Chào mọi người',
  trang_thai_xac_minh: 'chua_xac_minh',
  chi_so_co_the: { ngay_do: '2026-11-16T00:00:00Z', chieu_cao_cm: 172.5, can_nang_kg: 70 },
  chung_chi: null,
};
const pt: HoSo = {
  ...hocVien,
  loai_nguoi_dung: 'pt',
  chuyen_mon: ['tang_co'],
  so_nam_kinh_nghiem: 3,
  chi_so_co_the: null,
};

const item = (ma: string, ten: string) => ({
  ma,
  ten,
  mo_ta: null,
  cap: 1,
  danh_muc_cap_tren_id: null,
});

let alert: jest.SpyInstance;

beforeEach(() => {
  mockThamSo = {};
  jest.clearAllMocks();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  jest.spyOn(danhMucApi, 'get').mockResolvedValue([
    { ma_dinh_danh: 'muc_tieu_tap_luyen', items: [item('tang_co', 'Tăng cơ')] },
    { ma_dinh_danh: 'trinh_do_tap', items: [item('co_nen_tang', 'Có nền tảng')] },
    { ma_dinh_danh: 'chuyen_mon_pt', items: [item('tang_co', 'Tăng cơ')] },
  ]);
});
afterEach(() => jest.restoreAllMocks());

async function moMan(hoSo: HoSo) {
  jest.spyOn(profileApi, 'get').mockResolvedValue(hoSo);
  const save = jest.spyOn(profileApi, 'save').mockResolvedValue(hoSo);
  await render(
    <QueryClientProvider
      client={
        new QueryClient({
          defaultOptions: { queries: { retry: false, gcTime: Infinity } },
        })
      }
    >
      <ThemeProvider>
        <ChinhSuaHoSoScreen />
        <ToastChung />
      </ThemeProvider>
    </QueryClientProvider>,
  );
  expect(await screen.findByDisplayValue('Minh Anh')).toBeTruthy();
  return save;
}

const luu = () => fireEvent.press(screen.getByRole('button', { name: 'Lưu thay đổi' }));

test('chưa chọn mục tiêu, trình độ thì báo lỗi dưới ô và cuộn tới, không tự lấy lựa chọn đầu tiên', async () => {
  const save = await moMan({ ...hocVien, muc_tieu_tap_luyen: null, trinh_do_tap: null });

  await luu();

  expect(screen.getByText('Vui lòng chọn mục tiêu tập luyện.')).toBeTruthy();
  expect(screen.getByText('Vui lòng chọn trình độ tập.')).toBeTruthy();
  expect(mockCuonToi).toHaveBeenCalledWith('muc_tieu_tap_luyen');
  expect(save).not.toHaveBeenCalled();
});

test.each([
  ['175', 'abc', '70', 'Chiều cao phải là số.', 'chieu_cao_cm'],
  ['175', '20', '70', 'Chiều cao phải trong khoảng 100–250 cm.', 'chieu_cao_cm'],
  ['68', '', '172,5', 'Vui lòng nhập cân nặng.', 'can_nang_kg'],
  ['68', '1000', '172,5', 'Cân nặng phải trong khoảng 20–300 kg.', 'can_nang_kg'],
])('ô số đo (gợi ý %s) nhập "%s" bị chặn: %s', async (o, giaTri, _khac, cau, oLoi) => {
  const save = await moMan(hocVien);

  await fireEvent.changeText(screen.getByPlaceholderText(o), giaTri);
  await luu();

  expect(screen.getByText(cau)).toBeTruthy();
  expect(mockCuonToi).toHaveBeenCalledWith(oLoi);
  expect(save).not.toHaveBeenCalled();

  await fireEvent.changeText(screen.getByPlaceholderText(o), '1');
  expect(screen.queryByText(cau)).toBeNull();
});

test('số đo dùng dấu phẩy; lưu xong báo "Đã lưu hồ sơ." rồi quay lại, không hỏi bỏ thay đổi', async () => {
  const save = await moMan(hocVien);
  expect(screen.getByDisplayValue('172,5')).toBeTruthy();

  await fireEvent.changeText(screen.getByPlaceholderText('68'), '68,4');
  await fireEvent(
    screen.getByRole('switch', { name: 'Công khai chiều cao, cân nặng và tiến độ' }),
    'valueChange',
    true,
  );
  await fireEvent.changeText(screen.getByPlaceholderText('https://...'), 'gymbase.vn/pt');
  await luu();

  expect(await screen.findByText('Đã lưu hồ sơ.')).toBeTruthy();
  const gui = save.mock.calls[0]![0];
  expect(gui).toMatchObject({ chieu_cao_cm: 172.5, can_nang_kg: 68.4, cong_khai_chi_so: true });
  expect(JSON.parse(gui.lien_ket!)).toMatchObject({ website: 'https://gymbase.vn/pt' });
  expect(mockRouter.back).toHaveBeenCalledTimes(1);
  expect(alert).not.toHaveBeenCalled();
});

test('website sai thì báo ngay dưới ô', async () => {
  const save = await moMan(hocVien);

  await fireEvent.changeText(screen.getByPlaceholderText('https://...'), 'khong phai web');
  await luu();

  expect(screen.getByText('Website chưa đúng, ví dụ https://gymbase.vn.')).toBeTruthy();
  expect(mockCuonToi).toHaveBeenCalledWith('lien_ket');
  expect(save).not.toHaveBeenCalled();
});

test('PT để trống số đo vẫn lưu được', async () => {
  const save = await moMan(pt);

  await luu();

  await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  expect(save.mock.calls[0]![0].chieu_cao_cm).toBeUndefined();
});

test('lỗi server của một ô hiện dưới ô đó; lỗi chung hiện cạnh nút Lưu', async () => {
  const save = await moMan(hocVien);
  save.mockRejectedValueOnce(
    new ApiError('Dữ liệu không hợp lệ.', 400, 'VALIDATION_ERROR', {
      ten_nguoi_dung: ['Tên người dùng đã có người dùng.'],
    }),
  );

  await luu();
  expect(await screen.findByText('Tên người dùng đã có người dùng.')).toBeTruthy();
  expect(mockCuonToi).toHaveBeenCalledWith('ten_nguoi_dung');
  expect(screen.queryByText('Dữ liệu không hợp lệ.')).toBeNull();

  save.mockRejectedValueOnce(new ApiError('Mất kết nối.'));
  await luu();
  expect(await screen.findByText('Mất kết nối.')).toBeTruthy();
});

test('đang sửa dở: nút quay lại và nút Back của máy hỏi cùng một câu; chưa sửa thì thoát luôn', async () => {
  const nghe: (() => boolean | null | undefined)[] = [];
  jest.spyOn(BackHandler, 'addEventListener').mockImplementation((_ten, xuLy) => {
    nghe.push(xuLy as () => boolean);
    return { remove: () => void nghe.splice(nghe.indexOf(xuLy as () => boolean), 1) };
  });
  await moMan(hocVien);
  expect(nghe.at(-1)!()).toBe(false);

  await fireEvent.changeText(screen.getByDisplayValue('Minh Anh'), 'Minh Anh 2');
  await fireEvent.press(screen.getByLabelText('Quay lại'));
  let chan: unknown;
  await act(async () => {
    chan = nghe.at(-1)!();
  });

  expect(chan).toBe(true);
  expect(alert.mock.calls.map(([tieuDe]) => tieuDe)).toEqual(['Bỏ thay đổi?', 'Bỏ thay đổi?']);
  expect(mockRouter.back).not.toHaveBeenCalled();
});

test('mở từ "+ Thêm" chứng chỉ thì cuộn thẳng tới khối chứng chỉ, đúng một lần', async () => {
  mockThamSo = { muc: 'chung-chi' };
  await moMan(pt);
  const khoi = screen.getByText('Chứng chỉ & thành tích').parent!;
  const suKien = { nativeEvent: { layout: { x: 0, y: 900, width: 1, height: 1 } } };

  await fireEvent(khoi, 'layout', suKien);
  await fireEvent(khoi, 'layout', suKien);

  expect(mockCuonToi).toHaveBeenCalledTimes(1);
});

test('nút Xóa tài khoản nằm sau nút Lưu', async () => {
  await moMan(hocVien);
  const chu = JSON.stringify(screen.toJSON());

  expect(chu.indexOf('Xóa tài khoản')).toBeGreaterThan(chu.indexOf('Lưu thay đổi'));
});

async function moHopChungChi() {
  await fireEvent.press(screen.getByText('Thêm chứng chỉ / thành tích'));
  return screen.getByPlaceholderText('VD: Chứng chỉ HLV Thể hình quốc gia');
}
/** Bấm tải ảnh rồi giữ request đang chạy; gọi hàm trả về để tải xong. */
async function dangTaiAnh() {
  let xong: (tep: unknown) => void = () => undefined;
  mockTaiTep.mockReturnValueOnce(new Promise((resolve) => (xong = resolve)));
  await fireEvent.press(screen.getByText('Tải lên ảnh chứng chỉ'));
  await waitFor(() => expect(mockTaiTep).toHaveBeenCalled());
  return () => act(async () => xong({ file_id: 'tep-1' }));
}

test('ảnh chứng chỉ tải xong không xóa chữ gõ trong lúc tải', async () => {
  await moMan(pt);
  const ten = await moHopChungChi();
  const taiXong = await dangTaiAnh();
  await fireEvent.changeText(ten, 'NASM-CPT');
  await taiXong();

  expect(screen.getByDisplayValue('NASM-CPT')).toBeTruthy();
  expect(await screen.findByText('Đổi ảnh khác')).toBeTruthy();
});

test('hủy hộp chứng chỉ khi ảnh đang tải thì hộp không tự mở lại', async () => {
  await moMan(pt);
  await moHopChungChi();
  const taiXong = await dangTaiAnh();
  await fireEvent.press(screen.getByText('Hủy'));
  await taiXong();

  expect(screen.queryByText('Tên chứng chỉ *')).toBeNull();
});

test('xóa trắng tên người dùng đang có thì báo dưới ô; người chưa có vẫn lưu được', async () => {
  const save = await moMan({ ...hocVien, ten_nguoi_dung: 'minhanh' });
  await fireEvent.changeText(screen.getByDisplayValue('minhanh'), '  ');
  await luu();

  expect(screen.getByText('Vui lòng nhập tên người dùng.')).toBeTruthy();
  expect(mockCuonToi).toHaveBeenCalledWith('ten_nguoi_dung');
  expect(save).not.toHaveBeenCalled();
});
