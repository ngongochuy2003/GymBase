import { ThemeProvider } from '@/shared/theme/theme';
import { fireEvent, render, screen } from '@testing-library/react-native';
import { Text } from 'react-native';
import { AppProviders } from '@/providers/app-providers';
import { ComposerScreen } from '@/features/composer';
import { Icon } from '@/shared/icons';
import { ScreenRenderer, registerSection, type ScreenConfig } from '@/shared/screen-config';
import { pickTabs } from '@/shared/navigation';

jest.mock('expo-router', () => ({
  useFocusEffect: (chay: () => void) => jest.requireActual('react').useEffect(chay, [chay]),
  useRouter: () => ({ navigate: jest.fn(), back: jest.fn(), canGoBack: () => false }),
}));

describe('ScreenRenderer', () => {
  const base: ScreenConfig = {
    id: 't',
    sections: [],
    bottomTabs: pickTabs(['home', 'route', 'compose', 'messages', 'profile']),
    activeTabId: 'home',
  };

  test('renders registered sections, skips hidden ones and warns on unknown types', async () => {
    registerSection('hello', ({ name }: { name: string }) => <Text>{`Xin chào ${name}`}</Text>);
    await render(
      <ThemeProvider><ScreenRenderer
        config={{
          ...base,
          sections: [
            { id: 'a', type: 'hello', props: { name: 'An' } },
            { id: 'b', type: 'hello', props: { name: 'Ẩn' }, visible: false },
            { id: 'c', type: 'khong-ton-tai' },
          ],
        }}
      /></ThemeProvider>,
    );
    expect(screen.getByText('Xin chào An')).toBeTruthy();
    expect(screen.queryByText('Xin chào Ẩn')).toBeNull();
    expect(screen.getByText(/Section chưa đăng ký: "khong-ton-tai"/)).toBeTruthy();
  });

  test('adding a tab only needs a config object', async () => {
    await render(
      <ThemeProvider><ScreenRenderer
        config={{
          ...base,
          bottomTabs: [...base.bottomTabs, { id: 'extra', label: 'Thêm mới', icon: 'flame' }],
        }}
      /></ThemeProvider>,
    );
    expect(screen.getByRole('tab', { name: 'Trang chủ' })).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'Trang chủ' }).props.accessibilityState.selected).toBe(
      true,
    );
  });

  test('unknown icon renders a placeholder instead of crashing', async () => {
    await render(<Icon name="khong-co" />);
    expect(screen.getByTestId('icon-placeholder-khong-co')).toBeTruthy();
  });
});

describe('ComposerScreen', () => {
  test('starts without sample media and lets the user edit a real post', async () => {
    await render(
      <AppProviders>
        <ComposerScreen />
      </AppProviders>,
    );
    expect(screen.getByText('Bài viết mới')).toBeTruthy();
    expect(screen.queryByLabelText('Xóa ảnh')).toBeNull();

    // Chủ đề không chọn sẵn (chọn sẵn thì server tự nối hashtag vào bài chữ); chọn trong bottom sheet "Khác"
    await fireEvent.press(screen.getByRole('button', { name: 'Khác' }));
    expect(screen.getByRole('button', { name: 'Tập luyện' }).props.accessibilityState.selected).toBe(
      false,
    );
    await fireEvent.press(screen.getByRole('button', { name: 'Meal prep' }));

    // Đổi quyền xem qua pill cạnh tên tác giả
    await fireEvent.press(screen.getByRole('button', { name: 'Quyền xem: Công khai' }));
    await fireEvent.press(screen.getByRole('radio', { name: 'Chỉ người theo dõi' }));
    expect(screen.getByLabelText('Quyền xem: Chỉ người theo dõi')).toBeTruthy();

    // Nhập nội dung và chèn hashtag
    await fireEvent.changeText(screen.getByLabelText('Nội dung bài viết'), 'Hôm nay tập chân');
    await fireEvent.press(screen.getByRole('button', { name: 'Hashtag' }));
    expect(screen.getByLabelText('Nội dung bài viết').props.value).toBe('Hôm nay tập chân #');
  });
});
