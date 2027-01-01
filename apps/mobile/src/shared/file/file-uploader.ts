import axios, { isAxiosError } from 'axios';
import { Image, Platform } from 'react-native';
import { toApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import { FilePurpose, FileUploadResult, UploadOptions } from './file.types';
import {
  compressVideoOnDevice,
  isVideoCompressorAvailable,
  NGUONG_NEN_VIDEO_BYTE,
} from './video-compressor';

/** Thời gian chờ tối đa cho một lần gửi tệp lên storage (ms); video trên mạng yếu cần lâu hơn các lệnh API thường. */
const UPLOAD_TIMEOUT_MS = 5 * 60_000;
const DEFAULT_MAX_RETRIES = 2;
const DEFAULT_RETRY_DELAY_MS = 800;

/**
 * Dung lượng tối đa mỗi loại tệp (byte), khớp `StorageOptions` của backend (docs/architecture/upload-file.md, mục 4).
 * Kiểm ở app để báo ngay, khỏi tốn thời gian gửi tệp rồi mới bị storage từ chối.
 */
export const DUNG_LUONG_TOI_DA_BYTE = {
  image: 10 * 1024 * 1024,
  document: 10 * 1024 * 1024,
  video: 100 * 1024 * 1024,
  audio: 10 * 1024 * 1024,
} as const;

const TEN_LOAI_TEP = { image: 'Ảnh', document: 'Tệp', video: 'Video', audio: 'Tin thoại' } as const;

/** Cạnh dài tối đa của ảnh sau khi nén (px). Điện thoại hiển thị ảnh rộng chừng 1080px nên 1280 đã đủ nét; chỉ thu nhỏ, không phóng to. */
export const CANH_DAI_ANH_TOI_DA_PX = 1280;

/** Video chọn từ thư viện được lấy tối đa mức này khi máy nén được video (thư viện nén bớt xuống dưới 100MB trước khi gửi). */
export const DUNG_LUONG_CHON_VIDEO_KHI_NEN_BYTE = 500 * 1024 * 1024;

/** Video dài hơn mức này bị kiểm duyệt từ chối (docs/architecture/kiem-duyet-anh-video.md). */
export const THOI_LUONG_VIDEO_TOI_DA_MS = 30_000;
/** Video quay đúng 30 giây thường dư vài phần trăm giây; server cũng cho dư chừng này. */
const DUNG_SAI_THOI_LUONG_MS = 500;

const cauQuaLon = (loai: keyof typeof TEN_LOAI_TEP, toiDa: number) =>
  `${TEN_LOAI_TEP[loai]} quá lớn (tối đa ${Math.round(toiDa / (1024 * 1024))}MB). Vui lòng chọn tệp nhỏ hơn.`;

/**
 * Kiểm video vừa chọn từ thư viện, trả câu báo lỗi nếu quá dài hoặc quá lớn (null nếu được, hoặc chưa biết thời lượng và
 * dung lượng). `durationMs` là `asset.duration` của bộ chọn.
 * Máy nén được video thì cho tới 500MB (sẽ nén xuống trước khi gửi), không thì áp thẳng giới hạn 100MB của storage.
 */
export function kiemTraVideoKhiChon(
  sizeBytes?: number | null,
  durationMs?: number | null,
): string | null {
  if (durationMs && durationMs > THOI_LUONG_VIDEO_TOI_DA_MS + DUNG_SAI_THOI_LUONG_MS) {
    return `Video quá dài (tối đa ${THOI_LUONG_VIDEO_TOI_DA_MS / 1000} giây). Vui lòng chọn video ngắn hơn.`;
  }
  if (!sizeBytes) return null;
  const toiDa = isVideoCompressorAvailable()
    ? DUNG_LUONG_CHON_VIDEO_KHI_NEN_BYTE
    : DUNG_LUONG_TOI_DA_BYTE.video;
  return sizeBytes > toiDa ? cauQuaLon('video', toiDa) : null;
}

/** Upload thất bại; `status` để giao diện nói đúng nguyên nhân (401 hết phiên, 400 tệp không hợp lệ, 413 quá lớn...). */
export class UploadError extends Error {
  constructor(
    message: string,
    public readonly status: number,
    public readonly code?: string,
  ) {
    super(message);
    this.name = 'UploadError';
  }
}

export interface ManipulatorAdapter {
  manipulateAsync(
    uri: string,
    actions: { resize?: { width?: number; height?: number } }[],
    saveOptions: { compress: number; format: 'jpeg' | 'png' | 'webp' },
  ): Promise<{ uri: string; width: number; height: number; base64?: string }>;
  /** Kích thước ảnh gốc để chọn thu nhỏ theo cạnh dài; không có thì thu nhỏ theo chiều rộng. */
  getSize?(uri: string): Promise<{ width: number; height: number }>;
}

let defaultManipulator: ManipulatorAdapter | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const ExpoManipulator = require('expo-image-manipulator');
  defaultManipulator = {
    manipulateAsync: (uri, actions, options) =>
      ExpoManipulator.manipulateAsync(uri, actions, options),
    getSize: (uri) =>
      new Promise((resolve, reject) =>
        Image.getSize(uri, (width, height) => resolve({ width, height }), reject),
      ),
  };
} catch {
  // Môi trường Node.js / Jest
}

