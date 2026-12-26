import { z } from 'zod';
import { VAI_TRO } from '../config/vai-tro';
import type { TaiKhoan, TaiKhoanCreateInput, TaiKhoanUpdateInput } from '../types';

/** Khớp `PasswordRules` của backend; backend vẫn là nơi quyết định cuối cùng. */
const MAT_KHAU_MIN = 8;
const MAT_KHAU_MAX = 128;

export const matKhauMoiSchema = z
  .string()
  .min(MAT_KHAU_MIN, `Mật khẩu phải có ít nhất ${MAT_KHAU_MIN} ký tự.`)
  .max(MAT_KHAU_MAX, `Mật khẩu tối đa ${MAT_KHAU_MAX} ký tự.`);

const thongTinSchema = z.object({
  ho_ten: z.string().trim().min(1, 'Nhập họ tên.').max(100, 'Họ tên tối đa 100 ký tự.'),
  email: z.string().trim().pipe(z.email('Email không đúng định dạng.')),
  // Định dạng số điện thoại do backend kiểm tra (PhoneRules); lỗi trả về được gắn vào ô này.
  so_dien_thoai: z.string().trim(),
  vai_tro: z.enum(VAI_TRO, 'Chọn vai trò.'),
  // Không có ô nhập: khóa và mở khóa là thao tác riêng, bắt buộc ghi lý do. API sửa vẫn cần gửi lại giá trị này.
  dang_hoat_dong: z.boolean(),
});

export const taoTaiKhoanSchema = thongTinSchema.extend({ mat_khau: matKhauMoiSchema });
/** Khi sửa không đổi mật khẩu (dùng "Đặt lại mật khẩu"); giữ trường để hai form cùng một kiểu. */
export const suaTaiKhoanSchema = thongTinSchema.extend({ mat_khau: z.string() });

export type TaiKhoanFormValues = z.infer<typeof taoTaiKhoanSchema>;

export const TAI_KHOAN_FORM_FIELDS = [
  'ho_ten',
  'email',
  'so_dien_thoai',
  'vai_tro',
  'dang_hoat_dong',
  'mat_khau',
] as const satisfies readonly (keyof TaiKhoanFormValues)[];

export const toFormValues = (taiKhoan?: TaiKhoan): TaiKhoanFormValues => ({
  ho_ten: taiKhoan?.ho_ten ?? '',
  email: taiKhoan?.email ?? '',
  so_dien_thoai: taiKhoan?.so_dien_thoai ?? '',
  vai_tro: VAI_TRO.find((value) => value === taiKhoan?.vai_tro) ?? 'User',
  dang_hoat_dong: taiKhoan?.dang_hoat_dong ?? true,
  mat_khau: '',
});

const toThongTin = (values: TaiKhoanFormValues) => ({
  ho_ten: values.ho_ten,
  email: values.email.toLowerCase(),
  so_dien_thoai: values.so_dien_thoai || null,
  vai_tro: values.vai_tro,
});

export const toCreateInput = (values: TaiKhoanFormValues): TaiKhoanCreateInput => ({
  ...toThongTin(values),
  mat_khau: values.mat_khau,
});

export const toUpdateInput = (values: TaiKhoanFormValues): TaiKhoanUpdateInput => ({
  ...toThongTin(values),
  dang_hoat_dong: values.dang_hoat_dong,
});

export const datLaiMatKhauSchema = z.object({ mat_khau_moi: matKhauMoiSchema });
export type DatLaiMatKhauValues = z.infer<typeof datLaiMatKhauSchema>;
