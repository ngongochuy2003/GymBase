/** `ViecChoDto`: số việc đang chờ Admin xử lý. `kiem_duyet` gồm cả tệp đang có khiếu nại. */
export type ViecCho = {
  pt_cho_duyet: number;
  kiem_duyet: number;
  bao_cao: number;
  bao_cao_nghiem_trong: number;
  khieu_nai: number;
  tong: number;
};
