import mau from './palette.json';

/**
 * Bảng màu cho chỗ không dùng được `className` (tab bar, ActivityIndicator, placeholder, icon...).
 * Không ghi mã màu ở đây: mọi giá trị nằm trong `palette.json`, cùng nguồn với class Tailwind.
 */
const layMau = (m: typeof mau.light) => ({
  background: m.background,
  surface: m.card,
  text: m.foreground,
  muted: m['muted-foreground'],
  border: m.border,
  inputBorder: m.input,
  primary: m.primary,
  onPrimary: m['primary-foreground'],
  error: m.destructive,
  warning: m.warning,
  warningStrong: m['warning-strong'],
  like: m.like,
});

export const palette = { light: layMau(mau.light), dark: layMau(mau.dark) };
export type Colors = typeof palette.light;
