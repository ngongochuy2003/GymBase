import { z } from 'zod';

/** Khớp giới hạn của backend; điện thoại cũng cắt bớt thông báo dài. */
export const TIEU_DE_TOI_DA = 100;
export const NOI_DUNG_TOI_DA = 500;

export const thongBaoSchema = z.object({
  tieu_de: z
    .string()
    .trim()
    .min(1, 'Nhập tiêu đề.')
    .max(TIEU_DE_TOI_DA, `Tối đa ${TIEU_DE_TOI_DA} ký tự.`),
  noi_dung: z
    .string()
    .trim()
    .min(1, 'Nhập nội dung.')
    .max(NOI_DUNG_TOI_DA, `Tối đa ${NOI_DUNG_TOI_DA} ký tự.`),
  nhom_nhan: z.string().min(1, 'Chọn người nhận.'),
});

export type ThongBaoValues = z.infer<typeof thongBaoSchema>;
export const THONG_BAO_FIELDS = ['tieu_de', 'noi_dung', 'nhom_nhan'] as const;
