import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, Linking } from 'react-native';
import { ApiError } from '@/core/api/api-error';
import { ketNoiApi } from '@/features/ket-noi/api/ket-noi-api';
import { loTrinhApi } from '@/features/lo-trinh/api/lo-trinh-api';
import { type HoSoCongKhai, profileApi } from '@/features/profile/api/profile-api';
import { HoSoNguoiDungScreen } from '@/features/profile/screens/ho-so-nguoi-dung-screen';
import { danhMucApi } from '@/shared/api/danh-muc-api';
import { quyenHanApi } from '@/shared/api/quyen-han-api';
import * as fileUrl from '@/shared/file/file-url';
import { ThemeProvider } from '@/shared/theme/theme';

// Hồ sơ kéo theo public API của lo-trinh, mà module đó dùng reanimated; trong test dùng bản giả.
jest.mock('react-native-reanimated', () =>
  jest.requireActual('react-native-reanimated/mock'));
const mockRouter = { back: jest.fn(), push: jest.fn(), navigate: jest.fn() };
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => mockRouter,
}));
jest.mock('@/core/auth/session', () => ({
  useSession: () => ({ user: { id: 'toi' }, status: 'authenticated' }),
}));

const hocVien: HoSoCongKhai = {
  tai_khoan_id: 'toi',
  la_chinh_chu: true,
  loai_nguoi_dung: 'hoc_vien',
  view_hien_thi: 'hoc_vien',
  ten_hien_thi: 'Minh Anh',
  ten_nguoi_dung: null,
  gioi_thieu: null,
  khu_vuc_hoat_dong: null,
  anh_dai_dien_tep_tin_id: null,
  anh_bia_tep_tin_id: null,
  lien_ket: null,
  chuyen_mon: null,
  so_nam_kinh_nghiem: null,
  hinh_thuc_huan_luyen: null,
  trang_thai_xac_minh: 'chua_xac_minh',
  trinh_do_tap: 'moi_bat_dau',
  muc_tieu_tap_luyen: 'giam_mo',
  cong_khai_chi_so: true,
  chi_so_co_the: { ngay_do: '2026-11-16T00:00:00Z', chieu_cao_cm: 172.5, can_nang_kg: 68.4 },
  so_ban_be: 0,
  so_dang_theo_doi: 0,
  so_nguoi_theo_doi: 0,
  tien_do: {
    can_nang_hien_tai_kg: 68.4,
    chenh_lech_can_nang_kg: 0.1 + 0.2,
    so_lan_do: 2,
    so_tuan_theo_doi: 3,
  },
};
const nguoiKhac: HoSoCongKhai = { ...hocVien, tai_khoan_id: 'kia', la_chinh_chu: false };
const ptKhac: HoSoCongKhai = {
  ...nguoiKhac,
  loai_nguoi_dung: 'pt',
  view_hien_thi: 'pt',
  chung_chi_thanh_tich: [
    { id: 'c1', ten: 'NASM-CPT', noi_cap: 'NASM', nam: '2020', tep_tin_id: 'anh' },
    { id: 'c2', ten: 'ACE', noi_cap: 'ACE Fitness', nam: null, tep_tin_id: 'pdf' },
  ],
};

let alert: jest.SpyInstance;

beforeEach(() => {
  jest.clearAllMocks();
  alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  jest.spyOn(danhMucApi, 'get').mockResolvedValue([]);
  jest.spyOn(quyenHanApi, 'get').mockResolvedValue({ la_pt_da_xac_minh: false });
  jest.spyOn(loTrinhApi, 'cuaToi').mockResolvedValue({
    loi_moi: [],
    dang_thuc_hien: [],
    da_ket_thuc: [],
  } as never);
  jest.spyOn(fileUrl, 'layUrlTep').mockImplementation(async (id) => ({
    url: `https://tep/${id}`,
    mime: id === 'pdf' ? 'application/pdf' : 'image/jpeg',
    hetHanMs: Date.now() + 900_000,
  }));
});
afterEach(() => jest.restoreAllMocks());

function ketBan(trangThai: string, loiMoiId: string | null = null) {
  jest.spyOn(ketNoiApi, 'layTrangThai').mockResolvedValue({
    trang_thai_ket_ban: trangThai,
    loi_moi_id: loiMoiId,
    dang_theo_doi: false,
  } as never);
}

