import { getMobClient } from '@/core/api/mobile-client';
import { mapBaiVietDtoToFeedPost, type BaiVietDto } from '@/features/feed';
import { resolveMediaUrl } from '@/shared/file';

export type LoaiNguoi = 'tat_ca' | 'pt' | 'hoc_vien';

export interface NguoiTimKiem {
  tai_khoan_id: string;
  ten_hien_thi: string;
  ten_nguoi_dung: string | null;
  anh_dai_dien_url: string | null;
  la_pt: boolean;
  quan_he: 'ban_be' | 'dang_theo_doi' | null;
}

interface DoanDto<T> {
  data: T[];
  meta: { page_size: number; has_more: boolean; cursor: string | null };
}

interface ThamSo {
  tuKhoa: string;
  cursor?: string | null;
  pageSize?: number;
  signal?: AbortSignal;
}

const thamSo = ({ tuKhoa, cursor, pageSize }: ThamSo) => ({
  search: tuKhoa,
  ...(cursor ? { cursor } : {}),
  ...(pageSize ? { page_size: pageSize } : {}),
});

export const timKiemApi = {
  async timNguoi({ loai = 'tat_ca', ...input }: ThamSo & { loai?: LoaiNguoi }) {
    const { data } = await getMobClient().get<DoanDto<NguoiTimKiem>>('/tim-kiem/nguoi', {
      params: { ...thamSo(input), ...(loai === 'tat_ca' ? {} : { loai }) },
      signal: input.signal,
    });
    return {
      muc: data.data.map((n) => ({
        ...n,
        anh_dai_dien_url: resolveMediaUrl(n.anh_dai_dien_url) ?? null,
      })),
      cursor: data.meta.cursor,
    };
  },

  async timBaiViet(input: ThamSo) {
    const { data } = await getMobClient().get<DoanDto<BaiVietDto>>('/tim-kiem/bai-viet', {
      params: thamSo(input),
      signal: input.signal,
    });
    return { muc: data.data.map((b) => mapBaiVietDtoToFeedPost(b)), cursor: data.meta.cursor };
  },
};
