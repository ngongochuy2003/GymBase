import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import {
  datBuaAn,
  datLaiBanNhap,
  layBanNhap,
  themBua,
} from '@/features/lo-trinh/data/ban-nhap-lo-trinh-store';
import { TaoLoTrinhScreen } from '@/features/lo-trinh/screens/tao-lo-trinh-screen';
import { congNgay, homNayVietNam, nhanNgayCoThu } from '@/features/lo-trinh/utils/ngay';
import { AppProviders } from '@/providers/app-providers';
import { uploadMultipartFile } from '@/shared/file/file-uploader';
import type { PropsWithChildren } from 'react';

const mockReplace = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  // Màn luôn được coi là đang mở.
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: jest.fn(), replace: mockReplace, back: mockBack }),
}));
jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('@/shared/file/file-uploader', () => ({ uploadMultipartFile: jest.fn() }));
let mockNguoiDung = 'toi';
jest.mock('@/core/auth/session', () => ({
  SessionProvider: ({ children }: PropsWithChildren) => children,
  useSession: () => ({
    status: 'authenticated',
    user: { id: mockNguoiDung, ho_ten: 'Trần Đức Anh' },
  }),
}));

const NHAP_TRONG = { du_lieu: null, anh: [] };

const NHAP = {
  du_lieu: {
    ten: 'Giảm mỡ dở dang',
    mucTieu: 'giam_mo',
    thoiGian: '8',
    ngayBatDau: congNgay(homNayVietNam(), 3),
    hocVien: [{ id: 'quan', ten: 'Minh Quân' }],
    buaAn: [
      { id: 'bua-them-1', ten: 'Bữa xế', gio: '15:00', bat: true, moTa: 'Sữa chua', anh: 'f-bua' },
      { id: 'toi', ten: 'Bữa tối', gio: '19:00', bat: false, anh: 'f-mat' },
    ],
    lichTap: { chung: [], rieng: {} },
    canNang: { bat: false, tanSuat: '2' },
    anhCoThe: { bat: true, tanSuat: '4' },
    ghiChu: 'Ngủ sớm',
    anhBia: 'f-bia',
  },
  anh: [
    { tep_tin_id: 'f-bia', url: 'https://kho.test/bia.jpg' },
    { tep_tin_id: 'f-bua', url: 'https://kho.test/bua.jpg' },
  ],
};

function gaLapGet(nhap: () => unknown = () => NHAP_TRONG) {
  return jest.spyOn(getMobClient(), 'get').mockImplementation(async (url) => {
    if (url === '/lo-trinh/nhap') return { data: nhap() };
    if (url === '/auth/quyen-han') return { data: { la_pt_da_xac_minh: true } };
    if (url === '/danh-muc')
      return {
        data: [{ ma_dinh_danh: 'muc_tieu_tap_luyen', items: [{ ma: 'giam_mo', ten: 'Giảm mỡ' }] }],
      };
    throw new ApiError('Không tìm thấy dữ liệu.', 404);
  });
}

async function moMan() {
  await render(
    <AppProviders>
      <TaoLoTrinhScreen />
    </AppProviders>,
  );
}

const oTen = () => screen.findByLabelText('Tên lộ trình');
/** Trả lời hộp hỏi lúc mở form đang có nháp rồi chờ form hiện. */
async function dungNhap() {
  await fireEvent.press(await screen.findByLabelText('Soạn tiếp'));
  return oTen();
}
const daTai = (id: string) => ({ file_id: id }) as Awaited<ReturnType<typeof uploadMultipartFile>>;

beforeEach(async () => {
  mockReplace.mockClear();
  mockBack.mockClear();
  jest.mocked(uploadMultipartFile).mockReset();
  await act(() => datLaiBanNhap());
});
afterEach(() => jest.restoreAllMocks());

