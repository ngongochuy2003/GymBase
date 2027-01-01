import { act, render, screen, waitFor } from '@testing-library/react-native';
import * as SecureStore from 'expo-secure-store';
import { colorScheme } from 'nativewind';
import { Text } from 'react-native';
import { ThemeProvider, useTheme } from '@/shared/theme/theme';

jest.mock('expo-secure-store', () => ({ getItem: jest.fn(), setItemAsync: jest.fn() }));

function Man() {
  const { isDark, toggle } = useTheme();
  return <Text onPress={toggle}>{isDark ? 'tối' : 'sáng'}</Text>;
}
const ve = () =>
  render(
    <ThemeProvider>
      <Man />
    </ThemeProvider>,
  );

test('mở app thì lấy lại chế độ đã chọn; máy tự đổi màu cũng không làm mất; đổi tay thì nhớ', async () => {
  await act(async () => colorScheme.set('light'));
  jest.mocked(SecureStore.getItem).mockReturnValue('dark');

  await ve();
  await waitFor(() => expect(screen.getByText('tối')).toBeTruthy());

  await act(async () => colorScheme.set('light'));
  await waitFor(() => expect(screen.getByText('tối')).toBeTruthy());

  await act(async () => screen.getByText('tối').props.onPress());
  expect(await screen.findByText('sáng')).toBeTruthy();
  expect(SecureStore.setItemAsync).toHaveBeenCalledWith(expect.any(String), 'light');
});
