import type { NguoiDungNgan } from '@/core/nguoi-dung';

export type DoiTuongBiBaoCao = {
  /** `false` khi nội dung đã bị xóa hẳn. */
  ton_tai: boolean;
  dang_hien: boolean;
  noi_dung: string | null;
  chu_so_huu: NguoiDungNgan | null;
  bai_viet_id: string | null;
  tep_tin_ids: string[];
};

export type BaoCao = {
  id: string;
  loai_doi_tuong: string;
  doi_tuong_id: string;
  ly_do: string;
  mo_ta: string | null;
  trang_thai: string;
  muc_do_nghiem_trong: boolean;
  ghi_chu_xu_ly: string | null;
  ngay_tao: string;
  ngay_xu_ly: string | null;
  nguoi_bao_cao: NguoiDungNgan | null;
  nguoi_xu_ly: NguoiDungNgan | null;
  doi_tuong: DoiTuongBiBaoCao;
  /** Nội dung tại lúc gửi báo cáo; null với báo cáo cũ hoặc đối tượng không đọc được. */
  ban_chup: { noi_dung: string | null; tep_tin_ids: string[] } | null;
  bien_phap: string | null;
};

export type XuLyBaoCaoInput = {
  id: string;
  trang_thai: 'dang_xu_ly' | 'da_giai_quyet' | 'bo_qua';
  ghi_chu_xu_ly?: string;
  /** Ẩn luôn nội dung bị báo cáo; chỉ dùng được với bài viết và bình luận. */
  an_khan_cap?: boolean;
};
