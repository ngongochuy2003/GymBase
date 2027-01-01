import type { AxiosInstance } from 'axios';
import { getMobClient } from '@/core/api/mobile-client';
import { deleteUploadedFile, isVideoUrl, uploadMultipartFile } from '@/shared/file/file-uploader';
import { taoMaChongTrung } from '@/shared/uuid';
import type { ComposerPayload } from '../types';

export interface BaiVietCreateRequestDto {
  noi_dung: string | null;
  che_do_hien_thi: string;
  chu_de?: string;
  /** Chỉ URL http(s) của nội dung có sẵn; tệp tải lên đi qua `file_ids`. */
  hinh_anh_urls: string[];
  /** Id các tệp đã upload (`muc_dich = post`), theo thứ tự hiển thị. */
  file_ids?: string[];
  /** Mã của một lần soạn: gửi lại cùng mã thì server trả bài đã tạo, không tạo thêm. */
  ma_bai_client?: string;
}

export interface BaiVietCreatedResponseDto {
  id: string;
  tac_gia_id: string;
  noi_dung: string | null;
  loai_bai_viet: string;
  che_do_hien_thi: string;
  trang_thai: string;
  chu_de: string | null;
  hinh_anh_urls: string[];
  so_luot_thich: number;
  so_binh_luan: number;
  da_thich: boolean;
  ngay_dang: string | null;
  ngay_tao: string;
}

export function toBaiVietCreateDto(
  payload: ComposerPayload,
): BaiVietCreateRequestDto {
  const visibility =
    payload.visibilityId === 'followers' || payload.visibilityId === 'nguoi_theo_doi'
      ? 'nguoi_theo_doi'
      : payload.visibilityId === 'private' || payload.visibilityId === 'rieng_tu'
        ? 'rieng_tu'
        : 'cong_khai';

  return {
    noi_dung: payload.content.trim() || null,
    che_do_hien_thi: visibility,
    // Không chọn chủ đề thì không gửi: server nối hashtag của chủ đề vào bài chỉ có chữ.
    chu_de: payload.topicIds[0],
    hinh_anh_urls: payload.mediaUris,
  };
}

export interface ComposerRepository {
  createPost(payload: ComposerPayload): Promise<BaiVietCreatedResponseDto>;
}

export function createComposerRepository(
  client: AxiosInstance = getMobClient(),
): ComposerRepository {
  const maChongTrung = taoMaChongTrung();
  return {
    async createPost(payload: ComposerPayload): Promise<BaiVietCreatedResponseDto> {
      const body = toBaiVietCreateDto(payload);
      body.ma_bai_client = maChongTrung.lay(payload);

      // Ảnh/video từ thiết bị (blob: hoặc file://) được upload trước, bài viết chỉ mang file_id; URL http(s) giữ nguyên.
      const itemsToUpload =
        payload.mediaItems && payload.mediaItems.length > 0
          ? payload.mediaItems
          : body.hinh_anh_urls.map((uri) => ({
              id: uri,
              uri,
              type: undefined as 'image' | 'video' | undefined,
              mimeType: undefined,
              sizeBytes: undefined as number | undefined,
            }));

      const externalUrls: string[] = [];
      const fileIds: string[] = [];
      try {
        for (const item of itemsToUpload) {
          const uri = item.uri;
          if (uri.startsWith('http://') || uri.startsWith('https://')) {
            externalUrls.push(uri);
            continue;
          }
          const isVideo = item.type === 'video' || isVideoUrl(uri);
          const uploaded = await uploadMultipartFile(uri, 'post', {
            contentType: isVideo ? (item.mimeType || 'video/mp4') : item.mimeType,
            // Video giữ nguyên bản gốc nên dung lượng bộ chọn báo là dung lượng gửi đi; ảnh được nén lại rồi đo lại.
            sizeBytes: isVideo ? item.sizeBytes : undefined,
          });
          if (!uploaded?.file_id) throw new Error('API không trả về file_id sau khi tải tệp lên.');
          fileIds.push(uploaded.file_id);
        }
        body.hinh_anh_urls = externalUrls;
        body.file_ids = fileIds;

        const response = await client.post<BaiVietCreatedResponseDto>('/baiviet', body);
        maChongTrung.xong();
        return response.data;
      } catch (error) {
        // Đăng bài hỏng thì bỏ các tệp đã tải lên, khỏi để chúng nằm lại ở trạng thái chờ gắn.
        await Promise.allSettled(fileIds.map((id) => deleteUploadedFile(id)));
        throw error;
      }
    },
  };
}

export const composerRepository = createComposerRepository();