describe('PT-02 lưu nháp', () => {
  test('tải ảnh lên, ghi đè nháp bằng cả form và vẫn ở lại form', async () => {
    gaLapGet();
    jest.mocked(uploadMultipartFile).mockResolvedValue(daTai('f1'));
    const put = jest.spyOn(getMobClient(), 'put').mockResolvedValue({ data: undefined });
    await act(() =>
      datBuaAn([{ id: 'sang', ten: 'Bữa sáng', gio: '07:00', bat: true, anh: 'file:///a.jpg' }]),
    );
    await moMan();
    await fireEvent.changeText(await oTen(), 'Nháp mới');

    await fireEvent.press(screen.getByLabelText('Lưu nháp'));

    expect(await screen.findByText(/^Đã lưu nháp/)).toBeTruthy();
    expect(put).toHaveBeenCalledWith('/lo-trinh/nhap', {
      du_lieu: expect.objectContaining({
        ten: 'Nháp mới',
        buaAn: [{ id: 'sang', ten: 'Bữa sáng', gio: '07:00', bat: true, anh: 'f1' }],
      }),
      anh_tep_tin_ids: ['f1'],
    });
    expect(uploadMultipartFile).toHaveBeenCalledWith('file:///a.jpg', 'lo_trinh');
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();

    // Lưu lại lần nữa không tải trùng ảnh.
    await fireEvent.press(screen.getByLabelText('Lưu nháp'));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
    expect(uploadMultipartFile).toHaveBeenCalledTimes(1);
  });

  test('dòng "Đã lưu nháp" tự ẩn sau khoảng 5 giây', async () => {
    gaLapGet();
    jest.spyOn(getMobClient(), 'put').mockResolvedValue({ data: undefined });
    await moMan();
    await oTen();
    jest.useFakeTimers();
    try {
      await fireEvent.press(screen.getByLabelText('Lưu nháp'));
      await act(async () => {
        await jest.advanceTimersByTimeAsync(100);
      });
      expect(screen.getByText(/^Đã lưu nháp/)).toBeTruthy();

      await act(async () => {
        await jest.advanceTimersByTimeAsync(5000);
      });
      expect(screen.queryByText(/^Đã lưu nháp/)).toBeNull();
    } finally {
      jest.useRealTimers();
    }
  });

  test('lưu lỗi thì báo và giữ nguyên form', async () => {
    gaLapGet();
    jest.spyOn(getMobClient(), 'put').mockRejectedValue(new ApiError('Máy chủ đang bận.', 500));
    await moMan();
    await fireEvent.changeText(await oTen(), 'Nháp mới');

    await fireEvent.press(screen.getByLabelText('Lưu nháp'));

    expect(await screen.findByText('Máy chủ đang bận.')).toBeTruthy();
    expect(screen.getByLabelText('Tên lộ trình').props.value).toBe('Nháp mới');
  });
});

describe('PT-02 nạp nháp', () => {
  test('mở form thì điền sẵn nháp, tạo lộ trình dùng lại ảnh đã tải', async () => {
    gaLapGet(() => NHAP);
    const post = jest.spyOn(getMobClient(), 'post').mockResolvedValue({ data: { id: 'moi' } });
    await moMan();

    expect((await dungNhap()).props.value).toBe('Giảm mỡ dở dang');
    expect(screen.getByLabelText('Ảnh bìa lộ trình').props.source).toEqual({
      uri: 'https://kho.test/bia.jpg',
    });
    expect(screen.getByLabelText('Ghi chú cho học viên').props.value).toBe('Ngủ sớm');
    expect(screen.getByText(nhanNgayCoThu(congNgay(homNayVietNam(), 3)))).toBeTruthy();
    expect(await screen.findByLabelText('Bỏ Minh Quân')).toBeTruthy();
    // Ảnh còn URL thì hiện lại; ảnh server không trả URL thì bỏ.
    expect(layBanNhap().buaAn.map((b) => b.anh)).toEqual(['https://kho.test/bua.jpg', undefined]);

    await fireEvent.press(screen.getByLabelText('Tạo lộ trình'));

    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
    expect(uploadMultipartFile).not.toHaveBeenCalled();
    expect(post.mock.calls[0]?.[1]).toMatchObject({
      ten_lo_trinh: 'Giảm mỡ dở dang',
      so_tuan: 8,
      hoc_vien_ids: ['quan'],
      mo_ta: 'Ngủ sớm',
      anh_bia_tep_tin_id: 'f-bia',
      bua_an: [{ ten: 'Bữa xế', anh_tep_tin_id: 'f-bua' }],
      anh_moi_may_tuan: 4,
    });
  });

  test('thêm bữa sau khi nạp nháp không trùng id với bữa trong nháp', async () => {
    gaLapGet(() => NHAP);
    await moMan();
    await dungNhap();

    let id: string | null = null;
    await act(() => {
      id = themBua();
    });

    expect(id).not.toBe('bua-them-1');
  });

  test('không tải được nháp thì không hiện form trống, bấm thử lại được', async () => {
    let loi = true;
    gaLapGet(() => {
      if (loi) throw new ApiError('Mất kết nối.', 400);
      return NHAP;
    });
    await moMan();

    const thuLai = await screen.findByLabelText('Thử lại', {}, { timeout: 10_000 });
    expect(screen.queryByLabelText('Tên lộ trình')).toBeNull();
    loi = false;
    await fireEvent.press(thuLai);

    expect((await dungNhap()).props.value).toBe('Giảm mỡ dở dang');
  }, 20_000);
});

