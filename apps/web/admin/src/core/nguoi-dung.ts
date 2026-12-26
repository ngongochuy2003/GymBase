/** `NguoiDungNganDto`: người dùng đi kèm một bản ghi khác (tác giả, người báo cáo, PT…). */
export type NguoiDungNgan = {
  id: string;
  ten: string;
  email: string | null;
  dang_hoat_dong: boolean;
};

export const duongDanTaiKhoan = (id: string) => `/tai-khoan/${id}`;
