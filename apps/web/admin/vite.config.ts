import { realpathSync } from 'node:fs';
import { cspPlugin } from '@gymbase/web-shared/vite-csp-plugin';
import react from '@vitejs/plugin-react';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

// Repo mở qua liên kết sang ổ đĩa khác (Windows) thì Vite tìm font trong node_modules nhầm ổ khi chạy dev.
process.chdir(realpathSync.native('.'));

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  const apiOrigin = env.VITE_API_URL ? [new URL(env.VITE_API_URL).origin] : [];
  return {
    // Ảnh và video của người dùng nằm ở kho lưu trữ, khác origin với trang.
    plugins: [
      react(),
      cspPlugin({ connectSrc: apiOrigin, imgSrc: ['https:'], mediaSrc: ['https:'] }),
    ],
    resolve: { alias: { '@': '/src' } },
    // Cổng cố định vì backend chỉ cho phép origin có trong Cors:AllowedOrigins.
    server: { port: 5173, strictPort: true },
    test: { environment: 'jsdom', setupFiles: ['./src/test-setup.ts'] },
  };
});
