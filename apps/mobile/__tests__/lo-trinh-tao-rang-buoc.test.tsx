import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { Alert, ScrollView } from 'react-native';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import {
  datBuaAn,
  datLaiBanNhap,
  layBanNhap,
} from '@/features/lo-trinh/data/ban-nhap-lo-trinh-store';
import { DatBuaAnScreen } from '@/features/lo-trinh/screens/dat-bua-an-screen';
import { TaoLoTrinhScreen } from '@/features/lo-trinh/screens/tao-lo-trinh-screen';
import { homNayVietNam } from '@/features/lo-trinh/utils/ngay';
import { AppProviders } from '@/providers/app-providers';
import type { PropsWithChildren } from 'react';
import { bamDoi } from '../test-helpers/bam-doi';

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
jest.mock('@/core/auth/session', () => ({
  SessionProvider: ({ children }: PropsWithChildren) => children,
  useSession: () => ({ status: 'authenticated', user: { id: 'toi', ho_ten: 'Trần Đức Anh' } }),
}));

const DANG_CHAY = {
  id: 'cu',
  ten_lo_trinh: 'Giảm mỡ hè',
  loai_lo_trinh: 'don',
  trang_thai: 'dang_hoat_dong',
  tu_tao: true,
  ngay_bat_dau: homNayVietNam(),
  ngay_ket_thuc: homNayVietNam(),
  so_tuan: 4,
  tuan_hien_tai: 1,
  tien_do: 0,
  ly_do_dong: null,
  pt: null,
};

/** Nháp đã đủ các ô bắt buộc, không bữa, không buổi, không theo dõi; `phan` ghi đè. */
const nhapDu = (phan: Record<string, unknown> = {}) => ({
  ten: 'Giảm mỡ 4 tuần',
  mucTieu: 'giam_mo',
  thoiGian: '4',
  ngayBatDau: homNayVietNam(),
  hocVien: [{ id: 'quan', ten: 'Minh Quân' }],
  buaAn: [{ id: 'sang', ten: 'Bữa sáng', gio: '07:00', bat: true }],
  lichTap: { chung: [], rieng: {} },
  canNang: { bat: false, tanSuat: '2' },
  anhCoThe: { bat: false, tanSuat: '2' },
  ghiChu: '',
  ...phan,
});

function gaLap({
  laPt = true,
  dangChay = false,
  nhap = null,
  canNangHoSo,
}: { laPt?: boolean; dangChay?: boolean; nhap?: object | null; canNangHoSo?: number } = {}) {
  jest.spyOn(getMobClient(), 'get').mockImplementation(async (url) => {
    if (url === '/lo-trinh/nhap') return { data: { du_lieu: nhap, anh: [] } };
    if (url === '/ho-so/toi' && canNangHoSo !== undefined)
      return { data: { tai_khoan_id: 'toi', chi_so_co_the: { can_nang_kg: canNangHoSo } } };
    if (url === '/auth/quyen-han') return { data: { la_pt_da_xac_minh: laPt } };
    if (url === '/lo-trinh/cua-toi')
      return {
        data: { loi_moi: [], dang_thuc_hien: dangChay ? [DANG_CHAY] : [], da_ket_thuc: [] },
      };
    if (url === '/danh-muc')
      return {
        data: [{ ma_dinh_danh: 'muc_tieu_tap_luyen', items: [{ ma: 'giam_mo', ten: 'Giảm mỡ' }] }],
      };
    throw new ApiError('Không tìm thấy dữ liệu.', 404);
  });
  return jest.spyOn(getMobClient(), 'post').mockResolvedValue({ data: { id: 'moi' } });
}

async function moForm(coNhap = false) {
  await render(
    <AppProviders>
      <TaoLoTrinhScreen />
    </AppProviders>,
  );
  if (coNhap) await fireEvent.press(await screen.findByLabelText('Soạn tiếp'));
  await screen.findByLabelText('Tên lộ trình');
}
const bamTao = () => fireEvent.press(screen.getByLabelText('Tạo lộ trình'));

