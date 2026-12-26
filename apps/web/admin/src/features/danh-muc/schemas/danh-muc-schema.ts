import { z } from 'zod';
import type { DanhMuc, DanhMucCreateInput, DanhMucUpdateInput } from '../types';

const luuSchema = z.object({
  ten: z
    .string()
    .trim()
    .min(1, 'Nhập tên.')
    .refine((ten) => !ten.includes('/'), 'Tên không được chứa dấu gạch chéo.'),
  mo_ta: z.string().trim(),
});

export const themDanhMucSchema = luuSchema.extend({
  ma: z
    .string()
    .trim()
    .min(1, 'Nhập mã.')
    .regex(/^[a-z0-9_]+$/, 'Chỉ gồm chữ thường không dấu, số và gạch dưới.'),
});
/** Mã không đổi được sau khi tạo; giữ trường để hai form cùng một kiểu. */
export const suaDanhMucSchema = luuSchema.extend({ ma: z.string() });

export type DanhMucFormValues = z.infer<typeof themDanhMucSchema>;
export const DANH_MUC_FORM_FIELDS = ['ma', 'ten', 'mo_ta'] as const;

export const toFormValues = (danhMuc?: DanhMuc): DanhMucFormValues => ({
  ma: danhMuc?.ma ?? '',
  ten: danhMuc?.ten ?? '',
  mo_ta: danhMuc?.mo_ta ?? '',
});

export const toCreateInput = (
  loai: string,
  capTrenId: string | null,
  values: DanhMucFormValues,
): DanhMucCreateInput => ({
  ma_dinh_danh: loai,
  ma: values.ma,
  ten: values.ten,
  mo_ta: values.mo_ta || null,
  danh_muc_cap_tren_id: capTrenId,
});

export const toUpdateInput = (
  danhMuc: DanhMuc,
  thayDoi: Partial<Pick<DanhMuc, 'ten' | 'mo_ta' | 'dang_dung'>>,
): DanhMucUpdateInput => ({
  ten: danhMuc.ten,
  mo_ta: danhMuc.mo_ta,
  dang_dung: danhMuc.dang_dung,
  ...thayDoi,
});
