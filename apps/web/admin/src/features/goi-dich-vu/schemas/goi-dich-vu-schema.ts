import { z } from 'zod';
import type { GoiDichVu, GoiDichVuInput } from '../types';

/** Khớp `GoiDichVuDtos` của backend. */
const HAN_MUC_TOI_DA = 10_000;
const TEN_TOI_DA = 100;
const MA_TOI_DA = 20;

const hanMuc = z
  .string()
  .trim()
  .refine(
    (text) => text === '' || (/^\d+$/.test(text) && Number(text) <= HAN_MUC_TOI_DA),
    `Nhập số từ 0 đến ${HAN_MUC_TOI_DA.toLocaleString('vi-VN')}, hoặc để trống.`,
  );

const luuSchema = z.object({
  ten: z.string().trim().min(1, 'Nhập tên gói.').max(TEN_TOI_DA, `Tối đa ${TEN_TOI_DA} ký tự.`),
  so_lo_trinh_pt_toi_da: hanMuc,
  so_lo_trinh_tu_tao_toi_da: hanMuc,
  so_tuan_tu_tao_toi_da: hanMuc,
});

export const themGoiSchema = luuSchema.extend({
  ma: z
    .string()
    .trim()
    .min(1, 'Nhập mã gói.')
    .max(MA_TOI_DA, `Tối đa ${MA_TOI_DA} ký tự.`)
    .regex(/^[a-z0-9_]+$/, 'Chỉ gồm chữ thường không dấu, số và gạch dưới.'),
});
/** Mã gói không đổi được sau khi tạo; giữ trường để hai form cùng một kiểu. */
export const suaGoiSchema = luuSchema.extend({ ma: z.string() });

export type GoiFormValues = z.infer<typeof themGoiSchema>;

const toText = (value: number | null | undefined) => (value === null ? '' : String(value ?? ''));
const toHanMuc = (text: string) => (text === '' ? null : Number(text));

export const toFormValues = (goi?: GoiDichVu): GoiFormValues => ({
  ma: goi?.ma ?? '',
  ten: goi?.ten ?? '',
  so_lo_trinh_pt_toi_da: toText(goi?.so_lo_trinh_pt_toi_da),
  so_lo_trinh_tu_tao_toi_da: toText(goi?.so_lo_trinh_tu_tao_toi_da),
  so_tuan_tu_tao_toi_da: toText(goi?.so_tuan_tu_tao_toi_da),
});

export const toInput = (values: GoiFormValues): GoiDichVuInput => ({
  ten: values.ten,
  so_lo_trinh_pt_toi_da: toHanMuc(values.so_lo_trinh_pt_toi_da),
  so_lo_trinh_tu_tao_toi_da: toHanMuc(values.so_lo_trinh_tu_tao_toi_da),
  so_tuan_tu_tao_toi_da: toHanMuc(values.so_tuan_tu_tao_toi_da),
});
