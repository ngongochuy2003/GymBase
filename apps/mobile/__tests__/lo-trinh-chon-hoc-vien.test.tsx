import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import { datLaiBanNhap } from '@/features/lo-trinh/data/ban-nhap-lo-trinh-store';
import { TaoLoTrinhScreen } from '@/features/lo-trinh/screens/tao-lo-trinh-screen';
import { AppProviders } from '@/providers/app-providers';
import type { PropsWithChildren } from 'react';

jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), canGoBack: () => true }),
}));
jest.mock('expo-image-picker', () => ({
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('@/core/auth/session', () => ({
  SessionProvider: ({ children }: PropsWithChildren) => children,
  useSession: () => ({ status: 'authenticated', user: { id: 'toi', ho_ten: 'Trần Đức Anh' } }),
}));

type BanBeParams = { page: number; search?: string };

function ban(id: string, ten: string) {
  return {
    tai_khoan_id: id,
    ten_hien_thi: ten,
    ten_nguoi_dung: `hv_${id}`,
    anh_dai_dien_url: null,
  };
}

function trang(data: ReturnType<typeof ban>[], page = 1, totalPage = 1) {
  return { data, meta: { page, page_size: 20, total: data.length, total_page: totalPage } };
}

/** HTTP giả ở client: quyền của người gọi và danh sách bạn theo `page`, `search`. */
function gaLapApi({
  laPt = true,
  banBe = () => trang([ban('quan', 'Minh Quân'), ban('anh', 'Mai Anh')]),
}: {
  laPt?: boolean;
  banBe?: (params: BanBeParams) => ReturnType<typeof trang>;
} = {}) {
  return jest.spyOn(getMobClient(), 'get').mockImplementation(async (url, config) => {
    if (url === '/lo-trinh/nhap') return { data: { du_lieu: null, anh: [] } };
    if (url === '/auth/quyen-han') return { data: { la_pt_da_xac_minh: laPt } };
    if (url === '/ban-be') return { data: banBe(config?.params as BanBeParams) };
    if (url === '/danh-muc') return { data: [] };
    throw new Error(`Không giả lập ${url}`);
  });
}

async function moManTao() {
  await render(
    <AppProviders>
      <TaoLoTrinhScreen />
    </AppProviders>,
  );
}

async function moDanhSach() {
  await moManTao();
  // Ô trống có hai nút cùng mở bảng chọn: chữ gợi ý và mũi tên.
  const [nut] = await screen.findAllByLabelText('Chọn học viên tham gia');
  await fireEvent.press(nut!);
}

const dong = (ten: string) => screen.getByRole('checkbox', { name: ten });

beforeEach(() => {
  datLaiBanNhap();
});
afterEach(() => jest.restoreAllMocks());

describe('PT-02 ô "Học viên tham gia" của PT đã xác minh', () => {
  test('mở ô thấy dòng "Tôi" rồi tới bạn bè do API trả, kèm tên người dùng', async () => {
    gaLapApi();
    await moDanhSach();

    expect(await screen.findByText('Minh Quân')).toBeTruthy();
    expect(screen.getByText('@hv_quan')).toBeTruthy();
    expect(screen.getByText('Mai Anh')).toBeTruthy();
    expect(dong('Tôi')).toBeTruthy();
  });

  test('bấm vào khoảng trống của ô cũng mở bảng chọn', async () => {
    gaLapApi();
    await moManTao();
    await fireEvent.press(await screen.findByTestId('o-chon-hoc-vien'));

    expect(await screen.findByText('Minh Quân')).toBeTruthy();
  });

  test('chưa có bạn thì vẫn có dòng "Tôi" và báo chưa có bạn bè', async () => {
    gaLapApi({ banBe: () => trang([]) });
    await moDanhSach();

    expect(await screen.findByText('Bạn chưa có bạn bè nào.')).toBeTruthy();
    expect(dong('Tôi')).toBeTruthy();
  });

  test('chọn "Tôi" thì không chọn được người khác, bỏ "Tôi" thì chọn lại được', async () => {
    gaLapApi();
    await moDanhSach();
    await screen.findByText('Minh Quân');

    await fireEvent.press(dong('Tôi'));
    expect(dong('Minh Quân')).toBeDisabled();
    await fireEvent.press(dong('Minh Quân'));
    await fireEvent.press(screen.getByLabelText('Chọn Minh Quân'));
    expect(dong('Minh Quân')).not.toBeChecked();
    expect(screen.queryByLabelText('Bỏ Minh Quân')).toBeNull();

    await fireEvent.press(dong('Tôi'));
    await fireEvent.press(dong('Minh Quân'));
    expect(screen.getByLabelText('Bỏ Minh Quân')).toBeTruthy();
  });

  test('đã chọn bạn thì không chọn thêm "Tôi", vẫn chọn thêm bạn khác được', async () => {
    gaLapApi();
    await moDanhSach();
    await screen.findByText('Minh Quân');

    await fireEvent.press(dong('Minh Quân'));
    expect(dong('Tôi')).toBeDisabled();
    await fireEvent.press(screen.getByLabelText('Chọn Tôi'));
    expect(screen.queryByLabelText('Bỏ Tôi')).toBeNull();
    await fireEvent.press(dong('Mai Anh'));
    expect(screen.getByLabelText('Xong')).toHaveTextContent('Xong (2)');
  });

  test('gõ tên thì tìm trên server và vẫn giữ người đã chọn', async () => {
    const get = gaLapApi({
      banBe: ({ search }) =>
        trang(search ? [ban('anh', 'Mai Anh')] : [ban('quan', 'Minh Quân'), ban('anh', 'Mai Anh')]),
    });
    await moDanhSach();
    await fireEvent.press(await screen.findByRole('checkbox', { name: 'Minh Quân' }));

    await fireEvent.changeText(screen.getByLabelText('Tìm bạn theo tên'), ' mai ');

    await waitFor(() => expect(screen.queryByRole('checkbox', { name: 'Minh Quân' })).toBeNull());
    expect(dong('Mai Anh')).toBeTruthy();
    expect(screen.getByLabelText('Bỏ Minh Quân')).toBeTruthy();
    expect(get).toHaveBeenCalledWith('/ban-be', {
      params: { page: 1, page_size: 20, search: 'mai' },
    });
  });

  test('kéo tới cuối danh sách thì tải trang kế', async () => {
    gaLapApi({
      banBe: ({ page }) =>
        page === 1 ? trang([ban('quan', 'Minh Quân')], 1, 2) : trang([ban('anh', 'Mai Anh')], 2, 2),
    });
    await moDanhSach();
    await screen.findByText('Minh Quân');
    expect(screen.queryByText('Mai Anh')).toBeNull();

    await fireEvent(screen.getByTestId('danh-sach-ban-be'), 'endReached');

    expect(await screen.findByText('Mai Anh')).toBeTruthy();
    expect(screen.getByText('Minh Quân')).toBeTruthy();
  });

  test('tải danh sách lỗi thì báo lỗi và thử lại được', async () => {
    let loi = true;
    gaLapApi({
      banBe: () => {
        if (loi) throw new ApiError('Dịch vụ đang bận.', 400);
        return trang([ban('quan', 'Minh Quân')]);
      },
    });
    await moDanhSach();
    expect(await screen.findByText('Không tải được danh sách bạn bè.')).toBeTruthy();

    loi = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Thử lại' }));
    expect(await screen.findByText('Minh Quân')).toBeTruthy();
  });
});

describe('PT-02 ô "Học viên tham gia" của người chưa phải PT đã xác minh', () => {
  test('không có ô học viên và nút "Nhập", không tải danh sách bạn, vẫn không bị báo thiếu', async () => {
    const get = gaLapApi({ laPt: false });
    await moManTao();

    await screen.findByLabelText('Tạo lộ trình');
    await waitFor(() => expect(screen.queryByText(/Học viên tham gia/)).toBeNull());
    expect(screen.queryByLabelText('Chọn học viên tham gia')).toBeNull();
    expect(screen.queryByLabelText('Nhập')).toBeNull();
    expect(get).not.toHaveBeenCalledWith('/ban-be', expect.anything());

    // Học viên mặc định là mình nên không bị báo thiếu.
    await fireEvent.press(screen.getByLabelText('Tạo lộ trình'));
    expect(screen.getByText('Vui lòng nhập tên lộ trình.')).toBeTruthy();
    expect(screen.queryByText('Vui lòng chọn ít nhất 1 học viên.')).toBeNull();
  });

  test('chưa kiểm tra được quyền thì không cho chọn và thử lại được', async () => {
    let loi = true;
    jest.spyOn(getMobClient(), 'get').mockImplementation(async (url) => {
      if (url === '/lo-trinh/nhap') return { data: { du_lieu: null, anh: [] } };
      if (url === '/danh-muc') return { data: [] };
      if (loi) throw new ApiError('Dịch vụ đang bận.', 400);
      return { data: { la_pt_da_xac_minh: false } };
    });
    await moManTao();

    expect(await screen.findByText('Không kiểm tra được quyền của bạn.')).toBeTruthy();
    expect(screen.queryByLabelText('Chọn học viên tham gia')).toBeNull();

    loi = false;
    await fireEvent.press(screen.getByRole('button', { name: 'Thử lại' }));
    await waitFor(() => expect(screen.queryByText(/Học viên tham gia/)).toBeNull());
  });
});
