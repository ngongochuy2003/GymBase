import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { colorScheme } from 'nativewind';
import { CongTac } from '@/shared/components/cong-tac';
import { palette } from '@/shared/theme/palette';
import { ThemeProvider } from '@/shared/theme/theme';

describe('CongTac', () => {
  afterEach(async () => {
    await act(async () => colorScheme.set('light'));
  });

  it('chế độ tối: núm không trùng màu nền thẻ (BUG-090)', async () => {
    await act(async () => colorScheme.set('dark'));
    await render(
      <ThemeProvider>
        <CongTac nhan="Chế độ tối" bat onDoi={jest.fn()} />
      </ThemeProvider>,
    );
    const nut = screen.getByLabelText('Chế độ tối');
    expect(nut.props.thumbTintColor ?? nut.props.thumbColor).toBe(palette.dark.text);
  });

  it('gạt thì báo giá trị mới', async () => {
    const onDoi = jest.fn();
    await render(
      <ThemeProvider>
        <CongTac nhan="Nhận thông báo" bat={false} onDoi={onDoi} />
      </ThemeProvider>,
    );
    fireEvent(screen.getByLabelText('Nhận thông báo'), 'valueChange', true);
    expect(onDoi).toHaveBeenCalledWith(true);
  });
});