export function setCustomManipulator(manipulator: ManipulatorAdapter) {
  defaultManipulator = manipulator;
}

/**
 * Kiểm tra một URI hoặc URL có phải là định dạng video hay không.
 */
export function isVideoUrl(urlOrPath?: string | null): boolean {
  if (!urlOrPath) return false;
  const cleanPart = urlOrPath.split('?')[0] ?? '';
  const clean = (cleanPart.split('#')[0] ?? '').toLowerCase();
  return (
    clean.endsWith('.mp4') ||
    clean.endsWith('.mov') ||
    clean.endsWith('.webm') ||
    clean.endsWith('.m4v') ||
    clean.endsWith('.avi') ||
    clean.endsWith('.mkv') ||
    clean.includes('.mp4') ||
    clean.includes('.mov') ||
    clean.includes('.webm') ||
    clean.includes('video/') ||
    urlOrPath.includes('video/mp4') ||
    urlOrPath.includes('type=video')
  );
}

/** Thu nhỏ theo cạnh dài, không phóng to; chưa biết kích thước thì thu theo chiều rộng. */
function hanhDongThuNho(size?: { width: number; height: number }) {
  const max = CANH_DAI_ANH_TOI_DA_PX;
  if (!size) return [{ resize: { width: max } }];
  if (Math.max(size.width, size.height) <= max) return [];
  return size.width >= size.height ? [{ resize: { width: max } }] : [{ resize: { height: max } }];
}

const MIME_BY_EXT: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.heic': 'image/heic',
  '.heif': 'image/heif',
  '.mp4': 'video/mp4',
  '.mov': 'video/quicktime',
  '.m4a': 'audio/mp4',
  '.pdf': 'application/pdf',
};

function inferMimeFromUriOrName(uriOrName: string, fallback: string): string {
  const clean = (uriOrName.split('?')[0] ?? '').split('#')[0] ?? '';
  const dot = clean.lastIndexOf('.');
  if (dot >= 0) {
    const ext = clean.slice(dot).toLowerCase();
    if (MIME_BY_EXT[ext]) return MIME_BY_EXT[ext];
  }
  return fallback;
}

function replaceExt(fileName: string, newExt: string): string {
  const dot = fileName.lastIndexOf('.');
  return dot > 0 ? `${fileName.slice(0, dot)}${newExt}` : `${fileName}${newExt}`;
}

/**
 * 1. Nén và chuẩn hóa ảnh phía Mobile bằng expo-image-manipulator.
 * - Cạnh dài tối đa `CANH_DAI_ANH_TOI_DA_PX` (1280px), giữ nguyên tỷ lệ; ảnh nhỏ hơn thì không phóng to.
 * - Nén chất lượng 0.80 JPEG để đảm bảo độ nét cao không bị vỡ/bóp méo.
 * - Tự động loại bỏ metadata EXIF nhạy cảm (GPS coordinates).
 */
