import { z } from 'zod';

const matKhau = z.string().min(1, 'Nhập mật khẩu.');
const ma = z
  .string()
  .trim()
  .regex(/^\d{6}$/, 'Nhập đủ 6 chữ số.');

export const matKhauSchema = z.object({ mat_khau: matKhau });
export const maSchema = z.object({ ma });
export const tatHaiLopSchema = z.object({ mat_khau: matKhau, ma });

export type MatKhauValues = z.infer<typeof matKhauSchema>;
export type MaValues = z.infer<typeof maSchema>;
export type TatHaiLopValues = z.infer<typeof tatHaiLopSchema>;
