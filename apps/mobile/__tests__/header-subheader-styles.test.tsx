import { ThemeProvider } from '@/shared/theme/theme';
import { render, screen } from '@testing-library/react-native';
import { AppHeader, SubHeader } from '@/shared/ui-kit';
import { ScreenRenderer, type ScreenConfig } from '@/shared/screen-config';

describe('Header and SubHeader CSS & Padding Separation', () => {
  it('AppHeader có padding riêng và giữ nguyên paddingTop mặc định (4px)', async () => {
    await render(<AppHeader />);

    const brandText = screen.getByText('GymBase');
    const headerContainer = brandText.parent?.parent;
    expect(headerContainer).toBeTruthy();

    // Trong Jest, NativeWind giữ nguyên `className` nên kiểm theo lớp.
    expect(headerContainer?.props.className).toContain('py-[4px]');
    expect(headerContainer?.props.className).toContain('px-[16px]');
  });

  it('SubHeader có style riêng và có paddingTop (16px) lớn hơn paddingTop của AppHeader', async () => {
    await render(<SubHeader title="Đăng bài" />);

    const titleElement = screen.getByText('Đăng bài');
    const subHeaderContainer = titleElement.parent;
    expect(subHeaderContainer).toBeTruthy();

    expect(subHeaderContainer?.props.className).toContain('pt-[16px]');
    // Đệm trên và dưới bằng nhau để tiêu đề không sát vạch dưới.
    expect(subHeaderContainer?.props.className).toContain('pb-[16px]');
  });

  it('cho phép tùy biến style riêng (ví dụ tăng paddingTop) qua prop style', async () => {
    // 1. AppHeader nhận custom style
    await render(<AppHeader style={{ paddingTop: 10, backgroundColor: '#ffffff' }} />);
    const brand = screen.getByText('GymBase');
    const headerContainer = brand.parent?.parent;
    const headerStyle = Object.assign({}, ...[headerContainer?.props.style].flat().filter(Boolean));
    expect(headerStyle.paddingTop).toBe(10);
    expect(headerStyle.backgroundColor).toBe('#ffffff');

    // 2. SubHeader nhận custom style
    await render(<SubHeader title="Tùy chỉnh" style={{ paddingTop: 28 }} />);
    const title = screen.getByText('Tùy chỉnh');
    const subHeaderContainer = title.parent;
    const subHeaderStyle = Object.assign(
      {},
      ...[subHeaderContainer?.props.style].flat().filter(Boolean),
    );
    expect(subHeaderStyle.paddingTop).toBe(28);
  });

  it('ScreenRenderer hiển thị MainHeader và SubHeader', async () => {
    const config: ScreenConfig = {
      id: 'test-styles',
      header: {},
      subHeader: { title: 'Màn hình thử nghiệm' },
      sections: [],
      bottomTabs: [],
    };
    await render(<ThemeProvider><ScreenRenderer config={config} /></ThemeProvider>);
    expect(screen.getByLabelText('GymBase')).toBeTruthy();
    expect(screen.getByText('Màn hình thử nghiệm')).toBeTruthy();
  });
});