export async function compressImageOnDevice(
  uri: string,
  manipulator?: ManipulatorAdapter,
): Promise<{ uri: string; sizeBytes: number; contentType: string }> {
  const activeManipulator = manipulator || defaultManipulator;

  if (activeManipulator) {
    const size = await activeManipulator.getSize?.(uri).catch(() => undefined);
    const result = await activeManipulator.manipulateAsync(uri, hanhDongThuNho(size), {
      compress: 0.8,
      format: 'jpeg',
    });

    let sizeBytes = 100 * 1024;
    try {
      const response = await fetch(result.uri);
      const blob = await response.blob();
      sizeBytes = blob.size;
    } catch {
      // Fallback nếu không đọc được blob trong native local uri
    }

    return {
      uri: result.uri,
      sizeBytes,
      contentType: 'image/jpeg',
    };
  }

  return {
    uri,
    sizeBytes: 200 * 1024,
    contentType: inferMimeFromUriOrName(uri, 'image/jpeg'),
  };
}

/** Form đã ký do backend trả khi xin upload (xem docs/architecture/upload-file.md). */
interface UploadTarget {
  url: string;
  method: 'POST';
  fields: Record<string, string>;
  file_field: string;
  het_han: string;
}

interface XinUploadResponse {
  file_id: string;
  upload: UploadTarget;
}

interface XacNhanUploadResponse {
  file_id: string;
  loai_mime: string;
  kich_thuoc_byte: number;
  muc_dich: string;
  trang_thai: string;
}

/** Tệp đã chuẩn bị để gửi: đã nén (ảnh) hoặc giữ nguyên (video, PDF). */
interface PreparedFile {
  uri: string;
  type: string;
  name: string;
  /** Ước lượng dung lượng (byte); backend chỉ dùng để kiểm sớm, dung lượng thật lấy từ storage lúc xác nhận. */
  sizeBytes: number;
  /** Có khi chạy trên web (`blob:` URL): gửi thẳng Blob thay vì { uri }. */
  blob?: Blob;
}

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

const throwIfAborted = (signal?: AbortSignal) => {
  if (signal?.aborted) throw new Error('Upload cancelled by user');
};

/** Đổi lỗi của API (xin upload, xác nhận) sang `UploadError`, giữ mã lỗi để giao diện rẽ nhánh. */
function toUploadError(error: unknown): UploadError {
  if (error instanceof UploadError) return error;
  const api = toApiError(error);
  return new UploadError(api.message, api.status ?? 0, api.code);
}

