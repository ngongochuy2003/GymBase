import { getMobClient } from '@/core/api/mobile-client';
import type { TimPtParams, TimPtResponse } from '../types';

export const timPtApi = {
  async tim(params: TimPtParams): Promise<TimPtResponse> {
    const { data } = await getMobClient().get<TimPtResponse>('/pt', {
      params: {
        ma_tinh_thanh: params.ma_tinh_thanh || undefined,
        ma_phuong_xa: params.ma_phuong_xa || undefined,
        kinh_nghiem:
          params.kinh_nghiem && params.kinh_nghiem !== 'tat_ca'
            ? params.kinh_nghiem
            : undefined,
        chuyen_mon: params.chuyen_mon || undefined,
        page: params.page ?? 1,
        page_size: params.page_size ?? 20,
      },
    });
    return data;
  },
};
