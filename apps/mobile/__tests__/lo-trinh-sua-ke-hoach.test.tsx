import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { Alert } from 'react-native';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import {
  datBuaAn,
  datLaiBanNhap,
  layBanNhap,
} from '@/features/lo-trinh/data/ban-nhap-lo-trinh-store';
import { useChuToastQuanLy } from '@/features/lo-trinh/data/danh-gia-check-in-store';
import { SuaKeHoachScreen } from '@/features/lo-trinh/screens/sua-ke-hoach-screen';
import { AppProviders } from '@/providers/app-providers';
import { uploadMultipartFile } from '@/shared/file/file-uploader';
import type { PropsWithChildren } from 'react';

const mockPush = jest.fn();
const mockBack = jest.fn();
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: mockPush, back: mockBack }),
}));
jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(async () => ({ granted: true })),
  launchImageLibraryAsync: jest.fn(async () => ({
    canceled: false,
    assets: [{ uri: 'file:///bia-moi.jpg' }],
  })),
}));
jest.mock('@/shared/file/file-uploader', () => ({ uploadMultipartFile: jest.fn() }));
jest.mock('@/core/auth/session', () => ({
  SessionProvider: ({ children }: PropsWithChildren) => children,
  useSession: () => ({ status: 'authenticated', user: { id: 'toi', ho_ten: 'Trần Đức Anh' } }),
}));

const BUOI = (ten: string) => ({
  thu: 1,
  ten,
  gio: '17:30',
  nhom_co: null,
  thoi_luong_phut: 60,
  bai_tap: [
    {
      ten: 'Đẩy ngực',
      so_set: 4,
      so_lan: null,
      link: null,
      anh_tep_tin_id: 'f-bai',
      anh_url: 'https://kho.test/bai.jpg',
    },
  ],
});

const BAN_SUA = {
  ten_lo_trinh: 'Tăng cơ 4 tuần',
  muc_tieu: 'tang_co',
  mo_ta: 'Ngủ đủ',
  anh_bia_tep_tin_id: 'f-bia',
  anh_bia_url: 'https://kho.test/bia.jpg',
  loai_lo_trinh: 'don',
  ngay_bat_dau: '2026-11-30',
  ngay_ket_thuc: '2026-12-27',
  so_tuan: 4,
  ap_dung_tu: '2026-12-09',
  tu_tuan: 2,
  bua_an: [
    {
      ten: 'Bữa sáng',
      gio: '07:00',
      mo_ta: 'Yến mạch',
      kcal: 550,
      anh_tep_tin_id: 'f-bua',
      anh_url: 'https://kho.test/bua.jpg',
    },
  ],
  lich_tap: [
    { tuan: 2, buoi: [BUOI('Upper B')] },
    { tuan: 3, buoi: [BUOI('Upper C')] },
  ],
  can_nang_moi_tuan: 2,
  anh_moi_may_tuan: null,
  phien_ban: 3,
};

function gaLapGet(banSua: () => unknown = () => BAN_SUA) {
  return jest.spyOn(getMobClient(), 'get').mockImplementation(async (url) => {
    if (url === '/lo-trinh/lt-1/ban-sua') return { data: banSua() };
    if (url === '/danh-muc')
      return {
        data: [{ ma_dinh_danh: 'muc_tieu_tap_luyen', items: [{ ma: 'tang_co', ten: 'Tăng cơ' }] }],
      };
    throw new ApiError('Không tìm thấy dữ liệu.', 404);
  });
}

async function moMan() {
  return render(
    <AppProviders>
      <SuaKeHoachScreen id="lt-1" />
    </AppProviders>,
  );
}

const oTen = () => screen.findByLabelText('Tên lộ trình');
const luu = () => fireEvent.press(screen.getByLabelText('Lưu thay đổi'));

const GUI_NGUYEN = {
  ten_lo_trinh: 'Tăng cơ 4 tuần',
  muc_tieu: 'tang_co',
  mo_ta: 'Ngủ đủ',
  anh_bia_tep_tin_id: 'f-bia',
  bua_an: [
    { ten: 'Bữa sáng', gio: '07:00', mo_ta: 'Yến mạch', kcal: 550, anh_tep_tin_id: 'f-bua' },
  ],
  lich_tap: [2, 3].map((tuan) => ({
    tuan,
    buoi: [
      {
        thu: 1,
        ten: tuan === 2 ? 'Upper B' : 'Upper C',
        gio: '17:30',
        thoi_luong_phut: 60,
        bai_tap: [{ ten: 'Đẩy ngực', so_set: 4, anh_tep_tin_id: 'f-bai' }],
      },
    ],
  })),
  can_nang_moi_tuan: 2,
  phien_ban: 3,
};

beforeEach(async () => {
  mockPush.mockClear();
  mockBack.mockClear();
  jest.mocked(uploadMultipartFile).mockReset();
  await act(() => datLaiBanNhap());
});
afterEach(() => jest.restoreAllMocks());

