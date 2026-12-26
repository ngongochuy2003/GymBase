import { cspPlugin } from '@gymbase/web-shared/vite-csp-plugin';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  const apiOrigin = env.VITE_API_URL ? [new URL(env.VITE_API_URL).origin] : [];
  return {
    // Ảnh của người dùng (tệp chờ kiểm duyệt) nằm ở kho lưu trữ, khác origin với trang.
    plugins: [react(), cspPlugin({ connectSrc: apiOrigin, imgSrc: ['https:'] })],
    resolve: { alias: { '@': '/src' } },
    // Cổng cố định vì backend chỉ cho phép origin có trong Cors:AllowedOrigins.
    server: { port: 5173, strictPort: true },
    test: { environment: 'jsdom', setupFiles: ['./src/test-setup.ts'] },
  };
});