/** Chuẩn bị tệp: phân loại (ảnh, video, PDF), nén ảnh, đọc dung lượng. */
async function prepareFile(
  localUri: string,
  purpose: FilePurpose,
  options?: UploadOptions,
): Promise<PreparedFile> {
  // Chứng chỉ PT là tài liệu PDF: gửi nguyên bản, không nén ảnh và không coi là video.
  const isDocument = purpose === 'chung_chi_pt';
  const isAudio = purpose === 'tin_nhan_ghi_am';
  let isVideo =
    !isDocument && !isAudio && (isVideoUrl(localUri) || Boolean(options?.contentType?.startsWith('video/')));
  let type =
    options?.contentType ||
    (isDocument
      ? 'application/pdf'
      : isAudio
        ? 'audio/mp4'
        : isVideo
        ? inferMimeFromUriOrName(localUri, 'video/mp4')
        : inferMimeFromUriOrName(localUri, 'image/jpeg'));
  let blob: Blob | undefined;
  let sizeBytes = options?.sizeBytes ?? 0;

  // Web (blob: hoặc data: URL): đọc MIME và dung lượng trực tiếp từ Blob.
  if (typeof fetch !== 'undefined' && (localUri.startsWith('blob:') || localUri.startsWith('data:'))) {
    try {
      const response = await fetch(localUri);
      blob = await response.blob();
      if (blob.type) {
        type = blob.type;
        if (blob.type.startsWith('video/')) isVideo = true;
      }
      sizeBytes = blob.size;
    } catch {
      // Dùng giá trị mặc định ở trên.
    }
  }

  let uri = localUri;
  const isInlineUri = localUri.startsWith('blob:') || localUri.startsWith('data:');
  let name =
    options?.fileName ||
    (!isInlineUri ? localUri.split('/').pop() : undefined) ||
    (isDocument
      ? `tai-lieu_${Date.now()}.pdf`
      : isAudio
        ? `ghi-am_${Date.now()}.m4a`
        : isVideo
        ? `video_${Date.now()}.mp4`
        : `upload_${Date.now()}.jpg`);

  if (isDocument || isAudio) {
    // Giữ nguyên tệp gốc.
  } else if (!isVideo) {
    const origType = type;
    const origSize = sizeBytes;
    const origBlob = blob;
    try {
      // Nén ảnh giữ độ nét cao bằng expo-image-manipulator (cạnh dài 1280px, JPEG 0.8, bỏ EXIF).
      const compressed = await compressImageOnDevice(localUri);
      uri = compressed.uri;
      type = compressed.contentType;
      sizeBytes = compressed.sizeBytes;
      blob = undefined;

      // Trên Web, kết quả nén thường là data: hoặc blob: URL; cần đọc lại thành Blob để FormData gửi đúng dữ liệu nhị phân.
      if (typeof fetch !== 'undefined' && (uri.startsWith('blob:') || uri.startsWith('data:'))) {
        try {
          const response = await fetch(uri);
          blob = await response.blob();
          if (blob.type) type = blob.type;
          sizeBytes = blob.size;
        } catch {
          // Không đọc được Blob từ URI đã nén: giữ nguyên tệp gốc để không gửi object rỗng lên storage.
          uri = localUri;
          type = origType;
          sizeBytes = origSize;
          blob = origBlob;
        }
      }

      if (uri.startsWith('blob:') || uri.startsWith('data:')) {
        name = options?.fileName ? replaceExt(options.fileName, '.jpg') : `upload_${Date.now()}.jpg`;
      } else {
        name = uri.split('/').pop() || `upload_${Date.now()}.jpg`;
      }
    } catch {
      // Không nén được (ảnh đặc biệt): gửi nguyên bản.
      uri = localUri;
      type = origType;
      sizeBytes = origSize;
      blob = origBlob;
    }
  } else {
    // Video: chỉ định đúng MIME. Trên điện thoại có thư viện nén thì nén các video lớn (hoặc chưa biết dung lượng) xuống
    // 720p, bỏ GPS; không nén được thì giữ nguyên bản gốc.
    const lower = uri.toLowerCase();
    if (lower.endsWith('.mov')) {
      type = 'video/quicktime';
    } else if (!type.startsWith('video/')) {
      type = 'video/mp4';
    }
    if (!blob && isVideoCompressorAvailable() && (sizeBytes === 0 || sizeBytes > NGUONG_NEN_VIDEO_BYTE)) {
      const compressed = await compressVideoOnDevice(uri);
      // Nén xong mà không nhỏ hơn bản gốc (đã biết dung lượng) thì giữ bản gốc.
      if (compressed && (sizeBytes === 0 || compressed.sizeBytes < sizeBytes)) {
        uri = compressed.uri;
        type = 'video/mp4';
        name = `video_${Date.now()}.mp4`;
        sizeBytes = compressed.sizeBytes;
      }
    }
  }

  // Chỉ kiểm khi biết dung lượng; chưa biết (0) thì để storage chặn bằng policy.
  const loai = isDocument ? 'document' : isAudio ? 'audio' : isVideo ? 'video' : 'image';
  const toiDa = DUNG_LUONG_TOI_DA_BYTE[loai];
  if (sizeBytes > toiDa) {
    throw new UploadError(cauQuaLon(loai, toiDa), 413, 'FILE_TOO_LARGE');
  }

  return { uri, type, name, sizeBytes: Math.max(1, Math.round(sizeBytes)), blob };
}