describe('PT-02 hỏi khi đang có nháp', () => {
  test('chưa có nháp thì vào thẳng form', async () => {
    gaLapGet();
    await moMan();
    await oTen();

    expect(screen.queryByLabelText('Soạn tiếp')).toBeNull();
  });

  test('có nháp thì hỏi trước, chưa trả lời thì chưa có form', async () => {
    gaLapGet(() => NHAP);
    await moMan();

    expect(await screen.findByText(/soạn dở lộ trình “Giảm mỡ dở dang”/)).toBeTruthy();
    expect(screen.queryByLabelText('Tên lộ trình')).toBeNull();
  });

  test('"Xóa nháp" xóa trên server rồi vào form trống', async () => {
    gaLapGet(() => NHAP);
    const xoa = jest.spyOn(getMobClient(), 'delete').mockResolvedValue({ data: undefined });
    await moMan();

    await fireEvent.press(await screen.findByLabelText('Xóa nháp'));

    expect((await oTen()).props.value).toBe('');
    expect(xoa).toHaveBeenCalledWith('/lo-trinh/nhap');
    expect(layBanNhap().buaAn.map((b) => b.ten)).toEqual(['Bữa sáng', 'Bữa trưa', 'Bữa tối']);
  });

  test('xóa lỗi thì báo trong hộp hỏi và vẫn soạn tiếp được', async () => {
    gaLapGet(() => NHAP);
    jest.spyOn(getMobClient(), 'delete').mockRejectedValue(new ApiError('Máy chủ đang bận.', 500));
    await moMan();

    await fireEvent.press(await screen.findByLabelText('Xóa nháp'));

    expect(await screen.findByText('Máy chủ đang bận.')).toBeTruthy();
    expect((await dungNhap()).props.value).toBe('Giảm mỡ dở dang');
  });
});

const THE_CU = {
  id: 'cu',
  ten_lo_trinh: 'Lộ trình cũ',
  loai_lo_trinh: 'don',
  trang_thai: 'hoan_thanh',
  tu_tao: false,
  ngay_bat_dau: '2026-01-05',
  ngay_ket_thuc: '2026-02-01',
  so_tuan: 4,
  tien_do: 100,
  ly_do_dong: null,
  thanh_vien: [],
  so_check_in_cho_duyet: 0,
  nhiem_vu_tiep_theo: null,
  anh_bia_url: null,
};
const BUOI = {
  thu: 1,
  ten: 'Upper A',
  gio: '17:30',
  nhom_co: null,
  thoi_luong_phut: 60,
  bai_tap: [],
};
const SAO_CHEP = {
  ten_lo_trinh: 'Lộ trình cũ',
  muc_tieu: 'giam_mo',
  mo_ta: 'Uống đủ nước',
  anh_bia_tep_tin_id: 'chep-bia',
  anh_bia_url: 'https://kho.test/chep-bia.jpg',
  so_tuan: 4,
  bua_an: [
    {
      ten: 'Bữa cũ',
      gio: '07:00',
      mo_ta: null,
      kcal: 500,
      anh_tep_tin_id: null,
      anh_url: null,
    },
  ],
  lich_tap: [
    { tuan: 1, buoi: [BUOI] },
    { tuan: 2, buoi: [BUOI] },
    { tuan: 3, buoi: [{ ...BUOI, ten: 'Upper B' }] },
  ],
  can_nang_moi_tuan: 3,
  anh_moi_may_tuan: null,
};

