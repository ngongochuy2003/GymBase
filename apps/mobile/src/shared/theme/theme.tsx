import { createContext, useCallback, useContext, useEffect, type PropsWithChildren } from 'react';
import { useColorScheme } from 'nativewind';
import { cheDoMauStorage } from '@/core/storage/che-do-mau-storage';
import { palette, type Colors } from './palette';

type Theme = { colors: Colors; isDark: boolean; toggle(): void };
const Context = createContext<Theme | null>(null);

/**
 * Chế độ sáng/tối do NativeWind giữ (mặc định theo hệ thống, `toggle` đổi tay và nhớ cho lần mở sau). `className` dùng
 * token sinh từ `palette.json`; `colors` chỉ dành cho prop không nhận class.
 */
export function ThemeProvider({ children }: PropsWithChildren) {
  const { colorScheme, setColorScheme } = useColorScheme();
  const isDark = colorScheme === 'dark';
  // Chạy lại khi màu đổi: đổi cỡ chữ hệ thống làm Android dựng lại màn và đưa màu về theo máy.
  useEffect(() => {
    const daChon = cheDoMauStorage.doc();
    if (daChon && daChon !== colorScheme) setColorScheme(daChon);
  }, [colorScheme, setColorScheme]);
  const toggle = useCallback(() => {
    const moi = isDark ? 'light' : 'dark';
    // Ghi trước khi đổi màu, để lần chạy lại ở trên đọc ra đúng lựa chọn mới.
    void cheDoMauStorage.ghi(moi);
    setColorScheme(moi);
  }, [isDark, setColorScheme]);
  return (
    <Context.Provider
      value={{ colors: isDark ? palette.dark : palette.light, isDark, toggle }}
    >
      {children}
    </Context.Provider>
  );
}

export function useTheme() {
  const theme = useContext(Context);
  if (!theme) throw new Error('useTheme requires ThemeProvider');
  return theme;
}

/**
 * Phiên bản an toàn cho các component có thể được render độc lập trong test (không bọc ThemeProvider).
 * Luôn đồng bộ với chế độ sáng/tối của máy qua NativeWind.
 */
export function useThemeColors(): { colors: Colors; isDark: boolean } {
  const theme = useContext(Context);
  const { colorScheme } = useColorScheme();
  if (theme) return { colors: theme.colors, isDark: theme.isDark };
  const isDark = colorScheme === 'dark';
  return { colors: isDark ? palette.dark : palette.light, isDark };
}
