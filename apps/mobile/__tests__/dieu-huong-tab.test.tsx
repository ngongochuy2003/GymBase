import { useEffect } from 'react';
import { Pressable, Text } from 'react-native';
import { QueryClient, QueryClientProvider, useQuery } from '@tanstack/react-query';
import { Stack, router, useRouter } from 'expo-router';
import { act, fireEvent, renderRouter, screen, waitFor } from 'expo-router/testing-library';
import TabsLayout from '@/app/(protected)/(tabs)/_layout';
import { MAIN_TABS, moMan, useTabNavigation } from '@/shared/navigation';
import { ThemeProvider } from '@/shared/theme/theme';

const dungMan = jest.fn();
const taiFeed = jest.fn(async () => 'bai');

function ManTab({ ten }: { ten: string }) {
  const onTab = useTabNavigation();
  useEffect(() => {
    dungMan(ten);
  }, [ten]);
  return (
    <>
      {['home', 'route', 'messages', 'profile'].map((id) => (
        <Pressable key={id} accessibilityLabel={`${ten} > ${id}`} onPress={() => onTab(MAIN_TABS[id]!)} />
      ))}
      <Text>{ten}</Text>
    </>
  );
}
function Home() {
  useQuery({ queryKey: ['feed', 'posts', 'for-you'], queryFn: taiFeed, staleTime: 0 });
  return <ManTab ten="home" />;
}
function ManCon() {
  const r = useRouter();
  return <Pressable accessibilityLabel="Về lộ trình" onPress={() => moMan(r, '/route')} />;
}

const client = new QueryClient();
const routes = {
  _layout: () => (
    <ThemeProvider>
      <QueryClientProvider client={client}>
        <Stack />
      </QueryClientProvider>
    </ThemeProvider>
  ),
  '(tabs)/_layout': TabsLayout,
  '(tabs)/home': Home,
  '(tabs)/route': () => <ManTab ten="route" />,
  '(tabs)/tin-nhan': () => <ManTab ten="messages" />,
  '(tabs)/profile': () => <ManTab ten="profile" />,
  'man-con': ManCon,
};
const bam = (nhan: string) =>
  fireEvent.press(screen.getByLabelText(nhan, { includeHiddenElements: true }));

afterEach(() => {
  client.clear();
  jest.clearAllMocks();
});

test('đổi tab nhiều vòng: mỗi màn gốc chỉ dựng một lần, Back về Trang chủ rồi hết', async () => {
  await renderRouter(routes, { initialUrl: '/home' });
  for (let vong = 0; vong < 3; vong += 1) {
    await bam('home > route');
    expect(screen).toHavePathname('/route');
    await bam('route > messages');
    await bam('messages > profile');
    await bam('profile > home');
    expect(screen).toHavePathname('/home');
  }
  expect(dungMan.mock.calls.flat().sort()).toEqual(['home', 'messages', 'profile', 'route']);

  await bam('home > route');
  await bam('route > profile');
  await act(async () => router.back());
  expect(screen).toHavePathname('/home');
  expect(router.canGoBack()).toBe(false);
});

test('từ màn con về một tab: đóng màn con, dùng lại bản đang có', async () => {
  await renderRouter(routes, { initialUrl: '/home' });
  await act(async () => router.push('/man-con' as never));
  expect(screen).toHavePathname('/man-con');

  await bam('Về lộ trình');

  expect(screen).toHavePathname('/route');
  expect(dungMan.mock.calls.flat()).toEqual(['home', 'route']);
  await act(async () => router.back());
  expect(screen).toHavePathname('/home');
  expect(router.canGoBack()).toBe(false);
});

test('mở lại tab thì tải lại dữ liệu đã cũ; danh sách đã tải thêm trang thì giữ nguyên', async () => {
  await renderRouter(routes, { initialUrl: '/home' });
  await waitFor(() => expect(taiFeed).toHaveBeenCalledTimes(1));
  await bam('home > route');
  await bam('route > home');
  await waitFor(() => expect(taiFeed).toHaveBeenCalledTimes(2));

  await act(async () => {
    client.setQueryData(['feed', 'posts', 'for-you'], { pages: [1, 2], pageParams: [null, 1] });
  });
  await bam('home > route');
  await bam('route > home');
  expect(taiFeed).toHaveBeenCalledTimes(2);
});

test('bấm đúp vào cùng một chỗ chỉ mở một màn; chờ một lúc thì mở lại được', () => {
  jest.useFakeTimers();
  const r = { push: jest.fn(), dismissTo: jest.fn() };
  const bai = (id: string) => ({ pathname: '/bai-viet', params: { id } }) as never;
  moMan(r, bai('b1'));
  moMan(r, bai('b1'));
  expect(r.push).toHaveBeenCalledTimes(1);
  moMan(r, bai('b2'));
  expect(r.push).toHaveBeenCalledTimes(2);
  jest.advanceTimersByTime(1000);
  moMan(r, bai('b2'));
  expect(r.push).toHaveBeenCalledTimes(3);
  jest.useRealTimers();
});