beforeEach(async () => {
  mockReplace.mockClear();
  mockBack.mockClear();
  await act(() => datLaiBanNhap());
});
afterEach(() => jest.restoreAllMocks());

describe('đang có lộ trình chưa kết thúc', () => {
  test('chưa phải PT xác minh: báo ngay khi mở, không bắt điền form, có lối sang lộ trình cũ', async () => {
    gaLap({ laPt: false, dangChay: true, nhap: nhapDu() });
    await render(
      <AppProviders>
        <TaoLoTrinhScreen />
      </AppProviders>,
    );
    expect(
      await screen.findByText('Bạn đang có lộ trình “Giảm mỡ hè” chưa kết thúc.'),
    ).toBeTruthy();
    expect(screen.queryByLabelText('Tên lộ trình')).toBeNull();
    expect(screen.queryByLabelText('Soạn tiếp')).toBeNull();

    await fireEvent.press(screen.getByLabelText('Xem lộ trình đang có'));
    expect(mockReplace).toHaveBeenCalledWith({
      pathname: '/chi-tiet-hoc-vien',
      params: { id: 'cu' },
    });
  });

  test('PT xác minh: tạo cho học viên thì không bị chặn', async () => {
    const post = gaLap({ dangChay: true, nhap: nhapDu() });
    await moForm(true);
    expect(screen.queryByText(/Bạn đang tham gia lộ trình/)).toBeNull();
    await bamTao();
    await waitFor(() =>
      expect(mockReplace).toHaveBeenCalledWith({
        pathname: '/chi-tiet-hoc-vien',
        params: { id: 'moi' },
      }),
    );
    expect(post).toHaveBeenCalledTimes(1);
  });

  test('PT xác minh chọn chính mình: báo ngay dưới ô học viên và không gửi', async () => {
    const post = gaLap({ dangChay: true, nhap: nhapDu({ hocVien: [{ id: 'toi', ten: 'Tôi' }] }) });
    await moForm(true);
    expect(await screen.findByText(/Bạn đang tham gia lộ trình “Giảm mỡ hè”/)).toBeTruthy();
    await bamTao();
    expect(post).not.toHaveBeenCalled();
  });
});

test('chưa phải PT xác minh: form nói rõ lộ trình dành cho chính mình', async () => {
  gaLap({ laPt: false });
  await moForm();
  expect(await screen.findByText(/Lộ trình này dành cho chính bạn/)).toBeTruthy();
  expect(screen.queryByText('Học viên tham gia')).toBeNull();
});

