export const laVideo = (loaiMime: string) => loaiMime.startsWith('video/');
export const laAnh = (loaiMime: string) => loaiMime.startsWith('image/');

const PHAN_TRAM = 100;
export const hienDiem = (diem: number) => `${Math.round(diem * PHAN_TRAM)}%`;
