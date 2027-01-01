import { act, fireEvent, render, screen } from '@testing-library/react-native';
import { resolveMediaUrl } from '@/core/config/api-origin';
import { RemoteImage } from '@/shared/ui-kit/remote-image';

describe('resolveMediaUrl', () => {
  it('giữ nguyên URL tuyệt đối (http, https, file, data, blob)', () => {
    expect(resolveMediaUrl('https://cdn.gymbase.vn/cat.webp')).toBe('https://cdn.gymbase.vn/cat.webp');
    expect(resolveMediaUrl('http://localhost:5020/cat.webp')).toBe('http://localhost:5020/cat.webp');
    expect(resolveMediaUrl('file:///local/photo.jpg')).toBe('file:///local/photo.jpg');
    expect(resolveMediaUrl('data:image/webp;base64,abc')).toBe('data:image/webp;base64,abc');
  });

  it('ghép host base khi là relative path', () => {
    const res = resolveMediaUrl('/api/v1/mob/files/123/content');
    expect(res).toBeDefined();
    expect(res).toContain('/api/v1/mob/files/123/content');
  });

  it('trả về undefined khi uri rỗng hoặc null', () => {
    expect(resolveMediaUrl(undefined)).toBeUndefined();
    expect(resolveMediaUrl('')).toBeUndefined();
    expect(resolveMediaUrl('   ')).toBeUndefined();
  });
});

describe('RemoteImage Component', () => {
  it('hiển thị hình tròn hoàn hảo khi circle = true (cả khi có ảnh và khi fallback)', async () => {
    // 1. Trường hợp có URI: Image có borderRadius bo tròn
    await render(
      <RemoteImage
        uri="https://cdn.gymbase.vn/avatar.webp"
        accessibilityLabel="Avatar tròn"
        circle
        style={{ width: 36, height: 36 }}
      />,
    );

    const image = screen.getByLabelText('Avatar tròn');
    expect(image).toBeTruthy();
    expect(image.props.className).toContain('rounded-full');

    // 2. Trường hợp fallback (không có URI): View fallback có borderRadius bo tròn
    await render(
      <RemoteImage
        uri=""
        accessibilityLabel="Fallback tròn"
        circle
        style={{ width: 36, height: 36 }}
      />,
    );

    const fallback = screen.getByLabelText('Fallback tròn');
    expect(fallback).toBeTruthy();
    expect(fallback.props.className).toContain('rounded-full');
  });

  it('thử tải lại ảnh khi uri thay đổi sau một lần lỗi', async () => {
    const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const { rerender } = await render(
        <RemoteImage
          uri="http://localhost:9000/gymbase-files/old.jpg"
          accessibilityLabel="Ảnh bài viết"
          style={{ width: 200, height: 200 }}
        />,
      );

      await fireEvent(screen.getByLabelText('Ảnh bài viết'), 'error', {
        nativeEvent: { error: 'Connection refused' },
      });
      expect(screen.getByTestId('image-fallback')).toBeTruthy();

      await rerender(
        <RemoteImage
          uri="http://192.168.1.10:9000/gymbase-files/new.jpg"
          accessibilityLabel="Ảnh bài viết"
          style={{ width: 200, height: 200 }}
        />,
      );

      expect(screen.queryByTestId('image-fallback')).toBeNull();
      expect(screen.getByLabelText('Ảnh bài viết')).toBeTruthy();
    } finally {
      warnSpy.mockRestore();
    }
  });
});

it('ảnh lỗi tự tải lại sau một lúc, lỗi tiếp thì chờ lâu hơn', async () => {
  jest.useFakeTimers();
  const warnSpy = jest.spyOn(console, 'warn').mockImplementation(() => {});
  try {
    await render(<RemoteImage uri="https://cdn.gymbase.vn/a.jpg" accessibilityLabel="Ảnh" />);
    const hong = () =>
      fireEvent(screen.getByLabelText('Ảnh'), 'error', { nativeEvent: { error: 'Mất mạng' } });
    const cho = (ms: number) => act(async () => jest.advanceTimersByTime(ms));

    await hong();
    expect(screen.getByTestId('image-fallback')).toBeTruthy();
    await cho(5_000);
    expect(screen.queryByTestId('image-fallback')).toBeNull();

    await hong();
    await cho(5_000);
    expect(screen.getByTestId('image-fallback')).toBeTruthy();
    await cho(5_000);
    expect(screen.queryByTestId('image-fallback')).toBeNull();
  } finally {
    warnSpy.mockRestore();
    jest.useRealTimers();
  }
});
