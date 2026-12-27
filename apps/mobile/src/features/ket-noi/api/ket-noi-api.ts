import { getMobClient } from '@/core/api/mobile-client';
import type {
  NguoiDaChan,
  NguoiKetNoi,
  TongQuanKetNoi,
  TrangThaiKetNoi,
  VaiTroKetNoiFilter,
} from '../types';

export type DanhSachKetNoiParams = {
  taiKhoanId?: string;
  vaiTro?: VaiTroKetNoiFilter;
  search?: string;
};

function buildQueryParams(params?: DanhSachKetNoiParams) {
  return {
    tai_khoan_id: params?.taiKhoanId,
    vai_tro: params?.vaiTro && params.vaiTro !== 'tat_ca' ? params.vaiTro : undefined,
    search: params?.search?.trim() || undefined,
  };
}

export const ketNoiApi = {
  async layTongQuan(taiKhoanId?: string): Promise<TongQuanKetNoi> {
    const { data } = await getMobClient().get<TongQuanKetNoi>('/ket-noi/tong-quan', {
      params: { tai_khoan_id: taiKhoanId },
    });
    return data;
  },

  async layTrangThai(taiKhoanId: string): Promise<TrangThaiKetNoi> {
    const { data } = await getMobClient().get<TrangThaiKetNoi>(
      `/ket-noi/trang-thai/${taiKhoanId}`,
    );
    return data;
  },

  async layBanBe(params?: DanhSachKetNoiParams): Promise<NguoiKetNoi[]> {
    const { data } = await getMobClient().get<NguoiKetNoi[]>('/ket-noi/ban-be', {
      params: buildQueryParams(params),
    });
    return data;
  },

  async layDangTheoDoi(params?: DanhSachKetNoiParams): Promise<NguoiKetNoi[]> {
    const { data } = await getMobClient().get<NguoiKetNoi[]>('/ket-noi/dang-theo-doi', {
      params: buildQueryParams(params),
    });
    return data;
  },

  async layNguoiTheoDoi(params?: DanhSachKetNoiParams): Promise<NguoiKetNoi[]> {
    const { data } = await getMobClient().get<NguoiKetNoi[]>('/ket-noi/nguoi-theo-doi', {
      params: buildQueryParams(params),
    });
    return data;
  },

  async guiLoiMoiKetBan(nguoiNhanId: string): Promise<TrangThaiKetNoi> {
    const { data } = await getMobClient().post<TrangThaiKetNoi>(
      `/ket-noi/ket-ban/${nguoiNhanId}`,
    );
    return data;
  },

  async chapNhanLoiMoi(loiMoiId: string): Promise<TrangThaiKetNoi> {
    const { data } = await getMobClient().post<TrangThaiKetNoi>(
      `/ket-noi/loi-moi/${loiMoiId}/chap-nhan`,
    );
    return data;
  },

  async tuChoiLoiMoi(loiMoiId: string): Promise<TrangThaiKetNoi> {
    const { data } = await getMobClient().post<TrangThaiKetNoi>(
      `/ket-noi/loi-moi/${loiMoiId}/tu-choi`,
    );
    return data;
  },

  async huyLoiMoi(loiMoiId: string): Promise<TrangThaiKetNoi> {
    const { data } = await getMobClient().delete<TrangThaiKetNoi>(
      `/ket-noi/loi-moi/${loiMoiId}`,
    );
    return data;
  },

  async huyKetBan(doiPhuongId: string): Promise<TrangThaiKetNoi> {
    const { data } = await getMobClient().delete<TrangThaiKetNoi>(
      `/ket-noi/ban-be/${doiPhuongId}`,
    );
    return data;
  },

  async theoDoi(mucTieuId: string): Promise<TrangThaiKetNoi> {
    const { data } = await getMobClient().post<TrangThaiKetNoi>(
      `/ket-noi/theo-doi/${mucTieuId}`,
    );
    return data;
  },

  async boTheoDoi(mucTieuId: string): Promise<TrangThaiKetNoi> {
    const { data } = await getMobClient().delete<TrangThaiKetNoi>(
      `/ket-noi/theo-doi/${mucTieuId}`,
    );
    return data;
  },

  async layDaChan(): Promise<NguoiDaChan[]> {
    const { data } = await getMobClient().get<NguoiDaChan[]>('/ket-noi/chan');
    return data;
  },

  async chanTaiKhoan(mucTieuId: string): Promise<TrangThaiKetNoi> {
    const { data } = await getMobClient().post<TrangThaiKetNoi>(
      `/ket-noi/chan/${mucTieuId}`,
    );
    return data;
  },

  async boChanTaiKhoan(mucTieuId: string): Promise<TrangThaiKetNoi> {
    const { data } = await getMobClient().delete<TrangThaiKetNoi>(
      `/ket-noi/chan/${mucTieuId}`,
    );
    return data;
  },
};