async function moMan(hoSo: HoSoCongKhai) {
  jest.spyOn(profileApi, 'getCongKhai').mockResolvedValue(hoSo);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity } },
  });
  await render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <HoSoNguoiDungScreen taiKhoanId={hoSo.tai_khoan_id} />
      </ThemeProvider>
    </QueryClientProvider>,
  );
  expect(await screen.findByText('Minh Anh')).toBeTruthy();
}

test('hồ sơ của mình: nhãn "Trình độ tập", số gọn kiểu Việt, có thẻ lộ trình đang tham gia', async () => {
  await moMan(hocVien);

  expect(screen.getByText('Trình độ tập')).toBeTruthy();
  expect(screen.getByText('172,5 cm')).toBeTruthy();
  expect(screen.getByText('68,4 kg')).toBeTruthy();
  expect(screen.getByText('+0,3 kg')).toBeTruthy();
  expect(screen.getByText('Đã theo dõi')).toBeTruthy();
  expect(screen.getByText('Lộ trình đang tham gia')).toBeTruthy();
});

test('xem hồ sơ người khác không có thẻ "Lộ trình đang tham gia"', async () => {
  ketBan('chua_ket_ban');
  await moMan(nguoiKhac);

  expect(screen.getByText('Tiến độ gần đây')).toBeTruthy();
  expect(screen.queryByText('Lộ trình đang tham gia')).toBeNull();
});

test('danh mục đang tải thì chưa hiện tên mục tiêu tạm', async () => {
  let tra: (nhom: never[]) => void = () => undefined;
  jest.mocked(danhMucApi.get).mockReturnValue(new Promise((resolve) => (tra = resolve)));
  await moMan(hocVien);
  expect(screen.queryByText('Giảm mỡ')).toBeNull();

  await act(async () => tra([]));

  expect(await screen.findByText('Giảm mỡ')).toBeTruthy();
});

test('nút ghi cân nặng mở đúng nhiệm vụ hôm nay, ưu tiên nhiệm vụ chưa ghi', async () => {
  jest.mocked(loTrinhApi.cuaToi).mockResolvedValue({
    loi_moi: [],
    dang_thuc_hien: [loTrinh('lt1'), loTrinh('lt2')],
    da_ket_thuc: [],
  } as never);
  jest.spyOn(loTrinhApi, 'nhiemVu').mockImplementation(
    async (id) =>
      ({
        cac_ngay: [
          {
            nhiem_vu: [
              { id: `${id}-an`, loai: 'bua_an', trang_thai: 'trong_khung' },
              {
                id: `${id}-can`,
                loai: 'can_nang',
                trang_thai: id === 'lt1' ? 'da_nop' : 'trong_khung',
              },
            ],
          },
        ],
      }) as never,
  );
  await moMan(hocVien);
  await fireEvent.press(screen.getByText('Tiến độ'));

  await fireEvent.press(await screen.findByRole('button', { name: 'Ghi chỉ số cân nặng mới' }));

  expect(mockRouter.push).toHaveBeenCalledWith({
    pathname: '/ghi-can-nang',
    params: { loTrinhId: 'lt2', nhiemVuId: 'lt2-can' },
  });
});

function loTrinh(id: string) {
  return {
    id,
    ten_lo_trinh: id,
    ngay_bat_dau: '2026-12-01',
    ngay_ket_thuc: '2027-01-01',
    trang_thai: 'dang_hoat_dong',
    so_tuan: 4,
    thanh_vien: [],
    nguoi_quan_ly: { id: 'pt', ten_hien_thi: 'PT' },
  };
}

test('hôm nay không có nhiệm vụ cân nặng thì nói rõ, không hiện nút', async () => {
  await moMan(hocVien);
  await fireEvent.press(screen.getByText('Tiến độ'));

  expect(await screen.findByText(/Hôm nay bạn không có nhiệm vụ ghi cân nặng/)).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Ghi chỉ số cân nặng mới' })).toBeNull();
});

