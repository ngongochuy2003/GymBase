import type { AxiosInstance } from 'axios';
import { toApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import type { FeedPostData } from '../types';
import { ghiNhoThongTinAnh, resolveMediaUrl } from '@/shared/file';

export { resolveMediaUrl };

export interface TacGiaBaiVietDto {
  id: string;
  ten_hien_thi: string;
  anh_dai_dien_url: string | null;
}

/** Trạng thái tệp ở server khi ảnh, video còn chờ kiểm duyệt. */
const CHO_KIEM_DUYET = 'cho_kiem_duyet';

/** Thông tin đi kèm ảnh, cùng vị trí với `hinh_anh_urls`; nội dung ngoài không có `file_id` và `blurhash`. */
export interface BaiVietAnhMetaDto {
  file_id: string | null;
  blurhash: string | null;
  /** Server cũ không trả: coi như đã duyệt. */
  trang_thai_kiem_duyet?: string | null;
}

export interface BaiVietDto {
  id: string;
  tac_gia_id: string;
  tac_gia: TacGiaBaiVietDto;
  noi_dung: string | null;
  loai_bai_viet: string;
  che_do_hien_thi: string;
  trang_thai: string;
  chu_de: string | null;
  hinh_anh_urls: string[];
  hinh_anh_meta?: BaiVietAnhMetaDto[] | null;
  so_luot_thich: number;
  so_binh_luan: number;
  da_thich: boolean;
  da_luu?: boolean;
  ngay_dang: string | null;
  ngay_tao: string;
  ngay_chinh_sua: string | null;
}

export interface PagingResultDto<T> {
  data: T[];
  meta: {
    page: number;
    page_size: number;
    total: number;
    total_pages: number;
  };
}

export interface KetQuaThichBaiVietDto {
  bai_viet_id: string;
  da_thich: boolean;
  so_luot_thich: number;
}

export interface BinhLuanDto {
  id: string;
  bai_viet_id: string;
  tai_khoan_id: string;
  ten_nguoi_dung: string;
  anh_dai_dien_url: string | null;
  noi_dung: string;
  tuong_tac_cha_id: string | null;
  ngay_tao: string;
}

export interface BinhLuanCreateDto {
  noi_dung: string;
  tuong_tac_cha_id?: string | null;
  /** UUID v7 của lần viết này: gửi lại cùng mã thì server trả bình luận đã nhận, không tạo cái thứ hai. */
  ma_binh_luan_client?: string;
}

export function formatRelativeTimeVi(isoDate: string | null | undefined, now = new Date()): string {
  if (!isoDate) return 'Vừa xong';
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) return 'Vừa xong';

  const diffSeconds = Math.max(0, Math.floor((now.getTime() - parsed.getTime()) / 1000));
  if (diffSeconds < 60) return 'Vừa xong';

  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes} phút trước`;

  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours} giờ trước`;

  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 30) return `${diffDays} ngày trước`;

  return parsed.toLocaleDateString('vi-VN');
}

function sanitizeAuthorName(name?: string | null): string {
  if (!name) return 'Người dùng GymBase';
  const trimmed = name.trim();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(trimmed);
  if (isUuid) {
    return 'Người dùng GymBase';
  }
  return trimmed;
}

export function mapBaiVietDtoToFeedPost(dto: BaiVietDto, now?: Date): FeedPostData {
  const resolvedUrls = (dto.hinh_anh_urls ?? []).map((url) => resolveMediaUrl(url));
  // URL ký đổi mỗi lần nên nhớ thông tin theo đúng URL vừa nhận, để RemoteImage cache theo file_id và vẽ blurhash.
  resolvedUrls.forEach((url, index) => {
    const meta = dto.hinh_anh_meta?.[index];
    if (url && (meta?.file_id || meta?.blurhash)) {
      ghiNhoThongTinAnh(url, {
        fileId: meta.file_id ?? undefined,
        blurhash: meta.blurhash ?? undefined,
      });
    }
  });
  const images = resolvedUrls.filter((url): url is string => Boolean(url));
  const pendingUris = resolvedUrls.filter(
    (url, index): url is string =>
      Boolean(url) && dto.hinh_anh_meta?.[index]?.trang_thai_kiem_duyet === CHO_KIEM_DUYET,
  );
  const authorId = dto.tac_gia_id || dto.tac_gia?.id;

  return {
    id: dto.id,
    authorId,
    author: {
      id: authorId,
      name: sanitizeAuthorName(dto.tac_gia?.ten_hien_thi),
      avatarUri: resolveMediaUrl(dto.tac_gia?.anh_dai_dien_url),
    },
    timeLabel: formatRelativeTimeVi(dto.ngay_dang ?? dto.ngay_tao, now),
    publishedAt: dto.ngay_dang ?? dto.ngay_tao,
    visibility: dto.che_do_hien_thi,
    content: dto.noi_dung ?? '',
    imageUri: images[0],
    imageUris: images,
    pendingUris,
    topicId: dto.chu_de ?? undefined,
    counts: {
      like: dto.so_luot_thich ?? 0,
      comment: dto.so_binh_luan ?? 0,
    },
    initialActive: {
      like: Boolean(dto.da_thich),
      save: Boolean(dto.da_luu),
    },
  };
}

