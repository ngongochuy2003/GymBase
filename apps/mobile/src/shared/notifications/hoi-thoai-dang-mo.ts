import type { ThongTinDieuHuong } from './dieu-huong';

let layIdDangMo: () => string | null = () => null;

/** Module tin nhắn cho biết hội thoại nào đang mở trên màn hình, để `shared` không phải phụ thuộc ngược vào nó. Trả hàm gỡ. */
export function dangKyHoiThoaiDangMo(lay: () => string | null): () => void {
  layIdDangMo = lay;
  return () => {
    if (layIdDangMo === lay) layIdDangMo = () => null;
  };
}

/** Thông báo này là tin nhắn của đúng hội thoại đang mở. */
export function laHoiThoaiDangMo(thongBao: ThongTinDieuHuong): boolean {
  return (
    thongBao.loai_thong_bao === 'tin_nhan' &&
    thongBao.doi_tuong_id !== null &&
    thongBao.doi_tuong_id === layIdDangMo()
  );
}
