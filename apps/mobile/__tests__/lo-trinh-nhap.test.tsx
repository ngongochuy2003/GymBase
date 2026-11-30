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
  },
  anh: [{ tep_tin_id: 'f-bua', url: 'https://kho.test/bua.jpg' }],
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
    expect(screen.getByLabelText('Bắt đầu lại')).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
    expect(mockBack).not.toHaveBeenCalled();

    // Lưu lại lần nữa không tải trùng ảnh.
    await fireEvent.press(screen.getByLabelText('Lưu nháp'));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
    expect(uploadMultipartFile).toHaveBeenCalledTimes(1);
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

    expect((await oTen()).props.value).toBe('Giảm mỡ dở dang');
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
      bua_an: [{ ten: 'Bữa xế', anh_tep_tin_id: 'f-bua' }],
      anh_moi_may_tuan: 4,
    });
  });

  test('thêm bữa sau khi nạp nháp không trùng id với bữa trong nháp', async () => {
    gaLapGet(() => NHAP);
    await moMan();
    await oTen();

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

    expect((await oTen()).props.value).toBe('Giảm mỡ dở dang');
  }, 20_000);
});

describe('PT-02 "Bắt đầu lại"', () => {
  test('chưa có nháp thì không có nút', async () => {
    gaLapGet();
    await moMan();
    await oTen();

    expect(screen.queryByLabelText('Bắt đầu lại')).toBeNull();
  });

  test('xác nhận thì xóa nháp trên server và form trở về trống', async () => {
    gaLapGet(() => NHAP);
    const xoa = jest.spyOn(getMobClient(), 'delete').mockResolvedValue({ data: undefined });
    const hoi = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await moMan();
    await oTen();

    await fireEvent.press(screen.getByLabelText('Bắt đầu lại'));
    expect(xoa).not.toHaveBeenCalled();
    await act(async () => hoi.mock.calls[0]?.[2]?.[1]?.onPress?.());

    await waitFor(() => expect(screen.getByLabelText('Tên lộ trình').props.value).toBe(''));
    expect(xoa).toHaveBeenCalledWith('/lo-trinh/nhap');
    expect(layBanNhap().buaAn.map((b) => b.ten)).toEqual(['Bữa sáng', 'Bữa trưa', 'Bữa tối']);
    expect(screen.queryByLabelText('Bắt đầu lại')).toBeNull();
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
    await oTen();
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
