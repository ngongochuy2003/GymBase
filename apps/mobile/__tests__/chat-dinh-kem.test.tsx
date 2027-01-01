import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Audio from 'expo-audio';
import * as ImagePicker from 'expo-image-picker';
import type { ReactNode } from 'react';
import { Alert, AppState } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChiTietChatScreen, tinNhanApi, xoaTinDangGui } from '@/features/tin-nhan';
import type { CuocTroChuyen, TinNhan } from '@/features/tin-nhan';
import { uploadMultipartFile } from '@/shared/file/file-uploader';
import { useCuocGoi } from '@/features/cuoc-goi/runtime';
import { ThemeProvider } from '@/shared/theme/theme';
import { bamDoi } from '../test-helpers/bam-doi';

// eslint-disable-next-line @typescript-eslint/no-require-imports
jest.mock('react-native-reanimated', () => require('react-native-reanimated/mock'));
// Ionicons nạp font qua expo-font, không chạy được trong Jest.
jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]), useRouter: () => ({ push: jest.fn(), back: jest.fn() }) }));
jest.mock('@/shared/components/user-avatar', () => ({
  UserAvatar: () => null,
  useUrlTep: (id?: string | null) => ({
    data: id ? { url: `https://kho.test/${id}`, hetHanMs: 0 } : undefined,
    error: null,
    errorUpdateCount: 0,
  }),
}));
jest.mock('expo-image-picker', () => ({
  requestCameraPermissionsAsync: jest.fn(),
  requestMediaLibraryPermissionsAsync: jest.fn(),
  launchCameraAsync: jest.fn(),
  launchImageLibraryAsync: jest.fn(),
}));
jest.mock('@/shared/file/file-uploader', () => ({
  uploadMultipartFile: jest.fn(),
  THOI_LUONG_VIDEO_TOI_DA_MS: 30_000,
  kiemTraVideoKhiChon: (byte?: number, ms?: number) =>
    ms && ms > 30_500 ? 'Video quá dài' : byte && byte > 1000 ? 'Video quá lớn' : null,
}));
// expo-video là thư viện native, không chạy được trong Jest.
jest.mock('@/shared/ui-kit/post-video-player', () => {
  const { View } = jest.requireActual('react-native');
  return {
    PostVideoPlayer: (p: { accessibilityLabel?: string; onKichThuoc?: (rong: number, cao: number) => void }) => (
      <View accessibilityLabel={p.accessibilityLabel} onLayout={() => p.onKichThuoc?.(720, 1280)} />
    ),
  };
});
jest.mock('@/features/tin-nhan/api/tin-nhan-api', () => ({
  tinNhanApi: {
    layHoiThoai: jest.fn(),
    layTinNhan: jest.fn(),
    taiBu: jest.fn(),
    danhDauDaDoc: jest.fn(),
    guiTinNhan: jest.fn(),
    thaCamXuc: jest.fn(),
    thuHoi: jest.fn(),
  },
}));
jest.mock('@/features/cuoc-goi/api/cuoc-goi-api', () => ({
  cuocGoiApi: { dangDienRa: jest.fn() },
}));

jest.mock('@/features/cuoc-goi/runtime', () => ({
  ...jest.requireActual('@/features/cuoc-goi/runtime'),
  useCuocGoi: jest.fn(),
}));

const trangThaiGoi = jest.mocked(useCuocGoi);
const api = jest.mocked(tinNhanApi);
const taiLen = jest.mocked(uploadMultipartFile);
const boChon = jest.mocked(ImagePicker);
const amThanh = jest.mocked(Audio);

const mayGhi = { prepareToRecordAsync: jest.fn(), record: jest.fn(), stop: jest.fn(), uri: 'file:///ghi.m4a' };
const mayPhat = { play: jest.fn(), pause: jest.fn(), seekTo: jest.fn() };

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

/** Chọn tệp xong còn bước xem trước, bấm Gửi mới đi. */
async function chonRoiGui(nhan: string) {
  await chonTu(nhan);
  await fireEvent.press(await screen.findByLabelText('Gửi tệp đã chọn'));
}

