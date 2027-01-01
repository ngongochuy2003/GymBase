import { getMobClient } from '@/core/api/mobile-client';
import { resolveMediaUrl } from '@/core/config/api-origin';
import { ghiNhoThongTinAnh } from './image-cache';

/** URL đọc của một tệp, kèm lúc hết hạn để biết khi nào cần xin lại. */
export interface UrlTep {
  url: string;
  /** Ảnh xem trước nhỏ (ảnh thu nhỏ, hoặc khung hình đầu của video); không có thì dùng `url`. */
  thumbnailUrl?: string;
  /** Loại tệp server ghi nhận (`image/jpeg`, `application/pdf`...); server không trả thì vắng. */
  mime?: string;
  hetHanMs: number;
}

interface FileUrlResponse {
  file_id: string;
  url: string;
  het_han: string;
  loai_mime?: string | null;
  blurhash?: string | null;
  thumbnail_url?: string | null;
}

/** Gộp các yêu cầu trong khoảng này thành một lần gọi API. */
const GIAN_CACH_GOM_MS = 20;
/** Số tệp tối đa mỗi lần gọi `POST /files/urls`. */
const SO_TEP_MOT_LAN = 100;

type ChoXuLy = {
  resolve: (u: UrlTep) => void;
  reject: (e: unknown) => void;
};

const hangCho = new Map<string, ChoXuLy[]>();
let hen: ReturnType<typeof setTimeout> | undefined;

async function guiLo(ids: string[]) {
  try {
    const { data } = await getMobClient().post<{ data: FileUrlResponse[] }>('/files/urls', { file_ids: ids });
    const coMat = new Map<string, FileUrlResponse>();
    for (const m of data?.data ?? []) coMat.set(m.file_id.toLowerCase(), m);
    for (const id of ids) {
      const cho = hangCho.get(id) ?? [];
      hangCho.delete(id);
      const m = coMat.get(id.toLowerCase());
      const url = resolveMediaUrl(m?.url);
      if (!m || !url) {
        // Tệp không tồn tại hoặc không được xem: vắng trong kết quả.
        for (const c of cho) c.reject(new Error('Không lấy được URL tệp'));
        continue;
      }
      // App cache ảnh theo file_id (URL ký đổi mỗi lần) và hiện blurhash lúc tải.
      ghiNhoThongTinAnh(url, { fileId: id, blurhash: m.blurhash ?? undefined });
      const thumbnailUrl = resolveMediaUrl(m.thumbnail_url ?? undefined);
      // Bản nhỏ cache riêng (khóa khác) để không đè bản gốc.
      if (thumbnailUrl) ghiNhoThongTinAnh(thumbnailUrl, { fileId: `${id}.nho`, blurhash: m.blurhash ?? undefined });
      const ket: UrlTep = {
        url,
        thumbnailUrl,
        mime: m.loai_mime ?? undefined,
        hetHanMs: Date.parse(m.het_han),
      };
      for (const c of cho) c.resolve(ket);
    }
  } catch (loi) {
    for (const id of ids) {
      for (const c of hangCho.get(id) ?? []) c.reject(loi);
      hangCho.delete(id);
    }
  }
}

function xaThai() {
  hen = undefined;
  const ids = [...hangCho.keys()];
  for (let i = 0; i < ids.length; i += SO_TEP_MOT_LAN) void guiLo(ids.slice(i, i + SO_TEP_MOT_LAN));
}

/**
 * Lấy URL đọc của một tệp. Mọi yêu cầu phát ra trong cùng một nhịp ngắn được gộp thành một lần gọi `POST /files/urls`,
 * nên màn hình có hàng chục ảnh chỉ tốn một request thay vì mỗi ảnh một request.
 */
export function layUrlTep(fileId: string): Promise<UrlTep> {
  return new Promise((resolve, reject) => {
    const cho = hangCho.get(fileId);
    if (cho) cho.push({ resolve, reject });
    else hangCho.set(fileId, [{ resolve, reject }]);
    hen ??= setTimeout(xaThai, GIAN_CACH_GOM_MS);
  });
}
