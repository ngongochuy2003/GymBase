import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ApiError } from '@/core/api/api-error';
import { ketNoiApi } from '@/features/ket-noi/api/ket-noi-api';
import { DanhSachKetNoiScreen } from '@/features/ket-noi/screens/danh-sach-ket-noi-screen';
import type { NguoiKetNoi } from '@/features/ket-noi/types';
import { createQueryClient } from '@/providers/app-providers';
import { ThemeProvider } from '@/shared/theme/theme';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));
jest.mock('@/core/auth/session', () => ({ useSession: () => ({ user: { id: 'toi' } }) }));

const nguoi = (id: string) =>
  ({
    tai_khoan_id: id,
    ten_hien_thi: `Bạn ${id}`,
    ten_nguoi_dung: id,
    loai_nguoi_dung: 'hoc_vien',
    trang_thai_ket_ban: 'ban_be',
    anh_dai_dien_tep_tin_id: null,
  }) as unknown as NguoiKetNoi;

let client: ReturnType<typeof createQueryClient>;
let layBanBe: jest.SpyInstance;
beforeEach(() => {
  client = createQueryClient();
  client.setDefaultOptions({
    queries: { retry: false, gcTime: Infinity },
    mutations: { retry: false, gcTime: Infinity },
  });
  layBanBe = jest.spyOn(ketNoiApi, 'layBanBe').mockResolvedValue([nguoi('an')]);
});
afterEach(() => {
  client.clear();
  jest.restoreAllMocks();
});

async function moMan() {
  await render(
    <QueryClientProvider client={client}>
      <ThemeProvider>
        <DanhSachKetNoiScreen />
      </ThemeProvider>
    </QueryClientProvider>,
  );
  await screen.findByText('Bạn an');
}

test('tải lại lỗi thì giữ danh sách đang có', async () => {
  await moMan();

  layBanBe.mockRejectedValue(new ApiError('Mất kết nối.'));
  await act(async () => {
    await client.refetchQueries({ queryKey: ['ket-noi'] });
    // react-query báo cho màn ở nhịp sau.
    await new Promise((xong) => setTimeout(xong, 20));
  });

  expect(screen.getByText('Bạn an')).toBeTruthy();
  expect(screen.queryByText('Không tải được danh sách kết nối.')).toBeNull();
});

test('tìm: gõ xong mới gửi một request, danh sách cũ vẫn hiện trong lúc chờ', async () => {
  await moMan();
  layBanBe.mockClear();
  let xong: (ds: NguoiKetNoi[]) => void = () => undefined;
  layBanBe.mockReturnValue(new Promise((resolve) => (xong = resolve)));

  await fireEvent.press(screen.getByLabelText('Tìm kiếm'));
  const o = screen.getByPlaceholderText('Tìm theo tên hoặc @username');
  for (const chu of ['b', 'bi', 'bin', 'binh']) await fireEvent.changeText(o, chu);
  expect(layBanBe).not.toHaveBeenCalled();

  await waitFor(() => expect(layBanBe).toHaveBeenCalledTimes(1));
  expect(layBanBe).toHaveBeenCalledWith(expect.objectContaining({ search: 'binh' }));
  expect(screen.getByText('Bạn an')).toBeTruthy();
  await act(async () => xong([nguoi('binh')]));
  expect(await screen.findByText('Bạn binh')).toBeTruthy();
});

test('chặn xong thì bảng tin, lộ trình, bạn để chọn học viên và tin nhắn tải lại', async () => {
  jest.spyOn(ketNoiApi, 'chanTaiKhoan').mockResolvedValue(undefined as never);
  await moMan();
  const taiLai = jest.spyOn(client, 'invalidateQueries');

  await fireEvent.press(screen.getByLabelText('Tùy chọn kết nối'));
  await fireEvent.press(screen.getByText('Chặn tài khoản'));
  await fireEvent.press(screen.getByText('Chặn'));

  await waitFor(() => expect(taiLai).toHaveBeenCalledWith({ queryKey: ['feed'] }));
  for (const khoa of ['lo-trinh', 'ban-be', 'tin-nhan']) {
    expect(taiLai).toHaveBeenCalledWith({ queryKey: [khoa] });
  }
});
