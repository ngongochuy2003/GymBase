import { uploadMultipartFile } from '@/shared/file/file-uploader';

/**
 * Ảnh của form tạo lộ trình đã có trên server: đường dẫn (trên máy, hoặc URL của ảnh trong nháp) sang `file_id`. Dùng chung
 * cho lưu nháp và tạo lộ trình để bấm lại không tải trùng.
 */
const idTheoAnh = new Map<string, string>();

/** Ảnh đang gắn vào nháp trên server: lỗi lúc lưu hay tạo không làm mất file của chúng. */
let trongNhap = new Set<string>();

/** Ảnh chép từ lộ trình khác: chỉ có URL của server, không tải lại được nên không bao giờ bỏ `file_id` của chúng. */
const chiCoTrenServer = new Set<string>();

export const idCacAnh: ReadonlyMap<string, string> = idTheoAnh;

export function themAnhChep(url: string, fileId: string) {
  idTheoAnh.set(url, fileId);
  chiCoTrenServer.add(url);
}

/** `onTienDo` được gọi trước ảnh đầu tiên và sau mỗi ảnh, chỉ đếm những ảnh phải tải. */
export async function taiAnhConThieu(
  cacAnh: readonly string[],
  onTienDo?: (daTai: number, tong: number) => void,
) {
  const thieu = [...new Set(cacAnh)].filter((anh) => !idTheoAnh.has(anh));
  onTienDo?.(0, thieu.length);
  for (const [i, anh] of thieu.entries()) {
    idTheoAnh.set(anh, (await uploadMultipartFile(anh, 'lo_trinh')).file_id);
    onTienDo?.(i + 1, thieu.length);
  }
}

/** Ghi nhận các ảnh của nháp vừa nạp từ server. */
export function napAnhCuaNhap(anh: readonly { tep_tin_id: string; url: string }[]) {
  xoaAnhDaTai();
  anh.forEach((a) => idTheoAnh.set(a.url, a.tep_tin_id));
  datAnhTrongNhap(anh.map((a) => a.url));
}

export function datAnhTrongNhap(cacAnh: readonly string[]) {
  trongNhap = new Set(cacAnh);
}

/** Server gắn ảnh trước khi lưu nên sau lỗi, file vừa tải có thể không dùng lại được: lần sau tải lại. */
export function boAnhChuaVaoNhap() {
  for (const anh of idTheoAnh.keys()) {
    if (!trongNhap.has(anh) && !chiCoTrenServer.has(anh)) idTheoAnh.delete(anh);
  }
}

export function xoaAnhDaTai() {
  idTheoAnh.clear();
  chiCoTrenServer.clear();
  trongNhap = new Set();
}
