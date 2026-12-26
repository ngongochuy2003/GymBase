import type { DiemTheoNgay } from '../types';

export type ChiSo = keyof Omit<DiemTheoNgay, 'ngay'>;
export type Cot = { nhan: string; giaTri: number };

const SO_NGAY_MOT_TUAN = 7;
/** Quá số này thì mỗi ngày một cột sẽ quá mảnh để đọc và để trỏ chuột. */
const SO_COT_THEO_NGAY_TOI_DA = 31;

const dinhDangNgay = (ngay: string) => {
  const [, thang, ngayTrongThang] = ngay.split('-');
  return `${ngayTrongThang}/${thang}`;
};

/** Chia từ cuối lên để tuần gần nhất luôn đủ bảy ngày. */
function chiaTheoTuan(diem: readonly DiemTheoNgay[]): DiemTheoNgay[][] {
  const le = diem.length % SO_NGAY_MOT_TUAN;
  const dau = le ? [diem.slice(0, le)] : [];
  const soTuan = Math.floor(diem.length / SO_NGAY_MOT_TUAN);
  return [
    ...dau,
    ...Array.from({ length: soTuan }, (_, tuan) =>
      diem.slice(le + tuan * SO_NGAY_MOT_TUAN, le + (tuan + 1) * SO_NGAY_MOT_TUAN),
    ),
  ];
}

export const laTheoTuan = (soNgay: number) => soNgay > SO_COT_THEO_NGAY_TOI_DA;

/** Các cột của biểu đồ: mỗi ngày một cột, kỳ dài thì mỗi tuần một cột. */
export function taoCot(diem: readonly DiemTheoNgay[], chiSo: ChiSo): Cot[] {
  if (!laTheoTuan(diem.length))
    return diem.map((d) => ({ nhan: dinhDangNgay(d.ngay), giaTri: d[chiSo] }));
  return chiaTheoTuan(diem).map((tuan) => {
    const dau = dinhDangNgay(tuan[0]?.ngay ?? '');
    const cuoi = dinhDangNgay(tuan.at(-1)?.ngay ?? '');
    return {
      nhan: dau === cuoi ? dau : `${dau} đến ${cuoi}`,
      giaTri: tuan.reduce((tong, d) => tong + d[chiSo], 0),
    };
  });
}

const BUOC_TRON = [1, 2, 4, 10];

/** Mốc trên cùng của trục: số tròn chia đôi được, không nhỏ hơn giá trị lớn nhất. */
export function mocCaoNhat(lonNhat: number) {
  if (lonNhat <= 2) return 2;
  const bac = 10 ** Math.floor(Math.log10(lonNhat));
  const buoc = BUOC_TRON.find((b) => b * bac >= lonNhat) ?? 10;
  return Math.max(2, buoc * bac);
}
