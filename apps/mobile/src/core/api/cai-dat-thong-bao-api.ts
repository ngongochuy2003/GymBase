import { getMobClient } from './mobile-client';

/** `loai_thong_bao` là tên enum `LoaiThongBao` của backend. */
export type CaiDatThongBao = { loai_thong_bao: string; bat: boolean };

export const caiDatThongBaoApi = {
  async lay(): Promise<CaiDatThongBao[]> {
    const { data } = await getMobClient().get<CaiDatThongBao[]>('/thong-bao/cai-dat');
    return data;
  },

  async doi(loai: string, bat: boolean): Promise<void> {
    await getMobClient().put(`/thong-bao/cai-dat/${loai}`, { bat });
  },
};
