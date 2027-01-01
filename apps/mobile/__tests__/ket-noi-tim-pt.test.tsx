import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { Alert, type AlertButton } from 'react-native';
import { ApiError } from '@/core/api/api-error';
import { NutQuanHe } from '@/features/ket-noi';
import { ketNoiApi } from '@/features/ket-noi/api/ket-noi-api';
import { TimPtScreen } from '@/features/tim-pt';
import { timPtApi } from '@/features/tim-pt/api/tim-pt-api';
import type { PtTomTat } from '@/features/tim-pt/types';
import { createQueryClient } from '@/providers/app-providers';
import { danhMucApi } from '@/shared/api/danh-muc-api';
import { ThemeProvider } from '@/shared/theme/theme';
import { ToastChung } from '@/shared/ui-kit';

const mockNavigate = jest.fn();
jest.mock('expo-router', () => ({
  router: { navigate: (href: string) => mockNavigate(href) },
  useRouter: () => ({ push: jest.fn(), back: jest.fn() }),
}));

beforeEach(() => {
  mockNavigate.mockClear();
  jest.spyOn(danhMucApi, 'get').mockResolvedValue([]);
});
let client: ReturnType<typeof createQueryClient> | undefined;
afterEach(() => {
  // Bỏ hẹn giờ dọn cache, không thì jest không thoát.
  client?.clear();
  jest.restoreAllMocks();
});

const ve = (con: ReactNode) => {
  client = createQueryClient();
  const taiLai = jest.spyOn(client, 'invalidateQueries');
  return render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        {con}
        <ToastChung />
      </ThemeProvider>
    </QueryClientProvider>,
  ).then(() => taiLai);
};

const nut = (trangThai: 'chua_ket_ban' | 'da_gui_loi_moi') => (
  <NutQuanHe
    taiKhoanId="kia"
    tenHienThi="Minh"
    trangThaiKetBan={trangThai}
    loiMoiId={trangThai === 'da_gui_loi_moi' ? 'lm-1' : null}
    dangTheoDoi={false}
  />
);

test('kết bạn lỗi thì hiện lý do server trả và tải lại trạng thái quan hệ', async () => {
  jest
    .spyOn(ketNoiApi, 'guiLoiMoiKetBan')
    .mockRejectedValue(new ApiError('Người này không nhận lời mời kết bạn.', 403, 'FORBIDDEN'));
  const taiLai = await ve(nut('chua_ket_ban'));

  await fireEvent.press(screen.getByText('Kết bạn'));

  expect(await screen.findByText('Người này không nhận lời mời kết bạn.')).toBeTruthy();
  expect(taiLai).toHaveBeenCalledWith({ queryKey: ['ket-noi'] });
  expect(mockNavigate).not.toHaveBeenCalled();
});

test('thao tác cần hồ sơ mà tài khoản chưa có thì mở bước thiết lập', async () => {
  jest
    .spyOn(ketNoiApi, 'theoDoi')
    .mockRejectedValue(new ApiError('Bạn cần thiết lập hồ sơ.', 403, 'PROFILE_REQUIRED'));
  await ve(nut('chua_ket_ban'));

  await fireEvent.press(screen.getByText('Theo dõi'));

  await waitFor(() => expect(mockNavigate).toHaveBeenCalledWith('/profile-setup'));
});

test('hủy lời mời chỉ gửi sau khi xác nhận', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const huy = jest.spyOn(ketNoiApi, 'huyLoiMoi').mockResolvedValue(undefined as never);
  await ve(nut('da_gui_loi_moi'));

  await fireEvent.press(screen.getByText('Đã gửi lời mời'));
  expect(huy).not.toHaveBeenCalled();
  const cacNut = alert.mock.calls[0]![2] as AlertButton[];
  await act(async () => cacNut.find((n) => n.style === 'destructive')!.onPress!());

  expect(huy).toHaveBeenCalledWith('lm-1');
});

test('tìm PT tải tiếp trang sau khi cuộn tới cuối và dừng ở trang cuối', async () => {
  const pt = (id: string) =>
    ({
      tai_khoan_id: id,
      ten_hien_thi: `HLV ${id}`,
      chuyen_mon: [],
      so_nam_kinh_nghiem: 2,
      so_nguoi_theo_doi: 5,
      trang_thai_xac_minh: 'da_xac_minh',
    }) as unknown as PtTomTat;
  const tim = jest.spyOn(timPtApi, 'tim').mockImplementation(async ({ page = 1 }) => ({
    data: [pt(`trang${page}`)],
    meta: { page, page_size: 1, total: 2, total_page: 2 },
  }));
  await ve(<TimPtScreen />);
  expect(await screen.findByText('HLV trang1')).toBeTruthy();
  expect(screen.getByText('2 PT')).toBeTruthy();
  expect(screen.getByText('Chưa có đánh giá · 5 người theo dõi')).toBeTruthy();

  const cuoi = () => fireEvent(screen.getByText('HLV trang1'), 'endReached');
  await cuoi();
  expect(await screen.findByText('HLV trang2')).toBeTruthy();
  expect(screen.getByText('HLV trang1')).toBeTruthy();
  await cuoi();

  expect(tim).toHaveBeenCalledTimes(2);
});

test('mất mạng: Tìm PT không hiện chuyên môn viết sẵn, thử lại thì tải cả danh mục', async () => {
  jest.mocked(danhMucApi.get).mockRejectedValue(new ApiError('Không thể kết nối.', 400));
  jest.spyOn(timPtApi, 'tim').mockRejectedValue(new ApiError('Không thể kết nối.', 400));
  await ve(<TimPtScreen />);
  expect(
    await screen.findByText('Không tải được danh sách chuyên môn. Bấm để thử lại.'),
  ).toBeTruthy();
  expect(screen.queryByText('Giữ dáng')).toBeNull();
  // Ô tỉnh cũng nói là tải lỗi, không mở ra danh sách trống.
  expect(screen.getByText('Không tải được danh sách.')).toBeTruthy();
  expect(screen.getByLabelText('Tỉnh/Thành phố')).toBeDisabled();

  jest
    .mocked(danhMucApi.get)
    .mockResolvedValue([
      { ma_dinh_danh: 'chuyen_mon_pt', items: [{ ma: 'tang_co', ten: 'Tăng cơ' }] },
    ] as never);
  await fireEvent.press(await screen.findByText('Thử lại'));
  expect(await screen.findByText('Tăng cơ')).toBeTruthy();
  expect(screen.queryByText(/Không tải được danh sách chuyên môn/)).toBeNull();
});