beforeEach(() => {
  jest.resetAllMocks();
  // resetAllMocks xóa cả AppState giả của react-native.
  jest.spyOn(AppState, 'addEventListener').mockReturnValue({ remove: jest.fn() });
  jest.mocked(useSafeAreaInsets).mockReturnValue({ top: 0, bottom: 0, left: 0, right: 0 });
  xoaTinDangGui();
  trangThaiGoi.mockReturnValue({ pha: 'khong' } as never);
  api.danhDauDaDoc.mockResolvedValue(undefined);
  boChon.requestMediaLibraryPermissionsAsync.mockResolvedValue({ granted: true } as never);
  boChon.requestCameraPermissionsAsync.mockResolvedValue({ granted: true } as never);
  amThanh.requestRecordingPermissionsAsync.mockResolvedValue({ granted: true } as never);
  amThanh.setAudioModeAsync.mockResolvedValue(undefined);
  amThanh.useAudioRecorder.mockReturnValue(mayGhi as never);
  amThanh.useAudioRecorderState.mockReturnValue({ isRecording: true, durationMillis: 65_000 } as never);
  amThanh.useAudioPlayer.mockReturnValue(mayPhat as never);
  amThanh.useAudioPlayerStatus.mockReturnValue({ playing: false, currentTime: 0, duration: 12 } as never);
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

    await chonRoiGui('Ảnh hoặc video từ thư viện');

    await waitFor(() =>
      expect(api.guiTinNhan).toHaveBeenCalledWith(
        expect.objectContaining({ cuoc_tro_chuyen_id: 'h1', tep_tin_id: 'f9', noi_dung: '' }),
      ),
    );
    expect(taiLen).toHaveBeenCalledWith('file:///anh.jpg', 'tin_nhan_anh', expect.anything());
    expect(await screen.findByLabelText('Ảnh trong tin nhắn')).toBeTruthy();
  });

  it('chọn nhiều ảnh: xem trước, bỏ bớt rồi gửi lần lượt đúng thứ tự', async () => {
    boChon.launchImageLibraryAsync.mockResolvedValue({
      canceled: false,
      assets: ['a', 'b', 'c'].map((ten) => ({ uri: `file:///${ten}.jpg`, type: 'image' })),
    } as never);
    taiLen.mockImplementation(async (uri) => ({ file_id: `id-${uri}` }) as never);
    api.guiTinNhan.mockImplementation(async (vao) =>
      tin({ id: `t-${vao.tep_tin_id}`, tep_tin_id: vao.tep_tin_id, la_cua_toi: true }),
    );
    await moChat();
    await chonTu('Ảnh hoặc video từ thư viện');

    expect(boChon.launchImageLibraryAsync).toHaveBeenCalledWith(
      expect.objectContaining({ allowsMultipleSelection: true }),
    );
    expect(await screen.findByText('Gửi (3)')).toBeTruthy();
    expect(taiLen).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByLabelText('Bỏ tệp 2'));
    await fireEvent.press(screen.getByLabelText('Gửi tệp đã chọn'));

    await waitFor(() => expect(api.guiTinNhan).toHaveBeenCalledTimes(2));
    expect(api.guiTinNhan.mock.calls.map(([vao]) => vao.tep_tin_id)).toEqual([
      'id-file:///a.jpg',
      'id-file:///c.jpg',
    ]);
  });

  it('ảnh hiện đúng tỉ lệ sau khi tải xong', async () => {
    await moChat([tin()]);
    const anh = await screen.findByLabelText('Ảnh trong tin nhắn');

    await fireEvent(anh, 'load', { nativeEvent: { source: { width: 1600, height: 900 } } });

    expect(screen.getByTestId('khung-tep')).toHaveStyle({ aspectRatio: 1600 / 900 });
  });

  it('bấm ảnh mở trình xem có nút đóng và phóng to, thu nhỏ', async () => {
    await moChat([tin()]);
    await fireEvent.press(await screen.findByLabelText('Ảnh trong tin nhắn'));

    const phong = () => screen.getByTestId('anh-phong-to');
    expect(phong()).toHaveStyle({ transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] });
    await fireEvent.press(screen.getByLabelText('Phóng to ảnh'));
    expect(phong()).toHaveStyle({ transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 2 }] });
    await fireEvent.press(screen.getByLabelText('Thu nhỏ ảnh'));
    expect(phong()).toHaveStyle({ transform: [{ translateX: 0 }, { translateY: 0 }, { scale: 1 }] });

    await fireEvent.press(screen.getByLabelText('Đóng ảnh'));
    expect(screen.queryByTestId('anh-phong-to')).toBeNull();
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
    await chonRoiGui('Ảnh hoặc video từ thư viện');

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

