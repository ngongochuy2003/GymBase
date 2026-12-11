import { getMobClient } from '@/core/api/mobile-client';

/** Quyền theo hồ sơ của người đang đăng nhập (docs/api/phan-quyen.md); chỉ khai trường app đang dùng. */
export type QuyenHan = { la_pt_da_xac_minh: boolean };

/** Endpoint `/api/v1/mob/auth/quyen-han`: client dùng để hiện hoặc khóa chức năng, server vẫn kiểm lại ở từng request. */
export const quyenHanApi = {
  async get(): Promise<QuyenHan> {
    const { data } = await getMobClient().get<QuyenHan>('/auth/quyen-han');
    return data;
  },
};
