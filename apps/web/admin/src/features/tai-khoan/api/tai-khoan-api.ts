import { createCrudApi } from '@gymbase/web-shared/api';
import { apiClient } from '@/core/runtime';
import type { TaiKhoan, TaiKhoanCreateInput, TaiKhoanUpdateInput } from '../types';

const PATH = '/users';

/** `/api/v1/web/users`, chỉ Admin (docs/api/xac-thuc.md). */
export const taiKhoanApi = {
  ...createCrudApi<TaiKhoan, TaiKhoanCreateInput, TaiKhoanUpdateInput>(apiClient, PATH),
  /** Đặt mật khẩu mới cho người khác; mọi phiên của người đó bị thu hồi. */
  async datLaiMatKhau(id: string, matKhauMoi: string): Promise<void> {
    await apiClient.post(`${PATH}/${encodeURIComponent(id)}/reset-password`, {
      mat_khau_moi: matKhauMoi,
    });
  },
};
