import { getMobClient } from '@/core/api/mobile-client';
import type {
  CuocTroChuyen,
  GuiTinNhanInput,
  KetQuaTaiBu,
  NhomHoiThoai,
  ThanhVienNhom,
  TinNhan,
} from '../types';
import { SO_HOI_THOAI_MOT_TRANG } from '../logic/dong-bo-tin';

export const tinNhanApi = {
  /** Một trang hộp thư, mới cập nhật trước; `sau` là hội thoại cuối của trang trước. */
  async layDanhSachHoiThoai(nhom?: NhomHoiThoai, sau?: CuocTroChuyen): Promise<CuocTroChuyen[]> {
    const { data } = await getMobClient().get<CuocTroChuyen[]>('/tin-nhan/hoi-thoai', {
      params: { nhom, limit: SO_HOI_THOAI_MOT_TRANG, truoc_ngay: sau?.ngay_cap_nhat, truoc_id: sau?.id },
    });
    // Trang rỗng thay cho thân trống: phân trang đọc độ dài của từng trang.
    return data ?? [];
  },

  async layHoiThoai(id: string): Promise<CuocTroChuyen> {
    const { data } = await getMobClient().get<CuocTroChuyen>(`/tin-nhan/hoi-thoai/${id}`);
    return data;
  },

  /** Nhóm chat của một lộ trình nhóm; 404 khi lộ trình chưa có nhóm. */
  async layNhomChatCuaLoTrinh(loTrinhId: string): Promise<CuocTroChuyen> {
    const { data } = await getMobClient().get<CuocTroChuyen>(
      `/tin-nhan/hoi-thoai/lo-trinh/${loTrinhId}`,
    );
    return data;
  },

  /** Tên và ảnh của một người, lấy từ hồ sơ công khai. */
  async layNguoiSapNhan(
    taiKhoanId: string,
  ): Promise<{ ten_hien_thi: string; anh_dai_dien_tep_tin_id: string | null }> {
    const { data } = await getMobClient().get<{
      ten_hien_thi: string;
      anh_dai_dien_tep_tin_id: string | null;
    }>(`/ho-so/${taiKhoanId}`);
    return data;
  },

  async moHoiThoai(nguoiNhanId: string): Promise<CuocTroChuyen> {
    const { data } = await getMobClient().post<CuocTroChuyen>(
      `/tin-nhan/hoi-thoai/mo/${nguoiNhanId}`,
    );
    return data;
  },

  /** Lịch sử theo số thứ tự: `truocThuTu` rỗng là trang mới nhất; kết quả tăng dần. */
  async layTinNhan(cuocTroChuyenId: string, limit = 30, truocThuTu?: number): Promise<TinNhan[]> {
    const { data } = await getMobClient().get<TinNhan[]>(
      `/tin-nhan/hoi-thoai/${cuocTroChuyenId}/tin-nhan`,
      { params: { limit, truoc_thu_tu: truocThuTu } },
    );
    return data;
  },

  /** Các tin đổi sau số thay đổi `sau` (tin mới, thu hồi), tăng dần theo số thay đổi. */
  async taiBu(cuocTroChuyenId: string, sau: number, gioiHan = 100): Promise<KetQuaTaiBu> {
    const { data } = await getMobClient().get<KetQuaTaiBu>(
      `/tin-nhan/hoi-thoai/${cuocTroChuyenId}/thay-doi`,
      { params: { sau, gioi_han: gioiHan } },
    );
    return data;
  },

  /** Ảnh và video của hội thoại, mới nhất trước; `truocThuTu` là mốc phân trang (lấy các tệp cũ hơn). */
  async layTepTin(cuocTroChuyenId: string, limit = 30, truocThuTu?: number): Promise<TinNhan[]> {
    const { data } = await getMobClient().get<TinNhan[]>(
      `/tin-nhan/hoi-thoai/${cuocTroChuyenId}/tep-tin`,
      { params: { limit, truoc_thu_tu: truocThuTu } },
    );
    return data;
  },

  async thuHoi(tinNhanId: string): Promise<TinNhan> {
    const { data } = await getMobClient().post<TinNhan>(`/tin-nhan/${tinNhanId}/thu-hoi`);
    return data;
  },

  /** `camXuc` null là bỏ cảm xúc đã thả. */
  async thaCamXuc(tinNhanId: string, camXuc: string | null): Promise<TinNhan> {
    const { data } = await getMobClient().post<TinNhan>(`/tin-nhan/${tinNhanId}/cam-xuc`, {
      cam_xuc: camXuc,
    });
    return data;
  },

  async guiTinNhan(input: GuiTinNhanInput): Promise<TinNhan> {
    const { data } = await getMobClient().post<TinNhan>('/tin-nhan/gui', input);
    return data;
  },

  async chapNhanHoiThoai(id: string): Promise<CuocTroChuyen> {
    const { data } = await getMobClient().post<CuocTroChuyen>(
      `/tin-nhan/hoi-thoai/${id}/chap-nhan`,
    );
    return data;
  },

  async tuChoiHoiThoai(id: string): Promise<CuocTroChuyen> {
    const { data } = await getMobClient().post<CuocTroChuyen>(
      `/tin-nhan/hoi-thoai/${id}/tu-choi`,
    );
    return data;
  },

  /** Thành viên Nhóm chat kèm mốc đã xem của từng người. */
  async layThanhVienNhom(id: string): Promise<ThanhVienNhom[]> {
    const { data } = await getMobClient().get<ThanhVienNhom[]>(`/tin-nhan/hoi-thoai/${id}/thanh-vien`);
    return data;
  },

  async datTatThongBao(id: string, tat: boolean): Promise<void> {
    await getMobClient().post(`/tin-nhan/hoi-thoai/${id}/${tat ? 'tat-thong-bao' : 'bat-thong-bao'}`);
  },

  async danhDauDaDoc(id: string): Promise<void> {
    await getMobClient().post(`/tin-nhan/hoi-thoai/${id}/da-doc`);
  },
};
