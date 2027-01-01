import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import {
  datBuaAn,
  datLaiBanNhap,
  datLichTap,
} from '@/features/lo-trinh/data/ban-nhap-lo-trinh-store';
import { ChiTietLoTrinhHocVienScreen } from '@/features/lo-trinh/screens/chi-tiet-lo-trinh-hoc-vien-screen';
import { LoTrinhScreen } from '@/features/lo-trinh/screens/lo-trinh-screen';
import { TaoLoTrinhScreen } from '@/features/lo-trinh/screens/tao-lo-trinh-screen';
import { congNgay, homNayVietNam, nhanNgayCoThu } from '@/features/lo-trinh/utils/ngay';
import { AppProviders } from '@/providers/app-providers';
import { uploadMultipartFile } from '@/shared/file/file-uploader';
import type { PropsWithChildren } from 'react';

// Animation chạy trên luồng UI của native; trong test dùng bản giả.
// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
const mockPush = jest.fn();
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  router: { navigate: jest.fn() },
  useRouter: () => ({
    push: mockPush,
    replace: mockReplace,
    back: jest.fn(),
    canGoBack: () => true,
  }),
}));
jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('@/shared/file/file-uploader', () => ({ uploadMultipartFile: jest.fn() }));
jest.mock('@/core/auth/session', () => ({
  SessionProvider: ({ children }: PropsWithChildren) => children,
  useSession: () => ({ status: 'authenticated', user: { id: 'toi', ho_ten: 'Trần Đức Anh' } }),
}));
jest.mock('@/shared/notifications', () => ({
  useThongBaoHeader: () => ({ coChuaDoc: false, moThongBao: jest.fn() }),
}));
jest.mock('@/shared/components/main-tab-bar', () => ({ MainTabBar: () => null }));

const nguoi = (id: string, ten: string, trangThai = 'tham_gia') => ({
  tai_khoan_id: id,
  ten_hien_thi: ten,
  anh_dai_dien_url: null,
  trang_thai: trangThai,
});

function the(id: string, ten: string, phan: Record<string, unknown> = {}) {
  return {
    id,
    ten_lo_trinh: ten,
    loai_lo_trinh: 'don',
    trang_thai: 'dang_hoat_dong',
    tu_tao: false,
    ngay_bat_dau: homNayVietNam(),
    ngay_ket_thuc: congNgay(homNayVietNam(), 83),
    so_tuan: 12,
    tien_do: 25,
    ly_do_dong: null,
    thanh_vien: [nguoi('quan', 'Minh Quân')],
    so_check_in_cho_duyet: 0,
    ...phan,
  };
}

function trangQuanLy(
  data: ReturnType<typeof the>[],
  thongKe: object | null,
  page = 1,
  totalPage = 1,
) {
  return {
    data,
    meta: { page, page_size: 20, total: data.length, total_page: totalPage },
    thong_ke: thongKe,
  };
}

const CHI_TIET = {
  ...the('moi', 'Giảm mỡ 8 tuần'),
  loai_lo_trinh: 'nhom',
  so_tuan: 8,
  tuan_hien_tai: 1,
  tien_do: 0,
  muc_tieu: 'giam_mo',
  mo_ta: null,
  pt: { tai_khoan_id: 'toi', ten_hien_thi: 'Trần Đức Anh', anh_dai_dien_url: null },
  thanh_vien: [
    nguoi('quan', 'Minh Quân', 'cho_chap_nhan'),
    nguoi('anh', 'Mai Anh', 'cho_chap_nhan'),
  ],
};

const KE_HOACH = {
  bua_an: [{ id: 'b1', ten: 'Bữa sáng', gio: '07:00', mo_ta: 'Phở gà', kcal: 450, anh_url: null }],
  lich_tap: [
    {
      tuan: 1,
      buoi: [
        {
          id: 'u1',
          thu: 2,
          ten: 'Lower B',
          gio: '18:00',
          nhom_co: 'Chân',
          thoi_luong_phut: 45,
          bai_tap: [
            { id: 'x', ten: 'Squat', so_set: 5, so_lan: '5 rep', link: null, anh_url: null },
          ],
        },
      ],
    },
  ],
};

