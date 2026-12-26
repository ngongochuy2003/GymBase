import { createCrudApi } from '@gymbase/web-shared/api';
import { apiClient } from '@/core/runtime';
import type { DanhMuc, DanhMucCreateInput, DanhMucUpdateInput, LoaiDanhMuc } from '../types';

const PATH = '/danh-muc';

/** Không có xóa: mục đang được hồ sơ dùng nên chỉ ẩn khỏi danh sách chọn trên app. */
export const danhMucApi = {
  ...createCrudApi<DanhMuc, DanhMucCreateInput, DanhMucUpdateInput>(apiClient, PATH),
  async layLoai(signal?: AbortSignal): Promise<LoaiDanhMuc[]> {
    const { data } = await apiClient.get<LoaiDanhMuc[]>(`${PATH}/loai`, { signal });
    return data;
  },
};
