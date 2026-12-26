import { z } from 'zod';

const schema = z.object({
  apiUrl: z.url({ error: 'VITE_API_URL là bắt buộc và phải là một URL hợp lệ.' }),
});

/** Kênh API của backend: web gọi `/api/v1/web` (docs/api/cau-truc-thu-muc.md). */
const WEB_API_PATH = '/api/v1/web';

export type WebEnv = { apiUrl: string; apiBaseUrl: string };

/**
 * Kiểm tra biến môi trường lúc khởi động; thiếu hoặc sai thì dừng ngay với thông báo rõ.
 * Biến `VITE_*` nằm trong bundle công khai: không bao giờ đặt secret ở đây.
 */
export function parseWebEnv(input: { apiUrl?: string }): WebEnv {
  const { apiUrl } = schema.parse({ apiUrl: input.apiUrl || undefined });
  const origin = apiUrl.replace(/\/+$/, '');
  return { apiUrl: origin, apiBaseUrl: `${origin}${WEB_API_PATH}` };
}