function gaLapGet({
  laPt = true,
  quanLy = (_params: Record<string, unknown>): unknown => trangQuanLy([], null),
}: { laPt?: boolean; quanLy?: (params: Record<string, unknown>) => unknown } = {}) {
  return jest.spyOn(getMobClient(), 'get').mockImplementation(async (url, config) => {
    if (url === '/lo-trinh/nhap') return { data: { du_lieu: null, anh: [] } };
    if (url === '/auth/quyen-han') return { data: { la_pt_da_xac_minh: laPt } };
    if (url === '/ban-be')
      return {
        data: {
          data: [
            {
              tai_khoan_id: 'quan',
              ten_hien_thi: 'Minh Quân',
              ten_nguoi_dung: null,
              anh_dai_dien_url: null,
            },
          ],
          meta: { page: 1, page_size: 20, total: 1, total_page: 1 },
        },
      };
    if (url === '/danh-muc')
      return {
        data: [{ ma_dinh_danh: 'muc_tieu_tap_luyen', items: [{ ma: 'giam_mo', ten: 'Giảm mỡ' }] }],
      };
    if (url === '/lo-trinh/quan-ly')
      return { data: quanLy(config?.params as Record<string, unknown>) };
    if (url === '/lo-trinh/moi') return { data: CHI_TIET };
    if (url === '/lo-trinh/moi/ke-hoach') return { data: KE_HOACH };
    throw new ApiError('Không tìm thấy dữ liệu.', 404);
  });
}

const ve = (con: React.ReactElement) => render(<AppProviders>{con}</AppProviders>);

async function dienFormToiThieu() {
  await fireEvent.changeText(screen.getByLabelText('Tên lộ trình'), 'Giảm mỡ 8 tuần');
  await waitFor(() => expect(screen.getByLabelText('Mục tiêu')).toBeEnabled());
  await fireEvent.press(screen.getByLabelText('Mục tiêu'));
  await fireEvent.press(screen.getByRole('radio', { name: 'Giảm mỡ' }));
  await fireEvent.press(screen.getByLabelText('Thời gian'));
  await fireEvent.press(screen.getByRole('radio', { name: '2 tháng (8 tuần)' }));
}

beforeEach(async () => {
  mockPush.mockClear();
  mockReplace.mockClear();
  await act(() => datLaiBanNhap());
});
afterEach(() => jest.restoreAllMocks());

/** Chờ biết quyền: người chưa phải PT đã xác minh thì ô học viên biến mất. */
async function choQuyen() {
  await screen.findByLabelText('Tên lộ trình');
  await waitFor(() => expect(screen.queryByText(/Học viên tham gia/)).toBeNull());
}