describe('PT-06 chỉnh sửa kế hoạch', () => {
  test('nạp dữ liệu hiện có; trường cố định chỉ đọc; chỉ chọn được tuần từ ngày mai', async () => {
    gaLapGet();
    await moMan();

    expect((await oTen()).props.value).toBe('Tăng cơ 4 tuần');
    expect(screen.getByLabelText('Ghi chú cho học viên').props.value).toBe('Ngủ đủ');
    expect(screen.getByText(/Thay đổi về lịch áp dụng từ/)).toBeTruthy();
    expect(screen.getByText('4 tuần')).toBeTruthy();
    expect(screen.getByText('Lộ trình đơn')).toBeTruthy();
    expect(screen.queryByLabelText('Học viên tham gia')).toBeNull();
    expect(screen.queryByRole('tab', { name: 'Tuần 1' })).toBeNull();
    expect(screen.getByRole('tab', { name: 'Tuần 2' })).toBeTruthy();
    expect(screen.getByLabelText('Tên buổi tập Thứ 2').props.value).toBe('Upper B');
    expect(screen.getByLabelText('Ảnh bìa lộ trình')).toBeTruthy();
    // Các tuần đã tạo là bản độc lập nên không có chữ "theo Tuần 1".
    expect(screen.queryByText(/theo Tuần 1/)).toBeNull();
  });

  test('người chưa phải PT đã xác minh: không nhắc tới học viên', async () => {
    const get = gaLapGet();
    const goc = get.getMockImplementation()!;
    get.mockImplementation(async (url, config) =>
      url === '/auth/quyen-han' ? { data: { la_pt_da_xac_minh: false } } : goc(url, config),
    );
    await moMan();
    await oTen();

    expect(await screen.findByLabelText('Ghi chú')).toBeTruthy();
    expect(screen.getByText('Ngày bắt đầu, thời gian và loại không đổi được.')).toBeTruthy();
    expect(screen.queryByLabelText('Ghi chú cho học viên')).toBeNull();
  });

  test('đã đổi mà quay lại thì hỏi; chưa đổi thì thoát luôn', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    gaLapGet();
    await moMan();
    await oTen();

    await fireEvent.press(screen.getByLabelText('Quay lại'));
    expect(alert).not.toHaveBeenCalled();
    expect(mockBack).toHaveBeenCalledTimes(1);

    // Đổi ở màn con (bữa ăn) cũng tính.
    await act(() => datBuaAn(layBanNhap().buaAn.map((b) => ({ ...b, gio: '08:00' }))));
    await fireEvent.press(screen.getByLabelText('Quay lại'));
    expect(alert).toHaveBeenCalledWith('Bỏ thay đổi?', expect.any(String), expect.any(Array));
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('lưu mà không đổi gì thì gửi lại đúng bản đang có, không tải ảnh, rồi quay lại', async () => {
    gaLapGet();
    const put = jest.spyOn(getMobClient(), 'put').mockResolvedValue({ data: undefined });
    await moMan();
    await oTen();

    await luu();

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(put.mock.calls[0]).toEqual(['/lo-trinh/lt-1', GUI_NGUYEN]);
    expect(uploadMultipartFile).not.toHaveBeenCalled();
  });

  test('sửa tên buổi của một tuần không đổi tuần khác; ảnh bìa mới được tải lên', async () => {
    gaLapGet();
    jest
      .mocked(uploadMultipartFile)
      .mockResolvedValue({ file_id: 'f-moi' } as Awaited<ReturnType<typeof uploadMultipartFile>>);
    const put = jest.spyOn(getMobClient(), 'put').mockResolvedValue({ data: undefined });
    await moMan();
    await oTen();

    await fireEvent.changeText(screen.getByLabelText('Tên buổi tập Thứ 2'), 'Lower');
    await fireEvent.press(screen.getByLabelText('Xóa ảnh'));
    await fireEvent.press(screen.getByLabelText('Chọn từ thư viện'));
    await screen.findByLabelText('Ảnh bìa lộ trình');
    await luu();

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(uploadMultipartFile).toHaveBeenCalledWith('file:///bia-moi.jpg', 'lo_trinh');
    const body = put.mock.calls[0]?.[1] as typeof GUI_NGUYEN;
    expect(body.anh_bia_tep_tin_id).toBe('f-moi');
    expect(body.lich_tap.map((t) => t.buoi[0]?.ten)).toEqual(['Lower', 'Upper C']);
  });

  test('chỉ đổi tên thì không báo chờ tới ngày mai; đổi lịch thì có', async () => {
    jest.spyOn(getMobClient(), 'put').mockResolvedValue({ data: undefined });
    const chuToast = await renderHook(() => useChuToastQuanLy('lt-1'));
    gaLapGet();
    await moMan();
    await fireEvent.changeText(await oTen(), 'Tên mới');
    await luu();
    await waitFor(() => expect(chuToast.result.current).toBe('Đã lưu kế hoạch.'));

    await screen.unmount();
    await moMan();
    await oTen();
    await fireEvent.changeText(screen.getByLabelText('Tên buổi tập Thứ 2'), 'Lower');
    await luu();
    await waitFor(() =>
      expect(chuToast.result.current).toBe('Đã lưu kế hoạch. Thay đổi áp dụng từ ngày mai.'),
    );
  });

  test('ô tên buổi: không gõ thì hiện phần đầu của tên dài, đang gõ thì để con trỏ tự do', async () => {
    gaLapGet();
    await moMan();
    await oTen();
    const oBuoi = () => screen.getByLabelText('Tên buổi tập Thứ 2');

    expect(oBuoi().props.selection).toEqual({ start: 0, end: 0 });
    await fireEvent(oBuoi(), 'focus');
    expect(oBuoi().props.selection).toBeUndefined();
    await fireEvent(oBuoi(), 'blur');
    expect(oBuoi().props.selection).toEqual({ start: 0, end: 0 });
  });

  const TRONG = { ...BAN_SUA, bua_an: [], lich_tap: [], can_nang_moi_tuan: null };

  test('bỏ hết nội dung thì báo và không gửi', async () => {
    gaLapGet(() => ({ ...TRONG, can_nang_moi_tuan: 2 }));
    const put = jest.spyOn(getMobClient(), 'put');
    await moMan();
    await oTen();
    await fireEvent.press(screen.getByRole('checkbox', { name: /Cân nặng/ }));

    await luu();

    expect(screen.getByText(/Lộ trình đang trống/)).toBeTruthy();
    expect(put).not.toHaveBeenCalled();
  });

  test('lộ trình vốn không còn nội dung thì vẫn sửa được tên', async () => {
    gaLapGet(() => TRONG);
    const put = jest.spyOn(getMobClient(), 'put').mockResolvedValue({ data: undefined });
    await moMan();
    await fireEvent.changeText(await oTen(), 'Tên mới');

    await luu();

    await waitFor(() => expect(mockBack).toHaveBeenCalled());
    expect(put.mock.calls[0]?.[1]).toMatchObject({ ten_lo_trinh: 'Tên mới' });
  });

  test('thiếu tên thì báo và không gửi', async () => {
    gaLapGet();
    const put = jest.spyOn(getMobClient(), 'put');
    await moMan();
    await fireEvent.changeText(await oTen(), ' ');

    await luu();

    expect(screen.getByText('Vui lòng nhập tên lộ trình.')).toBeTruthy();
    expect(put).not.toHaveBeenCalled();
  });

  test('server từ chối thì hiện lỗi và giữ form', async () => {
    gaLapGet();
    jest
      .spyOn(getMobClient(), 'put')
      .mockRejectedValue(new ApiError('Lộ trình đã đóng nên không sửa được.', 422));
    await moMan();
    await fireEvent.changeText(await oTen(), 'Tên mới');

    await luu();

    expect(await screen.findByText('Lộ trình đã đóng nên không sửa được.')).toBeTruthy();
    expect(screen.getByLabelText('Tên lộ trình').props.value).toBe('Tên mới');
    expect(mockBack).not.toHaveBeenCalled();
  });

  test('form cũ hơn bản đang lưu thì hiện thông báo của server và giữ form', async () => {
    gaLapGet();
    const cau = 'Lộ trình vừa được sửa. Hãy mở lại để xem bản mới.';
    const put = jest.spyOn(getMobClient(), 'put').mockRejectedValue(new ApiError(cau, 409));
    await moMan();
    await fireEvent.changeText(await oTen(), 'Tên mới');

    await luu();

    expect(await screen.findByText(cau)).toBeTruthy();
    expect(put.mock.calls[0]?.[1]).toMatchObject({ phien_ban: 3 });
    expect(mockBack).not.toHaveBeenCalled();
  });

  test('không nạp được thì hiện lý do, không dựng form', async () => {
    gaLapGet(() => {
      throw new ApiError('Lộ trình đã đóng nên không sửa được.', 422);
    });
    await moMan();

    expect(
      await screen.findByText('Lộ trình đã đóng nên không sửa được.', {}, { timeout: 10_000 }),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Tên lộ trình')).toBeNull();
  }, 20_000);

  test('rời màn thì trả lại kế hoạch đang soạn dở của form tạo lộ trình', async () => {
    gaLapGet();
    const dangSoan = [{ id: 'sang', ten: 'Bữa đang soạn', gio: '06:00', bat: true }];
    await act(() => datBuaAn(dangSoan));
    const man = await moMan();
    await oTen();
    expect(layBanNhap().buaAn.map((b) => b.ten)).toEqual(['Bữa sáng']);

    await act(() => man.unmount());

    expect(layBanNhap().buaAn).toEqual(dangSoan);
  });
});
