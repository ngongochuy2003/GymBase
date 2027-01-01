import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { WelcomeHero } from '@/features/auth/components/welcome-hero';
import { WAVE_HEIGHT } from '@/features/auth/components/wave-edge';
import { AppProviders } from '@/providers/app-providers';

jest.mock('react-native-reanimated', () => ({
  ...jest.requireActual('react-native-reanimated/mock'),
  interpolateColor: () => 'transparent',
}));

test('cỡ chữ máy lớn làm tiêu đề thêm dòng thì chữ dời lên, không chui xuống dưới đường sóng', async () => {
  await render(
    <AppProviders>
      <WelcomeHero />
    </AppProviders>,
  );
  const chu = () => screen.getByText(/^Kết nối PT,/);
  const CAO = 400;
  await fireEvent(screen.getByTestId('khung-hero'), 'layout', {
    nativeEvent: { layout: { x: 0, y: 0, width: 360, height: CAO } },
  });
  // Cỡ chữ 1.15: năm dòng, mỗi dòng cao 39.
  await fireEvent(chu(), 'textLayout', {
    nativeEvent: { lines: Array.from({ length: 5 }, () => ({ height: 39 })) },
  });

  const { paddingTop } = StyleSheet.flatten(chu().props.style);
  expect(paddingTop + 5 * 39).toBeLessThanOrEqual(CAO - WAVE_HEIGHT);
});