/** Giá trị `tab` của danh sách bài đã lưu: cùng cách tải với bảng tin, khác đường dẫn. */
export const TAB_DA_LUU = 'da-luu';

export interface FeedPageResult {
  posts: FeedPostData[];
  /** Gửi lại để lấy đoạn sau; null là đã hết. */
  cursor: string | null;
  hasNextPage: boolean;
}

export interface FeedRepository {
  getFeedPosts(tab: string, pageSize?: number): Promise<FeedPostData[]>;
  getPaginatedFeed(tab: string, cursor?: string | null, pageSize?: number): Promise<FeedPageResult>;
  /** `null` khi bài không còn hoặc không được xem (404); lỗi khác thì ném. */
  getPostById(postId: string): Promise<FeedPostData | null>;
  toggleLike(postId: string): Promise<KetQuaThichBaiVietDto>;
  setSaved(postId: string, luu: boolean): Promise<void>;
  getComments(postId: string): Promise<BinhLuanDto[]>;
  addComment(postId: string, dto: BinhLuanCreateDto): Promise<BinhLuanDto>;
  deletePost(postId: string): Promise<void>;
}

export function createFeedRepository(client: AxiosInstance = getMobClient()): FeedRepository {
  async function getPaginatedFeed(
    tab: string,
    cursor: string | null = null,
    pageSize = 10,
  ): Promise<FeedPageResult> {
    const response = await client.get<{
      data?: BaiVietDto[];
      meta?: { has_more?: boolean; cursor?: string | null };
    }>(tab === TAB_DA_LUU ? '/baiviet/da-luu' : '/baiviet/feed', {
      params: {
        ...(tab === TAB_DA_LUU ? {} : { tab }),
        page_size: pageSize,
        ...(cursor ? { cursor } : {}),
      },
    });
    const tiep = response.data?.meta?.cursor ?? null;

    return {
      posts: (response.data?.data ?? []).map((dto) => mapBaiVietDtoToFeedPost(dto)),
      cursor: tiep,
      hasNextPage: tiep !== null,
    };
  }

  return {
    getPaginatedFeed,
    async getFeedPosts(tab: string, pageSize = 20): Promise<FeedPostData[]> {
      const res = await getPaginatedFeed(tab, null, pageSize);
      return res.posts;
    },

    async getPostById(postId: string): Promise<FeedPostData | null> {
      try {
        const response = await client.get<BaiVietDto>(`/baiviet/${postId}`);
        return response.data ? mapBaiVietDtoToFeedPost(response.data) : null;
      } catch (loi) {
        if (toApiError(loi).status === 404) return null;
        throw loi;
      }
    },

    async setSaved(postId: string, luu: boolean): Promise<void> {
      if (luu) await client.post(`/baiviet/${postId}/luu`);
      else await client.delete(`/baiviet/${postId}/luu`);
    },

    async toggleLike(postId: string): Promise<KetQuaThichBaiVietDto> {
      const response = await client.post<KetQuaThichBaiVietDto>(`/baiviet/${postId}/thich`);
      return response.data;
    },

    async getComments(postId: string): Promise<BinhLuanDto[]> {
      const response = await client.get<BinhLuanDto[]>(`/baiviet/${postId}/binh-luan`);
      return response.data ?? [];
    },

    async addComment(postId: string, dto: BinhLuanCreateDto): Promise<BinhLuanDto> {
      const response = await client.post<BinhLuanDto>(`/baiviet/${postId}/binh-luan`, dto);
      return response.data;
    },

    async deletePost(postId: string): Promise<void> {
      await client.delete(`/baiviet/${postId}`);
    },
  };
}

export const feedRepository = createFeedRepository();
