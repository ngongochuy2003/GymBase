import { getMobClient } from '@/core/api/mobile-client';
import type { CuocTroChuyen, GuiTinNhanInput, NhomHoiThoai, TinNhan } from '../types';

export const tinNhanApi = {
  async layDanhSachHoiThoai(nhom?: NhomHoiThoai): Promise<CuocTroChuyen[]> {
    const { data } = await getMobClient().get<CuocTroChuyen[]>('/tin-nhan/hoi-thoai', {
      params: { nhom },
    });
    return data;
  },

  async layHoiThoai(id: string): Promise<CuocTroChuyen> {
    const { data } = await getMobClient().get<CuocTroChuyen>(`/tin-nhan/hoi-thoai/${id}`);
    return data;
  },

  async moHoiThoai(nguoiNhanId: string): Promise<CuocTroChuyen> {
    const { data } = await getMobClient().post<CuocTroChuyen>(
      `/tin-nhan/hoi-thoai/mo/${nguoiNhanId}`,
    );
    return data;
  },

  async layTinNhan(cuocTroChuyenId: string, limit = 30): Promise<TinNhan[]> {
    const { data } = await getMobClient().get<TinNhan[]>(
      `/tin-nhan/hoi-thoai/${cuocTroChuyenId}/tin-nhan`,
      { params: { limit } },
    );
    return data;
  },

  async guiTinNhan(input: GuiTinNhanInput): Promise<TinNhan> {
    const { data } = await getMobClient().post<TinNhan>('/tin-nhan/gui', input);
    return data;
  },

  async chapNhanHoiThoai(id: string): Promise<CuocTroChuyen> {
    const { data } = await getMobClient().post<CuocTroChuyen>(
      `/tin-nhan/hoi-thoai/${id}/chap-nhan`,
    );
    return data;
  },

  async tuChoiHoiThoai(id: string): Promise<CuocTroChuyen> {
    const { data } = await getMobClient().post<CuocTroChuyen>(
      `/tin-nhan/hoi-thoai/${id}/tu-choi`,
    );
    return data;
  },

  async danhDauDaDoc(id: string): Promise<void> {
    await getMobClient().post(`/tin-nhan/hoi-thoai/${id}/da-doc`);
  },
};