describe('video trong khung chat', () => {
  const chonVideo = (fileSize: number) =>
    boChon.launchImageLibraryAsync.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///clip.mp4', type: 'video', mimeType: 'video/mp4', fileSize }],
    } as never);

  it('chọn video thì tải lên đúng mục đích và hiện trong chat', async () => {
    chonVideo(500);
    taiLen.mockResolvedValue({ file_id: 'v9' } as never);
    api.guiTinNhan.mockResolvedValue(
      tin({ id: 't9', tep_tin_id: 'v9', loai_tep: 'video', la_cua_toi: true }),
    );
    await moChat();

    await chonRoiGui('Ảnh hoặc video từ thư viện');

    await waitFor(() =>
      expect(api.guiTinNhan).toHaveBeenCalledWith(expect.objectContaining({ tep_tin_id: 'v9' })),
    );
    expect(taiLen).toHaveBeenCalledWith('file:///clip.mp4', 'tin_nhan_video', {
      contentType: 'video/mp4',
      sizeBytes: 500,
      onProgress: expect.any(Function),
    });
    expect(await screen.findByLabelText('Video trong tin nhắn')).toBeTruthy();
  });

  it('video dọc chưa có ảnh bìa trên server: khung theo kích thước đo từ video, không cắt vuông', async () => {
    await moChat([tin({ loai_tep: 'video', tep_tin_id: 'v9' })]);
    const video = await screen.findByLabelText('Video trong tin nhắn');

    await fireEvent(video, 'layout');

    expect(screen.getByTestId('khung-tep').props.style.aspectRatio).toBeCloseTo(720 / 1280);
  });

  it('video quá lớn thì báo ngay, không tải lên', async () => {
    const bao = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    chonVideo(5000);
    await moChat();

    await chonTu('Ảnh hoặc video từ thư viện');

    await waitFor(() => expect(bao).toHaveBeenCalledWith('Không gửi được', 'Video quá lớn'));
    expect(taiLen).not.toHaveBeenCalled();
  });

  it('video quá 30 giây thì báo ngay lúc chọn, tệp còn lại vẫn gửi được', async () => {
    const bao = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    boChon.launchImageLibraryAsync.mockResolvedValue({
      canceled: false,
      assets: [
        { uri: 'file:///dai.mp4', type: 'video', fileSize: 500, duration: 45_000 },
        { uri: 'file:///anh.jpg', type: 'image' },
      ],
    } as never);
    await moChat();

    await chonTu('Ảnh hoặc video từ thư viện');

    await waitFor(() => expect(bao).toHaveBeenCalledWith('Không gửi được', 'Video quá dài'));
    expect(await screen.findByText('Gửi (1)')).toBeTruthy();
    expect(taiLen).not.toHaveBeenCalled();
  });

  it('đang tải video lên thì hiện phần trăm', async () => {
    chonVideo(500);
    let huy: (loi: Error) => void = () => {};
    taiLen.mockImplementation((_uri, _mucDich, options) => {
      options?.onProgress?.(42);
      return new Promise((_, tuChoi) => {
        huy = tuChoi;
      });
    });
    await moChat();

    await chonRoiGui('Ảnh hoặc video từ thư viện');

    expect(await screen.findByText('Đang gửi... 42%')).toBeTruthy();
    // Kết thúc lượt tải để hàng đợi của hội thoại không bị treo sang test sau.
    await act(async () => huy(new Error('dừng')));
  });
});

describe('cảm xúc trên tin nhắn', () => {
  const chu = (khac: Partial<TinNhan> = {}) =>
    tin({ loai_tin_nhan: 'van_ban', noi_dung: 'Chào', tep_tin_id: null, loai_tep: null, ...khac });

  it('giữ tin rồi chọn biểu tượng thì thả, hiện dưới tin', async () => {
    api.thaCamXuc.mockResolvedValue(
      chu({ thu_tu_thay_doi: 2, cam_xuc: [{ cam_xuc: '❤️', so_luong: 1, cua_toi: true }] }),
    );
    await moChat([chu()]);

    await fireEvent(await screen.findByText('Chào'), 'longPress');
    await fireEvent.press(await screen.findByLabelText('Thả ❤️'));

    await waitFor(() => expect(api.thaCamXuc).toHaveBeenCalledWith('t1', '❤️'));
    expect(await screen.findByText('❤️ 1')).toBeTruthy();
  });

  it('bấm lại cảm xúc mình đã thả thì bỏ', async () => {
    api.thaCamXuc.mockResolvedValue(chu({ thu_tu_thay_doi: 2, cam_xuc: [] }));
    await moChat([chu({ cam_xuc: [{ cam_xuc: '👍', so_luong: 1, cua_toi: true }] })]);

    await fireEvent.press(await screen.findByText('👍 1'));

    await waitFor(() => expect(api.thaCamXuc).toHaveBeenCalledWith('t1', null));
    await waitFor(() => expect(screen.queryByText('👍 1')).toBeNull());
  });

  it('thu hồi tin của mình vẫn nằm trong bảng giữ tin', async () => {
    const hoi = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await moChat([chu({ la_cua_toi: true })]);

    await fireEvent(await screen.findByText('Chào'), 'longPress');
    await fireEvent.press(await screen.findByLabelText('Thu hồi tin nhắn'));

    expect(hoi).toHaveBeenCalledWith('Thu hồi tin nhắn', expect.any(String), expect.any(Array));
  });
});

