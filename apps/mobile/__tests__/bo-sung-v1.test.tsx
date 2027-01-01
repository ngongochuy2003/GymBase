import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react-native';
import type { ReactNode } from 'react';
import { DanhSachKetNoiScreen, NutQuanHe } from '@/features/ket-noi';
import { TimPtScreen } from '@/features/tim-pt';
import { ThemeProvider } from '@/shared/theme/theme';

jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ push: jest.fn(), back: jest.fn(), navigate: jest.fn() }),
}));

jest.mock('@/core/auth/session', () => ({
  useSession: () => ({
    user: { id: 'me-1', ho_ten: 'Tôi' },
    status: 'authenticated',
  }),
}));

jest.mock('@/features/ket-noi/api/ket-noi-api', () => ({
  ketNoiApi: {
    layTongQuan: jest.fn().mockResolvedValue({ so_ban_be: 1, so_dang_theo_doi: 1, so_nguoi_theo_doi: 1 }),
    layTrangThai: jest.fn(),
    layBanBe: jest.fn().mockResolvedValue([]),
    layDangTheoDoi: jest.fn().mockResolvedValue([]),
    layNguoiTheoDoi: jest.fn().mockResolvedValue([]),
    guiLoiMoiKetBan: jest.fn(),
    chapNhanLoiMoi: jest.fn(),
    tuChoiLoiMoi: jest.fn(),
    huyLoiMoi: jest.fn(),
    huyKetBan: jest.fn(),
    theoDoi: jest.fn(),
    boTheoDoi: jest.fn(),
    chanTaiKhoan: jest.fn(),
    boChanTaiKhoan: jest.fn(),
  },
}));

jest.mock('@/features/tim-pt/api/tim-pt-api', () => ({
  timPtApi: {
    tim: jest.fn().mockResolvedValue({
      data: [
        {
          tai_khoan_id: 'pt-1',
          ten_hien_thi: 'HLV Tuấn',
          ten_nguoi_dung: 'tuan.pt',
          anh_dai_dien_tep_tin_id: null,
          gioi_thieu: 'Chuyên tăng cơ',
          khu_vuc_hoat_dong: 'tinh_01',
          chuyen_mon: ['tang_co'],
          so_nam_kinh_nghiem: 4,
          hinh_thuc_huan_luyen: 'ca_hai',
          trang_thai_xac_minh: 'da_xac_minh',
        },
      ],
      meta: { page: 1, page_size: 20, total: 1, total_page: 1 },
    }),
  },
}));

jest.mock('@/shared/api/danh-muc-api', () => ({
  danhMucApi: {
    get: jest.fn().mockResolvedValue([]),
  },
}));

function Wrapper({ children }: { children: ReactNode }) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  return (
    <QueryClientProvider client={client}>
      <ThemeProvider>{children}</ThemeProvider>
    </QueryClientProvider>
  );
}

describe('GymBase V1 bổ sung UI', () => {
  it('NutQuanHe ẩn khi xem hồ sơ chính chủ và hiện đúng trạng thái khi xem người khác', async () => {
    const { rerender } = await render(
      <Wrapper>
        <NutQuanHe
          taiKhoanId="me-1"
          trangThaiKetBan="chua_ket_ban"
          loiMoiId={null}
          dangTheoDoi={false}
          isSelf
        />
      </Wrapper>,
    );
    expect(screen.queryByText('Kết bạn')).toBeNull();

    await rerender(
      <Wrapper>
        <NutQuanHe
          taiKhoanId="u-2"
          trangThaiKetBan="nhan_loi_moi"
          loiMoiId="lm-1"
          dangTheoDoi={false}
        />
      </Wrapper>,
    );
    expect(screen.getByText('Chấp nhận')).toBeTruthy();
    expect(screen.getByText('Từ chối')).toBeTruthy();
    expect(screen.getByText('Theo dõi')).toBeTruthy();
  });

  it('TimPtScreen hiển thị đúng bố cục Figma: header Tìm PT, 3 card lọc và thẻ PT (QA01)', async () => {
    await render(
      <Wrapper>
        <TimPtScreen />
      </Wrapper>,
    );

    expect(screen.getByText('Tìm PT')).toBeTruthy();
    expect(screen.getByText('Khu vực')).toBeTruthy();
    expect(screen.getByText('Tỉnh/Thành phố')).toBeTruthy();
    expect(screen.getByText('Phường/Xã')).toBeTruthy();
    expect(screen.getByText('Kinh nghiệm huấn luyện')).toBeTruthy();
    expect(screen.getByText('Mục tiêu / Chuyên môn')).toBeTruthy();
    expect(screen.getByText('Đặt lại')).toBeTruthy();
    expect(await screen.findByText('HLV Tuấn')).toBeTruthy();
  });

  it('DanhSachKetNoiScreen hiển thị tiêu đề theo tab và bộ lọc vai trò theo Figma (QA09)', async () => {
    await render(
      <Wrapper>
        <DanhSachKetNoiScreen initialTab="ban-be" />
      </Wrapper>,
    );

    // Chưa tải xong thì chưa ghi số.
    expect(screen.getByText('Bạn bè')).toBeTruthy();
    expect(await screen.findByText('Bạn bè (0)')).toBeTruthy();
    expect(screen.getByLabelText('Tìm kiếm')).toBeTruthy();
    expect(screen.getByText('Tất cả')).toBeTruthy();
    expect(screen.getByText('PT (0)')).toBeTruthy();
    expect(screen.getByText('Học viên (0)')).toBeTruthy();
  });
});