describe('PT-02 "Nhập từ"', () => {
  function gaLapCoLoTrinhCu() {
    const get = gaLapGet();
    const goc = get.getMockImplementation()!;
    get.mockImplementation(async (url, config) => {
      if (url !== '/lo-trinh/quan-ly') return goc(url, config);
      const data = [THE_CU];
      return {
        data: {
          data,
          meta: { page: 1, page_size: 20, total: data.length, total_page: 1 },
          thong_ke: { dang_hoat_dong: 0, hoan_thanh: 1, that_bai: 0, check_in_cho_duyet: 0 },
        },
      };
    });
    return {
      get,
      post: jest.spyOn(getMobClient(), 'post').mockImplementation(async (url) => ({
        data: url === '/lo-trinh/cu/sao-chep' ? SAO_CHEP : { id: 'moi' },
      })),
    };
  }

  async function chonLoTrinhCu() {
    await fireEvent.press(screen.getByLabelText('Nhập'));
    await fireEvent.press(await screen.findByLabelText('Nhập từ Lộ trình cũ'));
  }

  test('form trống thì điền ngay nội dung lộ trình đã chọn, tạo dùng ảnh đã chép', async () => {
    const { get, post } = gaLapCoLoTrinhCu();
    await moMan();
    await oTen();

    await chonLoTrinhCu();

    await waitFor(() =>
      expect(screen.getByLabelText('Tên lộ trình').props.value).toBe('Lộ trình cũ'),
    );
    // Danh sách để nhập lấy mọi trạng thái, mọi tháng.
    expect(get).toHaveBeenCalledWith('/lo-trinh/quan-ly', {
      params: expect.objectContaining({ trang_thai: undefined, thang: undefined }),
    });
    expect(screen.getByLabelText('Ghi chú cho học viên').props.value).toBe('Uống đủ nước');
    expect(layBanNhap().buaAn.map((b) => b.ten)).toEqual(['Bữa cũ']);
    // Tuần 2 giống tuần 1 nên theo lịch chung; tuần 3 khác và tuần 4 không có buổi nên để riêng.
    expect(layBanNhap().lichTap.chung.map((b) => b.ten)).toEqual(['Upper A']);
    expect(Object.keys(layBanNhap().lichTap.rieng)).toEqual(['3', '4']);

    post.mockClear();
    await fireEvent.press(screen.getByLabelText('Tạo lộ trình'));
    // Học viên không nhập theo nên form còn đòi chọn.
    expect(await screen.findByText('Vui lòng chọn ít nhất 1 học viên.')).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
    expect(uploadMultipartFile).not.toHaveBeenCalled();
  });

  test('đang điền dở thì hỏi trước khi thay', async () => {
    gaLapCoLoTrinhCu();
    const hoi = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await moMan();
    await fireEvent.changeText(await oTen(), 'Đang gõ');

    await chonLoTrinhCu();

    await waitFor(() => expect(hoi).toHaveBeenCalled());
    expect(screen.getByLabelText('Tên lộ trình').props.value).toBe('Đang gõ');
    await act(async () => hoi.mock.calls[0]?.[2]?.[1]?.onPress?.());
    expect(screen.getByLabelText('Tên lộ trình').props.value).toBe('Lộ trình cũ');
  });

  test('lưu nháp sau khi nhập giữ ảnh đã chép mà không tải lên lại', async () => {
    gaLapCoLoTrinhCu();
    const put = jest.spyOn(getMobClient(), 'put').mockResolvedValue({ data: undefined });
    await moMan();
    await oTen();
    await chonLoTrinhCu();
    await waitFor(() =>
      expect(screen.getByLabelText('Tên lộ trình').props.value).toBe('Lộ trình cũ'),
    );

    await fireEvent.press(screen.getByLabelText('Lưu nháp'));

    await waitFor(() => expect(put).toHaveBeenCalled());
    expect(put.mock.calls[0]?.[1]).toMatchObject({
      du_lieu: { anhBia: 'chep-bia' },
      anh_tep_tin_ids: ['chep-bia'],
    });
    expect(uploadMultipartFile).not.toHaveBeenCalled();
  });
});

describe('PT-02 không giữ kế hoạch của nháp không còn', () => {
  test('nháp đã bị xóa ở máy khác thì mở lại thấy form trống', async () => {
    let nhap: unknown = NHAP;
    gaLapGet(() => nhap);
    const lan1 = await render(
      <AppProviders>
        <TaoLoTrinhScreen />
      </AppProviders>,
    );
    await dungNhap();
    await lan1.unmount();

    nhap = NHAP_TRONG;
    await moMan();
    await oTen();

    expect(layBanNhap().buaAn.map((b) => b.ten)).toEqual(['Bữa sáng', 'Bữa trưa', 'Bữa tối']);
  });

  test('đổi tài khoản thì không thấy kế hoạch người trước đang soạn dở', async () => {
    gaLapGet();
    const lan1 = await render(
      <AppProviders>
        <TaoLoTrinhScreen />
      </AppProviders>,
    );
    await oTen();
    await act(() => datBuaAn([{ id: 'sang', ten: 'Bữa của A', gio: '07:00', bat: true }]));
    await lan1.unmount();

    mockNguoiDung = 'nguoi-khac';
    await moMan();
    await oTen();
    mockNguoiDung = 'toi';

    expect(layBanNhap().buaAn.map((b) => b.ten)).toEqual(['Bữa sáng', 'Bữa trưa', 'Bữa tối']);
  });
});
