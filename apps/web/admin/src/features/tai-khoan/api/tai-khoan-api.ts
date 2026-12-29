import { createCrudApi } from '@gymbase/web-shared/api';
import { apiClient } from '@/core/runtime';
import type {
  HoSoTaiKhoan,
  Phien,
  TaiKhoan,
  TaiKhoanCreateInput,
  TaiKhoanUpdateInput,
} from '../types';

const PATH = '/users';
const one = (id: string) => `${PATH}/${encodeURIComponent(id)}`;

/** `/api/v1/web/users`, chỉ Admin (docs/api/xac-thuc.md). Ngừng dùng thì khóa; xóa chỉ dành cho yêu cầu xóa tài khoản. */
export const taiKhoanApi = {
  ...createCrudApi<TaiKhoan, TaiKhoanCreateInput, TaiKhoanUpdateInput>(apiClient, PATH),
  async layHoSo(id: string, signal?: AbortSignal): Promise<HoSoTaiKhoan> {
    const { data } = await apiClient.get<HoSoTaiKhoan>(`${one(id)}/ho-so`, { signal });
    return data;
  },
  async layPhien(id: string, signal?: AbortSignal): Promise<Phien[]> {
    const { data } = await apiClient.get<Phien[]>(`${one(id)}/phien`, { signal });
    return data;
  },
  /** Xóa vĩnh viễn tài khoản và dữ liệu cá nhân, không khôi phục được. */
  async xoa(id: string): Promise<void> {
    await apiClient.post(`${one(id)}/xoa`);
  },
  /** Đặt mật khẩu mới cho người khác; mọi phiên của người đó bị thu hồi. */
  async datLaiMatKhau(id: string, matKhauMoi: string): Promise<void> {
    await apiClient.post(`${one(id)}/reset-password`, { mat_khau_moi: matKhauMoi });
  },
  /** Khóa và đăng xuất khỏi mọi thiết bị. */
  async khoa(id: string, lyDo: string): Promise<void> {
    await apiClient.post(`${one(id)}/khoa`, { ly_do: lyDo });
  },
  async moKhoa(id: string): Promise<void> {
    await apiClient.post(`${one(id)}/mo-khoa`);
  },
  async thuHoiPhien(id: string, phienId: string): Promise<void> {
    await apiClient.post(`${one(id)}/phien/${encodeURIComponent(phienId)}/thu-hoi`);
  },
  async thuHoiMoiPhien(id: string): Promise<void> {
    await apiClient.post(`${one(id)}/thu-hoi-phien`);
  },
  /** Gỡ đăng nhập hai lớp cho Admin khác bị mất điện thoại. */
  async tatHaiLop(id: string): Promise<void> {
    await apiClient.post(`${one(id)}/tat-hai-lop`);
  },
};
