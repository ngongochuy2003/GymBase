import { z } from 'zod';

// TODO(LEGAL): trang pháp lý tạm trên GitHub Pages; đổi sang địa chỉ chính thức bằng EXPO_PUBLIC_TERMS_URL,
//   EXPO_PUBLIC_PRIVACY_URL, EXPO_PUBLIC_COMMUNITY_URL và EXPO_PUBLIC_DELETE_ACCOUNT_URL.
const TRANG_PHAP_LY = 'https://ngongochuy2003.github.io/gymbase-legal/';

const schema = z.object({
  apiUrl: z.url({ error: 'EXPO_PUBLIC_API_URL là bắt buộc và phải là một URL hợp lệ.' }),
  // Web client ID của Google Cloud (cũng là `aud` mà backend kiểm tra); thiếu thì nút Google báo chưa cấu hình.
  googleWebClientId: z.string().min(1).optional(),
  termsUrl: z.url().default(`${TRANG_PHAP_LY}#terms-of-service`),
  privacyUrl: z.url().default(`${TRANG_PHAP_LY}#privacy-policy`),
  communityUrl: z.url().default(`${TRANG_PHAP_LY}#community-guidelines`),
  deleteAccountUrl: z.url().default(`${TRANG_PHAP_LY}#delete-account`),
  // Trùng email công bố ở apps/web/legal/site.config.mjs.
  supportEmail: z.email().default('studiogymbase@gmail.com'),
});

export function parseEnv(input: {
  apiUrl?: string;
  googleWebClientId?: string;
  termsUrl?: string;
  privacyUrl?: string;
  communityUrl?: string;
  deleteAccountUrl?: string;
  supportEmail?: string;
}) {
  return schema.parse(input);
}

// Biến để trống coi như chưa đặt.
const read = (value: string | undefined) => value || undefined;

export const env = parseEnv({
  apiUrl: read(process.env.EXPO_PUBLIC_API_URL),
  googleWebClientId: read(process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID),
  termsUrl: read(process.env.EXPO_PUBLIC_TERMS_URL),
  privacyUrl: read(process.env.EXPO_PUBLIC_PRIVACY_URL),
  communityUrl: read(process.env.EXPO_PUBLIC_COMMUNITY_URL),
  deleteAccountUrl: read(process.env.EXPO_PUBLIC_DELETE_ACCOUNT_URL),
  supportEmail: read(process.env.EXPO_PUBLIC_SUPPORT_EMAIL),
});