/** Gửi form đã ký lên storage; trả lỗi có `status` khi storage từ chối. Không gắn Authorization: chữ ký đã nằm trong form. */
async function postForm(target: UploadTarget, file: PreparedFile, options?: UploadOptions) {
  const form = new FormData();
  for (const [name, value] of Object.entries(target.fields)) form.append(name, value);

  // Trường file phải đặt cuối cùng. Trên điện thoại FormData của React Native nhận { uri, type, name } để phần native tự đọc tệp.
  if (file.blob) {
    form.append(target.file_field, file.blob, file.name);
  } else if (Platform.OS === 'web') {
    throw new UploadError('Không đọc được dữ liệu tệp trên trình duyệt. Vui lòng chọn lại tệp.', 400, 'FILE_READ_FAILED');
  } else {
    // @ts-expect-error React Native cho phép phần tệp dạng { uri, type, name }.
    form.append(target.file_field, { uri: file.uri, type: file.type, name: file.name });
  }

  try {
    await axios.post(target.url, form, {
      headers: Platform.OS === 'web' ? undefined : { 'Content-Type': 'multipart/form-data' },
      signal: options?.signal,
      timeout: UPLOAD_TIMEOUT_MS,
      onUploadProgress: (event) => {
        if (event.total) options?.onProgress?.(Math.min(99, Math.round((event.loaded / event.total) * 100)));
      },
    });
  } catch (error) {
    if (isAxiosError(error) && error.response) {
      throw new UploadError(
        `Kho lưu trữ từ chối tệp (${error.response.status}).`,
        error.response.status,
        'STORAGE_REJECTED',
      );
    }
    throw error;
  }
}

/** Xóa tệp đã upload mà chưa gắn vào đâu (ví dụ đăng bài lỗi, hoặc người dùng bỏ ảnh đã chọn). Lỗi do người gọi xử lý. */
export async function deleteUploadedFile(fileId: string): Promise<void> {
  await getMobClient().delete(`/files/${fileId}`);
}

/**
 * Upload hai bước lên MinIO/S3 (xem docs/architecture/upload-file.md):
 * 1. xin form đã ký (`POST /files/upload-url`), 2. gửi tệp thẳng lên storage, 3. báo xong (`POST /files/{id}/confirm`).
 * Lỗi mạng và 5xx của storage được thử lại có backoff; form hết hạn thì xin form mới. Trả `file_id` để gắn vào bài viết, hồ sơ...
 */
export async function uploadMultipartFile(
  localUri: string,
  purpose: FilePurpose = 'avatar',
  options?: UploadOptions,
): Promise<FileUploadResult> {
  const api = getMobClient();
  throwIfAborted(options?.signal);
  const file = await prepareFile(localUri, purpose, options);
  const maxRetries = options?.maxRetries ?? DEFAULT_MAX_RETRIES;
  const retryDelay = options?.initialRetryDelayMs ?? DEFAULT_RETRY_DELAY_MS;

  const xinUpload = async (): Promise<XinUploadResponse> => {
    try {
      const { data } = await api.post<XinUploadResponse>('/files/upload-url', {
        muc_dich: purpose,
        loai_mime: file.type,
        kich_thuoc_byte: file.sizeBytes,
        ten_tep: file.name,
      });
      return data;
    } catch (error) {
      throw toUploadError(error);
    }
  };

  let upload = await xinUpload();
  for (let attempt = 0; ; attempt++) {
    throwIfAborted(options?.signal);
    // Form quá hạn (ví dụ app nằm nền lâu rồi mới thử lại) thì xin form mới; dòng cũ để job dọn file xử lý.
    if (Date.parse(upload.upload.het_han) <= Date.now()) upload = await xinUpload();
    try {
      await postForm(upload.upload, file, options);
      break;
    } catch (error) {
      if (options?.signal?.aborted) throw error;
      const status = error instanceof UploadError ? error.status : 0;
      const retryable = status === 0 || status >= 500;
      if (!retryable || attempt >= maxRetries) {
        if (error instanceof UploadError) throw error;
        throw new UploadError('Không kết nối được tới máy chủ. Vui lòng kiểm tra mạng rồi thử lại.', 0);
      }
      await sleep(retryDelay * 2 ** attempt);
    }
  }

  throwIfAborted(options?.signal);
  try {
    const { data } = await api.post<XacNhanUploadResponse>(`/files/${upload.file_id}/confirm`);
    options?.onProgress?.(100);
    return {
      file_id: data.file_id,
      original_name: file.name,
      content_type: data.loai_mime,
      size: data.kich_thuoc_byte,
      purpose: data.muc_dich,
    };
  } catch (error) {
    throw toUploadError(error);
  }
}