describe('lỗi gửi tệp và tin thoại', () => {
  it('tải lên bị từ chối thì ghi rõ lý do dưới tin', async () => {
    boChon.launchImageLibraryAsync.mockResolvedValue({
      canceled: false,
      assets: [{ uri: 'file:///anh.jpg', type: 'image' }],
    } as never);
    taiLen.mockRejectedValue(
      Object.assign(new Error('Bạn đã đạt số lượng tệp tối đa được tải lên trong ngày.'), {
        name: 'UploadError',
      }),
    );
    await moChat();

    await chonRoiGui('Ảnh hoặc video từ thư viện');

    expect(await screen.findByText(/tối đa được tải lên trong ngày/)).toBeTruthy();
  });
});

describe('tin ghi âm', () => {
  it('ghi rồi gửi thì tải lên và gửi tin kèm ghi âm', async () => {
    taiLen.mockResolvedValue({ file_id: 'g9' } as never);
    api.guiTinNhan.mockResolvedValue(
      tin({ id: 't9', tep_tin_id: 'g9', loai_tep: 'ghi_am', la_cua_toi: true }),
    );
    await moChat();

    await chonTu('Ghi âm');
    expect(await screen.findByText('1:05')).toBeTruthy();
    await waitFor(() => expect(mayGhi.record).toHaveBeenCalled());
    await fireEvent.press(screen.getByLabelText('Gửi ghi âm'));

    await waitFor(() =>
      expect(api.guiTinNhan).toHaveBeenCalledWith(expect.objectContaining({ tep_tin_id: 'g9' })),
    );
    expect(taiLen).toHaveBeenCalledWith('file:///ghi.m4a', 'tin_nhan_ghi_am', {
      contentType: 'audio/mp4',
      onProgress: expect.any(Function),
    });
    expect(screen.queryByLabelText('Gửi ghi âm')).toBeNull();
  });

  it('hủy thì không tải gì lên, ô nhập hiện lại', async () => {
    await moChat();
    await chonTu('Ghi âm');

    await fireEvent.press(await screen.findByLabelText('Hủy ghi âm'));

    expect(await screen.findByPlaceholderText('Nhắn tin')).toBeTruthy();
    expect(mayGhi.stop).toHaveBeenCalled();
    expect(taiLen).not.toHaveBeenCalled();
  });

  it('không cho quyền micro thì báo và quay về ô nhập', async () => {
    const bao = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    amThanh.requestRecordingPermissionsAsync.mockResolvedValue({ granted: false } as never);
    await moChat();

    await chonTu('Ghi âm');

    await waitFor(() =>
      expect(bao).toHaveBeenCalledWith(
        'Không ghi âm được',
        expect.stringContaining('micro'),
        expect.arrayContaining([expect.objectContaining({ text: 'Mở cài đặt' })]),
      ),
    );
    expect(await screen.findByPlaceholderText('Nhắn tin')).toBeTruthy();
    expect(mayGhi.record).not.toHaveBeenCalled();
  });

  it('đang trong cuộc gọi thì không ghi', async () => {
    const bao = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    trangThaiGoi.mockReturnValue({ pha: 'dang_noi' } as never);
    await moChat();

    await chonTu('Ghi âm');

    expect(bao).toHaveBeenCalledWith('Đang trong cuộc gọi', expect.any(String));
    expect(screen.queryByLabelText('Gửi ghi âm')).toBeNull();
  });

  it('tin ghi âm hiện thời lượng, bấm thì phát', async () => {
    await moChat([tin({ loai_tep: 'ghi_am' })]);

    expect(await screen.findByText('0:12')).toBeTruthy();
    await fireEvent.press(screen.getByLabelText('Phát tin thoại'));

    expect(mayPhat.play).toHaveBeenCalled();
  });
});

test('bấm đôi nút gửi tệp và nút gửi tin: mỗi thứ chỉ đi một lần', async () => {
  boChon.launchImageLibraryAsync.mockResolvedValue({
    canceled: false,
    assets: [{ uri: 'file:///anh.jpg', type: 'image' }],
  } as never);
  taiLen.mockResolvedValue({ file_id: 'f9' } as never);
  api.guiTinNhan.mockResolvedValue(tin({ la_cua_toi: true }));
  await moChat();
  await chonTu('Ảnh hoặc video từ thư viện');
  await bamDoi(await screen.findByLabelText('Gửi tệp đã chọn'));
  await waitFor(() => expect(taiLen).toHaveBeenCalled());
  await act(async () => {});
  expect(taiLen).toHaveBeenCalledTimes(1);
  api.guiTinNhan.mockClear();

  for (const cau of ['Chào Nam', 'Chào Nam']) {
    await fireEvent.changeText(screen.getByPlaceholderText(/Nhắn tin|Nhập tin/), cau);
    await bamDoi(screen.getByLabelText('Gửi'));
  }
  await waitFor(() => expect(api.guiTinNhan).toHaveBeenCalledTimes(2));
});
