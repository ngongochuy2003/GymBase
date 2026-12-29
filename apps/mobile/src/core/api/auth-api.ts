import { Platform } from 'react-native';
import { createAuthTransport } from '../auth/auth-transport';
import type { AuthResult, AuthUser } from '../auth/types';
import { tokenStorage } from '../storage/token-storage';
import { createApiClient } from './client';
import { resolveMobApiBaseUrl } from './mob-base-url';

const baseURL = resolveMobApiBaseUrl();

/** Client không gắn token: dùng cho login và refresh, nơi 401 nghĩa là sai thông tin, không phải hết phiên. */
const anonymousClient = createApiClient(baseURL);

/** Token của phiên hiện tại và cầu nối cho client có xác thực. */
export const authRuntime = createAuthTransport({
  storage: tokenStorage,
  refresh: (refreshToken) => authApi.refresh(refreshToken),
});

const client = createApiClient(baseURL, authRuntime.transport);

export type LoginInput = { email: string; mat_khau: string; ten_thiet_bi?: string };

export type RegisterInput = {
  ho_ten: string;
  email: string;
  so_dien_thoai?: string;
  mat_khau: string;
  dong_y_dieu_khoan: boolean;
  ten_thiet_bi?: string;
};

export type KhangCao = {
  noi_dung: string;
  trang_thai: 'cho_duyet' | 'chap_nhan' | 'tu_choi';
  phan_hoi: string | null;
  ngay_tao: string;
};

export type TinhTrangKhoa = {
  bi_khoa: boolean;
  ly_do_khoa: string | null;
  ngay_khoa: string | null;
  khang_cao: KhangCao | null;
};

export type XoaTaiKhoanInput = { mat_khau?: string; xac_nhan?: string };

/** Các endpoint xác thực của `/api/v1/mob/auth` (docs/api/xac-thuc.md). */
export const authApi = {
  async login(input: LoginInput): Promise<AuthResult> {
    const { data } = await anonymousClient.post<AuthResult>('/auth/login', {
      ten_thiet_bi: Platform.OS,
      ...input,
    });
    return data;
  },
  /** Tạo tài khoản, không có phiên: người dùng đăng nhập sau đó. */
  async register(input: RegisterInput): Promise<AuthUser> {
    const { data } = await anonymousClient.post<AuthUser>('/auth/register', {
      ten_thiet_bi: Platform.OS,
      ...input,
    });
    return data;
  },
  async google(input: { id_token: string; ten_thiet_bi?: string }): Promise<AuthResult> {
    const { data } = await anonymousClient.post<AuthResult>('/auth/google', {
      ten_thiet_bi: Platform.OS,
      ...input,
    });
    return data;
  },
  async refresh(refreshToken: string): Promise<AuthResult> {
    const { data } = await anonymousClient.post<AuthResult>('/auth/refresh', {
      refresh_token: refreshToken,
    });
    return data;
  },
  /** Người bị khóa không có phiên nên hai lời gọi này dùng mã nhận được lúc bị từ chối đăng nhập. */
  async tinhTrangKhoa(ma: string): Promise<TinhTrangKhoa> {
    const { data } = await anonymousClient.post<TinhTrangKhoa>('/khang-cao/tinh-trang', {
      ma_khang_cao: ma,
    });
    return data;
  },
  async guiKhangCao(ma: string, noiDung: string): Promise<void> {
    await anonymousClient.post('/khang-cao', { ma_khang_cao: ma, noi_dung: noiDung });
  },
  async logout(): Promise<void> {
    await client.post('/auth/logout');
  },
  /** Người dùng đã bấm một trong hai nút của màn onboarding; server đặt `is_dang_nhap_lan_dau = false`. */
  async hoanTatDangNhapLanDau(): Promise<AuthUser> {
    const { data } = await client.post<AuthUser>('/auth/hoan-tat-dang-nhap-lan-dau');
    return data;
  },
  /** Đổi mật khẩu của chính mình; server thu hồi các phiên khác. */
  async doiMatKhau(input: { mat_khau_cu: string; mat_khau_moi: string }): Promise<void> {
    await client.post('/auth/change-password', input);
  },
  /** Tài khoản chỉ dùng Google không có mật khẩu nên phải gõ xác nhận thay cho mật khẩu. */
  async cachXacNhanXoa(): Promise<{ can_mat_khau: boolean }> {
    const { data } = await client.get<{ can_mat_khau: boolean }>('/auth/xoa-tai-khoan');
    return data;
  },
  /** Xóa vĩnh viễn tài khoản của chính mình; server hủy mọi phiên. */
  async xoaTaiKhoan(input: XoaTaiKhoanInput): Promise<void> {
    await client.post('/auth/xoa-tai-khoan', input);
  },
  async me(): Promise<AuthUser> {
    const { data } = await client.get<AuthUser>('/auth/me');
    return data;
  },
};