describe('PT-02 tạo lộ trình qua API', () => {
  test('hiện ngày bắt đầu có thứ và ngày kết thúc tự tính theo số tuần', async () => {
    gaLapGet({ laPt: false });
    await ve(<TaoLoTrinhScreen />);
    await screen.findByLabelText('Tên lộ trình');
    const homNay = homNayVietNam();

    expect(screen.getByText(nhanNgayCoThu(homNay))).toBeTruthy();
    expect(screen.queryByText(/^Lộ trình sẽ kết thúc vào/)).toBeNull();
    await fireEvent.press(screen.getByLabelText('Thời gian'));
    await fireEvent.press(screen.getByRole('radio', { name: '2 tháng (8 tuần)' }));

    expect(
      screen.getByText(`Lộ trình sẽ kết thúc vào ${nhanNgayCoThu(congNgay(homNay, 55))}`),
    ).toBeTruthy();
  });

  test('bộ chọn ngày khóa ngày đã qua và nhận ngày khác', async () => {
    gaLapGet({ laPt: false });
    await ve(<TaoLoTrinhScreen />);
    await screen.findByLabelText('Tên lộ trình');
    const homNay = homNayVietNam();

    await fireEvent.press(screen.getByLabelText('Ngày bắt đầu'));
    await fireEvent.press(screen.getByLabelText('Tháng sau'));
    const thangSau = congNgay(`${homNay.slice(0, 7)}-28`, 7).slice(0, 7);
    await fireEvent.press(screen.getByLabelText(`Chọn ${nhanNgayCoThu(`${thangSau}-15`)}`));

    expect(screen.getByText(nhanNgayCoThu(`${thangSau}-15`))).toBeTruthy();
    if (Number(homNay.slice(8)) > 1) {
      await fireEvent.press(screen.getByLabelText('Ngày bắt đầu'));
      await fireEvent.press(screen.getByLabelText('Tháng trước'));
      const homQua = congNgay(homNay, -1);
      expect(screen.getByLabelText(`Chọn ${nhanNgayCoThu(homQua)}`)).toBeDisabled();
    }
  });

  test('gửi đúng dữ liệu rồi vào chi tiết lộ trình vừa tạo', async () => {
    gaLapGet({ laPt: false });
    const post = jest.spyOn(getMobClient(), 'post').mockResolvedValue({ data: { id: 'moi' } });
    await act(() => {
      datBuaAn([
        { id: 'sang', ten: 'Bữa sáng', gio: '07:00', bat: true, moTa: 'Phở gà', kcal: 450 },
        { id: 'toi', ten: 'Bữa tối', gio: '19:00', bat: false },
      ]);
      datLichTap({
        chung: [
          {
            thu: 2,
            ten: 'Lower',
            gio: '18:00',
            thoiLuongPhut: 60,
            baiTap: [{ id: 'a', ten: 'Squat', soSet: 5, soLan: '5' }],
          },
        ],
        rieng: { 3: [] },
      });
    });
    await ve(<TaoLoTrinhScreen />);
    await choQuyen();
    await dienFormToiThieu();

    await fireEvent.press(screen.getByLabelText('Tạo lộ trình'));

    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: '/chi-tiet-hoc-vien',
        params: { id: 'moi' },
      }),
    );
    const [url, body] = post.mock.calls[0] as [string, Record<string, unknown>];
    expect(url).toBe('/lo-trinh');
    expect(body).toMatchObject({
      ten_lo_trinh: 'Giảm mỡ 8 tuần',
      muc_tieu: 'giam_mo',
      ngay_bat_dau: homNayVietNam(),
      so_tuan: 8,
      hoc_vien_ids: ['toi'],
      bua_an: [{ ten: 'Bữa sáng', gio: '07:00', mo_ta: 'Phở gà', kcal: 450 }],
      can_nang_moi_tuan: 2,
      anh_moi_may_tuan: 2,
    });
    const lich = body.lich_tap as { tuan: number; buoi: unknown[] }[];
    // Tuần 3 đã sửa riêng thành không có buổi nào nên không gửi.
    expect(lich.map((t) => t.tuan)).toEqual([1, 2, 4, 5, 6, 7, 8]);
    expect(lich[0]?.buoi).toEqual([
      {
        thu: 2,
        ten: 'Lower',
        gio: '18:00',
        thoi_luong_phut: 60,
        bai_tap: [{ ten: 'Squat', so_set: 5, so_lan: '5' }],
      },
    ]);
  });

  test('thiếu ô bắt buộc thì không gửi; lỗi từ API thì ở lại form và hiện câu báo', async () => {
    gaLapGet({ laPt: false });
    const post = jest
      .spyOn(getMobClient(), 'post')
      .mockRejectedValue(new ApiError('Bạn đã dùng hết số lộ trình tự tạo của gói.', 422));
    await ve(<TaoLoTrinhScreen />);
    await choQuyen();

    await fireEvent.press(screen.getByLabelText('Tạo lộ trình'));
    expect(screen.getByText('Vui lòng nhập tên lộ trình.')).toBeTruthy();
    expect(screen.getAllByRole('alert').map((a) => a.props.children)).toEqual(
      expect.arrayContaining(['Vui lòng chọn mục tiêu.', 'Vui lòng chọn thời gian của lộ trình.']),
    );
    expect(post).not.toHaveBeenCalled();

    await dienFormToiThieu();
    await fireEvent.press(screen.getByLabelText('Tạo lộ trình'));

    expect(await screen.findByText('Bạn đã dùng hết số lộ trình tự tạo của gói.')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });
});