describe('hỏi trước khi thoát', () => {
  test('"Bỏ thay đổi" trả bữa ăn đã sửa ở màn con về bản lúc mở', async () => {
    gaLap();
    const hoi = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await moForm();
    const luc = layBanNhap().buaAn;
    await act(() => datBuaAn(luc.map((b) => ({ ...b, moTa: 'Sửa ở màn con' }))));

    await fireEvent.press(screen.getByLabelText('Quay lại'));
    expect(hoi).toHaveBeenCalledTimes(1);
    expect(mockBack).not.toHaveBeenCalled();
    await act(async () =>
      hoi.mock.calls[0]?.[2]?.find((n) => n.text === 'Bỏ thay đổi')?.onPress?.(),
    );

    expect(layBanNhap().buaAn).toEqual(luc);
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('gõ mô tả món rồi xóa trắng thì coi như chưa đổi, không hỏi', async () => {
    gaLap();
    const hoi = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await moForm();
    await act(() => datBuaAn(layBanNhap().buaAn.map((b) => ({ ...b, moTa: '' }))));

    await fireEvent.press(screen.getByLabelText('Quay lại'));
    expect(hoi).not.toHaveBeenCalled();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });
});

describe('cân nặng hiện tại lấy từ hồ sơ khi tạo cho mình (TC-058)', () => {
  const oHienTai = () => screen.getByLabelText('Cân nặng hiện tại (kg)');
  const oMucTieu = () => screen.getByLabelText('Cân nặng mục tiêu (kg)');
  async function chonGiamMo() {
    await waitFor(() => expect(screen.getByLabelText('Mục tiêu')).toBeEnabled());
    await fireEvent.press(screen.getByLabelText('Mục tiêu'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Giảm mỡ' }));
  }

  test('điền sẵn, sửa được, xóa trắng thì để trống', async () => {
    gaLap({ laPt: false, canNangHoSo: 68.5 });
    await moForm();
    await chonGiamMo();

    await waitFor(() => expect(oHienTai().props.value).toBe('68,5'));
    await fireEvent.changeText(oHienTai(), '');
    expect(oHienTai().props.value).toBe('');
    await fireEvent.changeText(oHienTai(), '70.2');
    expect(oHienTai().props.value).toBe('70,2');
  });

  test('số điền sẵn không tính là đã nhập: thoát không hỏi', async () => {
    gaLap({ laPt: false, canNangHoSo: 68.5 });
    const hoi = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
    await moForm();
    await waitFor(() => expect(getMobClient().get).toHaveBeenCalledWith('/ho-so/toi'));

    await fireEvent.press(screen.getByLabelText('Quay lại'));

    expect(hoi).not.toHaveBeenCalled();
    expect(mockBack).toHaveBeenCalledTimes(1);
  });

  test('không đặt cân nặng mục tiêu thì vẫn tạo được; có đặt thì gửi số từ hồ sơ', async () => {
    const post = gaLap({ laPt: false, canNangHoSo: 68.5 });
    await act(() =>
      datBuaAn([{ id: 'sang', ten: 'Bữa sáng', gio: '07:00', bat: true, moTa: 'Phở' }]),
    );
    await moForm();
    await fireEvent.changeText(screen.getByLabelText('Tên lộ trình'), 'Giảm mỡ');
    await chonGiamMo();
    await waitFor(() => expect(oHienTai().props.value).toBe('68,5'));
    await bamTao();
    expect(screen.queryByText(/Nhập đủ cả hai cân nặng/)).toBeNull();

    await fireEvent.changeText(oMucTieu(), '65');
    await fireEvent.press(screen.getByLabelText('Thời gian'));
    await fireEvent.press(screen.getByRole('radio', { name: '1 tháng (4 tuần)' }));
    await bamTao();
    await waitFor(() =>
      expect(post).toHaveBeenCalledWith(
        '/lo-trinh',
        expect.objectContaining({ gia_tri_bat_dau: 68.5, gia_tri_muc_tieu: 65 }),
      ),
    );
  });

  test('PT tạo cho học viên thì không lấy cân nặng của PT', async () => {
    gaLap({ laPt: true, canNangHoSo: 68.5 });
    await moForm();
    await chonGiamMo();
    expect(oHienTai().props.value).toBe('');
  });

  test('mở nháp đã lưu bằng dấu chấm thì hiện dấu phẩy (TC-105)', async () => {
    gaLap({ nhap: nhapDu({ canNangHienTai: '68.5', canNangMucTieu: '65' }) });
    await moForm(true);
    await waitFor(() => expect(oHienTai().props.value).toBe('68,5'));
  });
});

describe('kiểm lỗi khi bấm tạo', () => {
  test('sửa đúng ô nào thì lỗi ô đó mất ngay, ô khác còn', async () => {
    gaLap();
    await moForm();
    await bamTao();
    expect(screen.getByText('Vui lòng nhập tên lộ trình.')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText('Tên lộ trình'), 'Giảm mỡ');
    expect(screen.queryByText('Vui lòng nhập tên lộ trình.')).toBeNull();
    expect(screen.getByText('Vui lòng chọn mục tiêu.')).toBeTruthy();
  });

  test('cuộn tới ô lỗi đầu tiên', async () => {
    gaLap({ nhap: nhapDu({ thoiGian: null }) });
    const cuon = jest.spyOn(ScrollView.prototype, 'scrollTo').mockImplementation(() => undefined);
    await moForm(true);
    // Khối hoặc hàng chứa nhãn là phần tử gần nhất có ghi vị trí.
    const datViTri = async (nhan: RegExp, y: number) => {
      let o = screen.getByText(nhan).parent;
      while (o && !o.props.onLayout) o = o.parent;
      await fireEvent(o!, 'layout', {
        nativeEvent: { layout: { x: 0, y, width: 100, height: 40 } },
      });
    };
    await datViTri(/^Thông tin cơ bản$/, 50);
    await datViTri(/^Thời gian \*$/, 400);

    await bamTao();
    expect(cuon).toHaveBeenCalledWith({ y: 50 + 400 - 12, animated: true });
  });

  test('cân nặng mục tiêu ngược chiều thì báo và không gửi', async () => {
    const post = gaLap({ nhap: nhapDu({ canNangHienTai: '70', canNangMucTieu: '80' }) });
    await moForm(true);
    // Nhãn hiện đủ chữ, đơn vị nằm trong ô.
    expect(await screen.findByText('Cân nặng hiện tại')).toBeTruthy();
    expect(screen.getByText('Cân nặng mục tiêu')).toBeTruthy();
    expect(screen.getAllByText('kg')).toHaveLength(2);
    await bamTao();
    expect(screen.getByText(/thấp hơn cân nặng hiện tại/)).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });

  test('lộ trình không có nội dung nào thì báo và không gửi', async () => {
    const post = gaLap({ nhap: nhapDu({ buaAn: [] }) });
    await moForm(true);
    await bamTao();
    expect(screen.getByText(/Lộ trình đang trống/)).toBeTruthy();
    expect(post).not.toHaveBeenCalled();
  });
});

test('màn bữa ăn: tên trống thì báo dưới ô và "Xong" ở lại', async () => {
  await act(() => datBuaAn([{ id: 'sang', ten: 'Bữa sáng', gio: '07:00', bat: true }]));
  await render(
    <AppProviders>
      <DatBuaAnScreen buaId="sang" />
    </AppProviders>,
  );
  await fireEvent.changeText(screen.getByLabelText('Tên bữa'), ' ');
  expect(screen.getByText('Vui lòng nhập tên bữa ăn.')).toBeTruthy();
  await fireEvent.press(screen.getByLabelText('Xong'));
  expect(mockBack).not.toHaveBeenCalled();

  await fireEvent.changeText(screen.getByLabelText('Tên bữa'), 'Bữa xế');
  await fireEvent.press(screen.getByLabelText('Xong'));
  expect(mockBack).toHaveBeenCalledTimes(1);
});

test('bấm đôi nút tạo: chỉ tạo một lộ trình', async () => {
  const post = gaLap({ nhap: nhapDu() });
  await moForm(true);
  await bamDoi(screen.getByLabelText('Tạo lộ trình'));
  await waitFor(() => expect(mockReplace).toHaveBeenCalled());
  expect(post).toHaveBeenCalledTimes(1);
});

test('tạo lỗi rồi bấm lại: gửi đúng mã cũ để server không tạo và mời lần nữa', async () => {
  const post = gaLap({ nhap: nhapDu() });
  post.mockRejectedValueOnce(new ApiError('Không thể kết nối.', 400));
  await moForm(true);
  await bamTao();
  await waitFor(() => expect(screen.getByLabelText('Tạo lộ trình')).toBeEnabled());
  await bamTao();
  await waitFor(() => expect(mockReplace).toHaveBeenCalled());
  const ma = post.mock.calls.map((c) => (c[1] as { ma_lo_trinh_client: string }).ma_lo_trinh_client);
  expect(ma[0]).toBeTruthy();
  expect(ma).toEqual([ma[0], ma[0]]);
});
