import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import type { ReactNode } from 'react';
import { ChiTietChatScreen, tinNhanApi, xoaTinDangGui } from '@/features/tin-nhan';
import type { CuocTroChuyen, TinNhan } from '@/features/tin-nhan';
import { uploadMultipartFile } from '@/shared/file/file-uploader';
import { ThemeProvider } from '@/shared/theme/theme';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
// Ionicons nạp font qua expo-font, không chạy được trong Jest.
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));
jest.mock('@/shared/components/user-avatar', () => ({
  UserAvatar: () => null,
  useFileUrl: (id?: string | null) => (id ? `https://kho.test/${id}` : undefined),
}));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('@/shared/file/file-uploader', () => ({
  uploadMultipartFile: jest.fn(),
  kiemTraVideoKhiChon: () => null,
}));
jest.mock('@/features/tin-nhan/api/tin-nhan-api', () => ({
  tinNhanApi: {
    layHoiThoai: jest.fn(),
    layTinNhan: jest.fn(),
    taiBu: jest.fn(),
    danhDauDaDoc: jest.fn(),
    guiTinNhan: jest.fn(),
  },
}));
jest.mock('@/features/cuoc-goi/api/cuoc-goi-api', () => ({
  cuocGoiApi: { dangDienRa: jest.fn() },
}));

const api = jest.mocked(tinNhanApi);
const taiLen = jest.mocked(uploadMultipartFile);
const boChon = jest.mocked(ImagePicker);

const hoiThoai: CuocTroChuyen = {
  id: 'h1',
  trang_thai_hoi_thoai: 'da_chap_nhan',
  la_nguoi_khoi_tao: true,
  doi_phuong_id: 'u2',
  doi_phuong_ten: 'Nam',
  doi_phuong_username: 'nam',
  doi_phuong_vai_tro: 'hoc_vien',
  doi_phuong_anh_id: null,
  tin_nhan_cuoi: null,
  ngay_cap_nhat: '2026-12-11T08:00:00Z',
  so_chua_doc: 0,
  bi_chan: false,
  la_ban_be: true,
  thu_tu_cuoi: 0,
  doi_phuong_doc_den: null,
  tat_thong_bao: false,
};

const tin = (khac: Partial<TinNhan> = {}): TinNhan => ({
  id: 't1',
  cuoc_tro_chuyen_id: 'h1',
  nguoi_gui_id: 'u2',
  loai_tin_nhan: 'tep_tin',
  noi_dung: null,
  ngay_gui: '2026-12-11T08:01:00Z',
  la_cua_toi: false,
  thu_tu: 1,
  thu_tu_thay_doi: 1,
  da_xoa: false,
  tep_tin_id: 'f1',
  loai_tep: 'anh',
  ...khac,
});

async function moChat(tins: TinNhan[] = []) {
  api.layHoiThoai.mockResolvedValue(hoiThoai);
  api.layTinNhan.mockResolvedValue(tins);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: Infinity }, mutations: { retry: false, gcTime: Infinity } },
  });
  const Wrapper = ({ children }: { children: ReactNode }) => (
    <ThemeProvider>
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    </ThemeProvider>
  );
  await render(<ChiTietChatScreen cuocTroChuyenId="h1" />, { wrapper: Wrapper });
  await screen.findByText('Nam');
}

async function chonTu(nhan: string) {
  await fireEvent.press(await screen.findByLabelText('Đính kèm'));
  await fireEvent.press(await screen.findByLabelText(nhan));
}

beforeEach(() => {
  jest.resetAllMocks();
  xoaTinDangGui();
  api.danhDauDaDoc.mockResolvedValue(undefined);
  boChon.requestMediaLibraryPermissionsAsync.mockResolvedValue({ granted: true } as never);
  boChon.requestCameraPermissionsAsync.mockResolvedValue({ granted: true } as never);
});

describe('ảnh trong khung chat', () => {
  it('chọn ảnh từ thư viện thì tải lên rồi gửi tin kèm ảnh đó', async () => {
    boChon.launchImageLibraryAsync.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///anh.jpg', type: 'image' }],
    } as never);
    taiLen.mockResolvedValue({ file_id: 'f9' } as never);
    api.guiTinNhan.mockResolvedValue(tin({ id: 't9', tep_tin_id: 'f9', la_cua_toi: true }));
    await moChat();

    await chonTu('Ảnh hoặc video từ thư viện');

    await waitFor(() =>
      expect(api.guiTinNhan).toHaveBeenCalledWith(
        expect.objectContaining({ cuoc_tro_chuyen_id: 'h1', tep_tin_id: 'f9', noi_dung: '' }),
      ),
    );
    expect(taiLen).toHaveBeenCalledWith('file:///anh.jpg', 'tin_nhan_anh', expect.anything());
    expect(await screen.findByLabelText('Ảnh trong tin nhắn')).toBeTruthy();
  });

  it('gửi lỗi thì bấm gửi lại, không tải ảnh lên lần nữa', async () => {
    boChon.launchImageLibraryAsync.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///anh.jpg', type: 'image' }],
    } as never);
    taiLen.mockResolvedValue({ file_id: 'f9' } as never);
    api.guiTinNhan.mockRejectedValueOnce(new Error('mất mạng'));
    api.guiTinNhan.mockResolvedValue(tin({ id: 't9', tep_tin_id: 'f9', la_cua_toi: true }));
    await moChat();
    await chonTu('Ảnh hoặc video từ thư viện');

    await fireEvent.press(await screen.findByLabelText('Gửi lại'));

    await waitFor(() => expect(api.guiTinNhan).toHaveBeenCalledTimes(2));
    expect(taiLen).toHaveBeenCalledTimes(1);
  });

  it('tin ảnh nhận được hiện ảnh, tin đã thu hồi thì không', async () => {
    await moChat([
      tin(),
      tin({ id: 't2', thu_tu: 2, da_xoa: true, tep_tin_id: null, loai_tep: null }),
    ]);

    expect(await screen.findAllByLabelText('Ảnh trong tin nhắn')).toHaveLength(1);
    expect(screen.getByText('Tin nhắn đã được thu hồi')).toBeTruthy();
  });
});
