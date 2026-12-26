import { apiClient } from '@/core/runtime';

const PATH = '/auth/hai-lop';

/** Khóa bí mật để ứng dụng xác thực sinh mã; `uri` là cùng khóa đó ở dạng mã QR đọc được. */
export type KhoaHaiLop = { khoa: string; uri: string };

export const haiLopApi = {
  /** Tạo khóa mới, chưa bật. Chỉ bật khi nhập đúng một mã sinh từ khóa này. */
  async khoiTao(matKhau: string): Promise<KhoaHaiLop> {
    const { data } = await apiClient.post<KhoaHaiLop>(`${PATH}/khoi-tao`, { mat_khau: matKhau });
    return data;
  },
  async bat(ma: string): Promise<void> {
    await apiClient.post(`${PATH}/bat`, { ma });
  },
  async tat(input: { mat_khau: string; ma: string }): Promise<void> {
    await apiClient.post(`${PATH}/tat`, input);
  },
};
