import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().pipe(z.email('Email không đúng định dạng.')),
  mat_khau: z.string().min(1, 'Nhập mật khẩu.'),
});

export type LoginValues = z.infer<typeof loginSchema>;