test('bấm chứng chỉ xem được tên, nơi cấp, năm và ảnh; tệp PDF có nút mở', async () => {
  ketBan('chua_ket_ban');
  const moLink = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
  await moMan(ptKhac);

  await fireEvent.press(screen.getByRole('button', { name: 'Xem chứng chỉ NASM-CPT' }));
  expect(screen.getByText('Cấp bởi: NASM')).toBeTruthy();
  expect(screen.getByText('Năm: 2020')).toBeTruthy();
  expect(await screen.findByLabelText('Ảnh chứng chỉ NASM-CPT')).toBeTruthy();
  expect(screen.queryByText('Cấp bởi: ACE Fitness')).toBeNull();

  await fireEvent.press(screen.getByRole('button', { name: 'Xem chứng chỉ ACE' }));
  await fireEvent.press(await screen.findByRole('button', { name: 'Mở tệp ACE' }));
  expect(moLink).toHaveBeenCalledWith('https://tep/pdf');
  expect(screen.queryByLabelText('Ảnh chứng chỉ ACE')).toBeNull();
});

test('"+ Thêm" chứng chỉ mở thẳng khối chứng chỉ của màn chỉnh sửa', async () => {
  await moMan({ ...ptKhac, tai_khoan_id: 'toi', la_chinh_chu: true });

  await fireEvent.press(screen.getByRole('button', { name: 'Thêm chứng chỉ' }));

  expect(mockRouter.push).toHaveBeenCalledWith('/chinh-sua-ho-so?muc=chung-chi');
});

test.each([
  ['học viên', false],
  ['PT đã xác minh', true],
])('bạn bè là học viên, người xem là %s', async (_ten, laPt) => {
  ketBan('ban_be');
  jest.mocked(quyenHanApi.get).mockResolvedValue({ la_pt_da_xac_minh: laPt });
  jest.spyOn(loTrinhApi, 'quanLy').mockResolvedValue({ data: [] } as never);
  await moMan(nguoiKhac);
  await screen.findByText('Nhắn tin');
  await waitFor(() => expect(quyenHanApi.get).toHaveBeenCalled());

  if (laPt) expect(await screen.findByText('Thêm vào lộ trình')).toBeTruthy();
  else expect(screen.queryByText('Thêm vào lộ trình')).toBeNull();

  await fireEvent.press(screen.getByLabelText('Tùy chọn'));
  await fireEvent.press(await screen.findByText('Báo cáo người dùng'));
  expect(await screen.findByText('Bạn muốn báo cáo về điều gì?')).toBeTruthy();
  expect(screen.queryAllByText(/Quan hệ PT/)).toHaveLength(laPt ? 1 : 0);
});

test('tải bài viết lỗi thì nói lý do và cho thử lại, không báo "chưa có bài viết"', async () => {
  ketBan('chua_ket_ban');
  const layBai = jest
    .spyOn(profileApi, 'getBaiVietCuaTaiKhoan')
    .mockRejectedValueOnce(new ApiError('Mất kết nối.'))
    .mockResolvedValueOnce([]);
  await moMan(nguoiKhac);
  await fireEvent.press(screen.getAllByText('Bài viết').at(-1)!);

  expect(await screen.findByText('Mất kết nối.')).toBeTruthy();
  expect(screen.queryByText('Chưa có bài viết nào được đăng.')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Thử lại' }));

  expect(await screen.findByText('Chưa có bài viết nào được đăng.')).toBeTruthy();
  expect(layBai).toHaveBeenCalledTimes(2);
});

test('bấm "Đã gửi lời mời" hỏi lại trước khi hủy', async () => {
  ketBan('da_gui_loi_moi', 'lm-1');
  const huy = jest.spyOn(ketNoiApi, 'huyLoiMoi').mockResolvedValue(undefined as never);
  await moMan(nguoiKhac);

  await fireEvent.press(await screen.findByText('Đã gửi lời mời'));

  expect(alert.mock.calls[0]![0]).toBe('Hủy lời mời');
  expect(huy).not.toHaveBeenCalled();
});

test.each([
  ['học viên', hocVien],
  ['PT', { ...ptKhac, tai_khoan_id: 'toi', la_chinh_chu: true }],
])('hồ sơ của mình (%s) có tab Bài viết để ô số "Bài viết" mở đúng tab', async (_ten, hoSo) => {
  jest.spyOn(profileApi, 'getBaiVietCuaTaiKhoan').mockResolvedValue([]);
  await moMan(hoSo);

  const chu = screen.getAllByText('Bài viết');
  expect(chu).toHaveLength(2);
  await fireEvent.press(chu[0]!);

  expect(await screen.findByText('Chưa có bài viết nào được đăng.')).toBeTruthy();
});
