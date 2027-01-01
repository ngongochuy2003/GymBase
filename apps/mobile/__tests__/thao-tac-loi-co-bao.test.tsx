import type { ReactNode } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import {
  mapBaiVietDtoToFeedPost,
  PostList,
  postActionTemplates,
  useToggleLikeMutation,
} from '@/features/feed';
import type { FeedRepository } from '@/features/feed/api/feed-api';
import { tinNhanApi } from '@/features/tin-nhan/api/tin-nhan-api';
import { useDatChuong, useTinNhanActions } from '@/features/tin-nhan/hooks/use-tin-nhan';
import { useDanhDauTatCaDaDoc } from '@/shared/notifications/hooks';
import { thongBaoApi } from '@/shared/notifications/thong-bao-api';
import { baoToast } from '@/shared/ui-kit/toast-chung';

jest.mock('expo-router', () => ({
  useRouter: () => ({ push: jest.fn() }),
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
}));
jest.mock('@/shared/ui-kit/toast-chung', () => ({ baoToast: jest.fn(), ToastChung: () => null }));

let client: QueryClient;
const boc = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={client}>{children}</QueryClientProvider>
);
/** Chạy thao tác rồi chờ react-query báo xong kết quả. */
const lam = (thaoTac: () => void) =>
  act(async () => {
    thaoTac();
    await new Promise((xong) => setTimeout(xong, 20));
  });
const loi = () => Promise.reject(new Error('Network Error'));

beforeEach(() => {
  jest.clearAllMocks();
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false, gcTime: 0 } },
  });
});
afterEach(() => {
  client.clear();
  jest.restoreAllMocks();
});

test.each([
  [
    'chấp nhận tin chờ',
    'chapNhanHoiThoai',
    () => useTinNhanActions().chapNhan.mutate as (v: never) => void,
    'h1',
  ],
  [
    'từ chối tin chờ',
    'tuChoiHoiThoai',
    () => useTinNhanActions().tuChoi.mutate as (v: never) => void,
    'h1',
  ],
  [
    'tắt chuông',
    'datTatThongBao',
    () => useDatChuong().mutate as (v: never) => void,
    { id: 'h1', tat: true },
  ],
] as const)('%s lỗi thì báo, không im lặng (BUG-122)', async (_ten, ham, dung, bien) => {
  jest.spyOn(tinNhanApi, ham).mockImplementation(loi);
  const { result } = await renderHook(dung, { wrapper: boc });
  await lam(() => result.current(bien as never));
  expect(baoToast).toHaveBeenCalledTimes(1);
});

test('đọc tất cả thông báo lỗi thì báo', async () => {
  jest.spyOn(thongBaoApi, 'danhDauTatCaDaDoc').mockImplementation(loi);
  const { result } = await renderHook(() => useDanhDauTatCaDaDoc(), { wrapper: boc });
  await lam(() => result.current.mutate(undefined));
  expect(baoToast).toHaveBeenCalledTimes(1);
});

test('thích bài lỗi thì báo và nút trở về chưa thích', async () => {
  const kho = { toggleLike: loi } as unknown as FeedRepository;
  const { result } = await renderHook(() => useToggleLikeMutation(kho), { wrapper: boc });
  const bai = mapBaiVietDtoToFeedPost({
    id: 'b1',
    tac_gia_id: 't1',
    tac_gia: { id: 't1', ten_hien_thi: 'Minh Lê', anh_dai_dien_url: null },
    noi_dung: 'Xin chào',
    loai_bai_viet: 'van_ban',
    che_do_hien_thi: 'cong_khai',
    trang_thai: 'da_dang',
    chu_de: null,
    hinh_anh_urls: [],
    so_luot_thich: 0,
    so_binh_luan: 0,
    da_thich: false,
    ngay_dang: '2026-12-30T10:00:00Z',
    ngay_tao: '2026-12-30T10:00:00Z',
    ngay_chinh_sua: null,
  });
  await render(
    <PostList
      posts={[bai]}
      actionTemplates={postActionTemplates}
      onActionPress={(id) => result.current.mutateAsync(id)}
    />,
    { wrapper: boc },
  );
  const nut = () => screen.getByTestId('post-action-like');
  await lam(() => fireEvent.press(nut()));
  expect(baoToast).toHaveBeenCalledTimes(1);
  expect(nut().props.accessibilityState).toEqual(expect.objectContaining({ selected: false }));
});
