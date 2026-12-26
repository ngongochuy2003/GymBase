import { fetchPage, type ListParams, type QueryValues } from '@gymbase/web-shared/api';
import { apiClient } from '@/core/runtime';
import type { ChiTietKiemDuyet, MucHangCho, QuyetDinhInput } from '../types';

const PATH = '/kiem-duyet';
const one = (id: string) => `${PATH}/${encodeURIComponent(id)}`;

export const kiemDuyetApi = {
  layHangCho: (params: ListParams, query: QueryValues, signal?: AbortSignal) =>
    fetchPage<MucHangCho>(apiClient, `${PATH}/hang-cho`, params, query, signal),
  /** Mở một tệp riêng tư được backend ghi vào nhật ký quản trị, nên chỉ gọi khi Admin bấm xem. */
  async layChiTiet(id: string, signal?: AbortSignal): Promise<ChiTietKiemDuyet> {
    const { data } = await apiClient.get<ChiTietKiemDuyet>(one(id), { signal });
    return data;
  },
  async quyetDinh({ fileId, ...body }: QuyetDinhInput): Promise<void> {
    await apiClient.post(`${one(fileId)}/quyet-dinh`, body);
  },
};
