import { z } from 'zod';

export const loginSchema = z.object({
  email: z.string().trim().pipe(z.email('Email không đúng định dạng.')),
  mat_khau: z.string().min(1, 'Nhập mật khẩu.'),
});

export type LoginValues = z.infer<typeof loginSchema>;

export const maHaiLopSchema = z.object({
  ma_hai_lop: z
    .string()
    .trim()
    .regex(/^\d{6}$/, 'Nhập đủ 6 chữ số.'),
});

export type MaHaiLopValues = z.infer<typeof maHaiLopSchema>;