describe('PT-02 ảnh và kiểm lịch tập', () => {
  test('buổi tập có bài thiếu tên thì chỉ ra tuần, thứ và không gửi', async () => {
    gaLapGet({ laPt: false });
    const post = jest.spyOn(getMobClient(), 'post');
    await act(() =>
      datLichTap({
        chung: [],
        rieng: {
          3: [
            {
              thu: 2,
              ten: 'Lower',
              gio: '18:00',
              thoiLuongPhut: 60,
              baiTap: [{ id: 'a', ten: ' ', soSet: 3, soLan: '8' }],
            },
          ],
        },
      }),
    );
    await ve(<TaoLoTrinhScreen />);
    await choQuyen();
    await dienFormToiThieu();

    await fireEvent.press(screen.getByLabelText('Tạo lộ trình'));

    expect(screen.getByText('Tuần 3, Thứ 3: vui lòng nhập tên bài tập 1.')).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  test.each([
    [
      'thiếu thời lượng',
      { thoiLuongPhut: undefined, baiTap: [{ id: 'a', ten: 'Squat', soSet: 3, soLan: '8' }] },
      'Tuần 3, Thứ 3: vui lòng nhập thời lượng buổi tập từ 1 đến 600 phút.',
    ],
    [
      'thiếu bài tập',
      { thoiLuongPhut: 60, baiTap: [] },
      'Tuần 3, Thứ 3: vui lòng thêm ít nhất một bài tập.',
    ],
  ])('buổi tập %s thì chỉ ra tuần, thứ và không gửi', async (_ten, phan, thongBao) => {
    gaLapGet({ laPt: false });
    const post = jest.spyOn(getMobClient(), 'post');
    await act(() =>
      datLichTap({ chung: [], rieng: { 3: [{ thu: 2, ten: 'Lower', gio: '18:00', ...phan }] } }),
    );
    await ve(<TaoLoTrinhScreen />);
    await choQuyen();
    await dienFormToiThieu();

    await fireEvent.press(screen.getByLabelText('Tạo lộ trình'));

    expect(screen.getByText(thongBao)).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  test('đang tạo thì phủ lớp chờ đếm ảnh đang tải, lỗi thì gỡ', async () => {
    gaLapGet({ laPt: false });
    let xongAnh: (() => void) | undefined;
    jest.mocked(uploadMultipartFile).mockImplementation(
      () =>
        new Promise((xong) => {
          xongAnh = () =>
            xong({ file_id: 'f1' } as Awaited<ReturnType<typeof uploadMultipartFile>>);
        }),
    );
    jest.spyOn(getMobClient(), 'post').mockRejectedValue(new ApiError('Máy chủ đang bận.', 500));
    await act(() =>
      datBuaAn([{ id: 'sang', ten: 'Bữa sáng', gio: '07:00', bat: true, anh: 'file:///a.jpg' }]),
    );
    await ve(<TaoLoTrinhScreen />);
    await choQuyen();
    await dienFormToiThieu();

    await fireEvent.press(screen.getByLabelText('Tạo lộ trình'));
    expect(await screen.findByText('Đang tải ảnh 1/1…')).toBeTruthy();

    await act(async () => xongAnh?.());
    expect(await screen.findByText('Máy chủ đang bận.')).toBeTruthy();
    expect(screen.queryByText('Đang tạo lộ trình')).toBeNull();
  });

  test('tạo lỗi rồi bấm lại thì tải ảnh lại, không dùng file đã có thể bị gắn', async () => {
    gaLapGet({ laPt: false });
    const taiAnh = jest.mocked(uploadMultipartFile);
    taiAnh.mockResolvedValue({ file_id: 'f1' } as Awaited<ReturnType<typeof uploadMultipartFile>>);
    const post = jest
      .spyOn(getMobClient(), 'post')
      .mockRejectedValueOnce(new ApiError('Máy chủ đang bận.', 500))
      .mockResolvedValue({ data: { id: 'moi' } });
    await act(() =>
      datBuaAn([{ id: 'sang', ten: 'Bữa sáng', gio: '07:00', bat: true, anh: 'file:///a.jpg' }]),
    );
    await ve(<TaoLoTrinhScreen />);
    await choQuyen();
    await dienFormToiThieu();

    await fireEvent.press(screen.getByLabelText('Tạo lộ trình'));
    await screen.findByText('Máy chủ đang bận.');
    await fireEvent.press(screen.getByLabelText('Tạo lộ trình'));

    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
    expect(taiAnh).toHaveBeenCalledTimes(2);
    expect(post.mock.calls[1]?.[1]).toMatchObject({ bua_an: [{ anh_tep_tin_id: 'f1' }] });
  });
});

describe('PT-01 danh sách thật', () => {
  async function moQuanLy() {
    await ve(<LoTrinhScreen />);
    await fireEvent.press(screen.getByRole('tab', { name: /Lộ trình tôi quản lý/ }));
  }

  test('PT đã xác minh thấy ba ô thống kê, thẻ từ API và nhãn "Tự tạo"', async () => {
    const get = gaLapGet({
      quanLy: () =>
        trangQuanLy(
          [
            the('a', 'Giảm mỡ 8 tuần', { so_check_in_cho_duyet: 3 }),
            the('b', 'Tự lập tăng cơ', {
              tu_tao: true,
              thanh_vien: [nguoi('toi', 'Trần Đức Anh')],
            }),
          ],
          { so_hoc_vien: 7, so_check_in_cho_duyet: 3, so_buoi_tap_hom_nay: 2 },
        ),
    });
    await moQuanLy();

    expect(await screen.findByText('Giảm mỡ 8 tuần')).toBeTruthy();
    expect(screen.getByText('2 lộ trình')).toBeTruthy();
    expect(screen.getByText('học viên')).toBeTruthy();
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByLabelText('3 check‑in cần duyệt')).toBeTruthy();
    expect(screen.getByText('3 check-in chờ duyệt')).toBeTruthy();
    expect(screen.getByText('Tự tạo')).toBeTruthy();
    const homNay = homNayVietNam();
    expect(get).toHaveBeenCalledWith('/lo-trinh/quan-ly', {
      params: { trang_thai: 'dang_hoat_dong', thang: homNay.slice(0, 7), page: 1, page_size: 20 },
    });
  });

  test('bấm ô lịch tập hôm nay thì mở màn Lịch tập', async () => {
    gaLapGet({
      quanLy: () =>
        trangQuanLy([the('a', 'Giảm mỡ 8 tuần')], {
          so_hoc_vien: 7,
          so_check_in_cho_duyet: 3,
          so_buoi_tap_hom_nay: 2,
        }),
    });
    await moQuanLy();
    await screen.findByText('Giảm mỡ 8 tuần');

    await fireEvent.press(screen.getByLabelText('2 lịch tập hôm nay'));

    expect(mockPush).toHaveBeenCalledWith('/lich-tap');
  });

  test('không có thong_ke thì ẩn ba ô; đổi trạng thái thì lọc lại trên server', async () => {
    const get = gaLapGet({ laPt: false });
    await moQuanLy();

    expect(await screen.findByText('Chưa có lộ trình nào đang chạy')).toBeTruthy();
    expect(screen.queryByText('học viên')).toBeNull();
    expect(screen.queryByText('lịch tập hôm nay')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Trạng thái lộ trình'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Thất bại' }));

    await waitFor(() =>
      expect(get).toHaveBeenCalledWith('/lo-trinh/quan-ly', {
        params: expect.objectContaining({ trang_thai: 'that_bai' }),
      }),
    );
  });

  test('rỗng ở bộ lọc mặc định thì mời tạo; đổi bộ lọc mà rỗng thì có "Xóa bộ lọc"', async () => {
    gaLapGet({ laPt: false });
    await moQuanLy();
    await screen.findByText('Chưa có lộ trình nào đang chạy');
    // Nút "Tạo lộ trình" của khối trống đứng sau nút cùng tên ở đầu danh sách.
    await fireEvent.press(screen.getAllByLabelText('Tạo lộ trình')[1]!);
    expect(mockPush).toHaveBeenLastCalledWith('/tao-lo-trinh');

    await fireEvent.press(screen.getByLabelText('Trạng thái lộ trình'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Thất bại' }));
    expect(await screen.findByText('Không có lộ trình nào ở bộ lọc này')).toBeTruthy();

    await fireEvent.press(screen.getByLabelText('Xóa bộ lọc'));
    expect(await screen.findByText('Chưa có lộ trình nào đang chạy')).toBeTruthy();
  });

  test('còn trang sau thì tải thêm được', async () => {
    gaLapGet({
      quanLy: ({ page }) =>
        trangQuanLy([the(`t${String(page)}`, `Trang ${String(page)}`)], null, Number(page), 2),
    });
    await moQuanLy();
    await screen.findByText('Trang 1');

    await fireEvent.press(screen.getByLabelText('Xem thêm lộ trình'));

    expect(await screen.findByText('Trang 2')).toBeTruthy();
    expect(screen.queryByLabelText('Xem thêm lộ trình')).toBeNull();
  });
});

describe('PT-01 tải dần', () => {
  test('lộ trình nằm ở cả hai trang vì danh sách vừa đổi thì chỉ hiện một lần', async () => {
    gaLapGet({
      quanLy: ({ page }) =>
        Number(page) === 1
          ? trangQuanLy([the('a', 'Lộ trình A')], null, 1, 2)
          : trangQuanLy([the('a', 'Lộ trình A'), the('b', 'Lộ trình B')], null, 2, 2),
    });
    await ve(<LoTrinhScreen />);
    await fireEvent.press(screen.getByRole('tab', { name: /Lộ trình tôi quản lý/ }));
    await screen.findByText('Lộ trình A');

    await fireEvent.press(screen.getByLabelText('Xem thêm lộ trình'));

    expect(await screen.findByText('Lộ trình B')).toBeTruthy();
    expect(screen.getAllByText('Lộ trình A')).toHaveLength(1);
  });
});

describe('PT-03 đầu màn và tab Kế hoạch đọc từ API', () => {
  test('hiện tên, nhóm, tuần, thành viên chờ chấp nhận và kế hoạch', async () => {
    gaLapGet();
    await ve(<ChiTietLoTrinhHocVienScreen id="moi" />);

    expect(await screen.findByText('Giảm mỡ 8 tuần')).toBeTruthy();
    expect(screen.getByText('Nhóm 2 người')).toBeTruthy();
    expect(screen.getByText('Tuần 1/8')).toBeTruthy();
    expect(screen.getByText('PT phụ trách')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Thành viên, nhóm 2 người'));
    expect(screen.getAllByText('Chờ chấp nhận')).toHaveLength(2);

    await fireEvent.press(screen.getByRole('tab', { name: 'Kế hoạch' }));
    await fireEvent.press(screen.getByLabelText('Bữa sáng'));
    expect(screen.getByText('Phở gà')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Thứ 3 • Lower B'));
    expect(screen.getByText('• Squat — 5 set × 5 rep')).toBeTruthy();
  });

  test('id không có thì báo không tìm thấy', async () => {
    gaLapGet();
    await ve(<ChiTietLoTrinhHocVienScreen id="khong-co" />);

    expect(await screen.findByText('Không tìm thấy lộ trình.')).toBeTruthy();
  });
});
