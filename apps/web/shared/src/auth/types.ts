/** Người dùng do API trả ra (`TaiKhoanDto`); không bao giờ chứa mật khẩu. */
export type AuthUser = {
  id: string;
  ho_ten: string;
  email: string | null;
  so_dien_thoai: string | null;
  vai_tro: string;
  dang_hoat_dong: boolean;
  ngay_tao: string;
  ngay_chinh_sua: string | null;
  is_dang_nhap_lan_dau: boolean;
  hai_lop_bat: boolean;
};

/** Kết quả của login và refresh. Refresh token không có ở đây: server đặt nó trong cookie `HttpOnly`. */
export type AuthResult = {
  access_token: string;
  expires_in: number;
  user: AuthUser;
};

export type LoginInput = {
  email: string;
  mat_khau: string;
  /** Mã 6 số của ứng dụng xác thực; chỉ gửi khi tài khoản bật đăng nhập hai lớp. */
  ma_hai_lop?: string;
};
