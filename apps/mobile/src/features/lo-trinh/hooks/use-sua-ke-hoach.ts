import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { uploadMultipartFile } from '@/shared/file/file-uploader';
import { loTrinhApi, type BanSuaDto, type SuaLoTrinhDto } from '../api/lo-trinh-api';
import type { MucTheoDoi } from '../components/form/theo-doi-dinh-ky';
import type { BuaAnKeHoach, BuoiTapTuan, LichTapTheoTuan } from '../types';
import { anhCanTaiLen, keHoachGuiDi } from '../utils/tao-yeu-cau';

/** Form PT-06 lúc mở. Ảnh đã có hiện bằng URL; `idTheoAnh` giữ `file_id` của chúng để gửi lại mà không tải lại. */
export interface FormSua {
  ten: string;
  mucTieu: string | null;
  ghiChu: string;
  anhBia?: string;
  buaAn: BuaAnKeHoach[];
  lichTap: LichTapTheoTuan;
  canNang: MucTheoDoi;
  anhCoThe: MucTheoDoi;
  idTheoAnh: Map<string, string>;
  chiDoc: Pick<
    BanSuaDto,
    | 'loai_lo_trinh'
    | 'ngay_bat_dau'
    | 'ngay_ket_thuc'
    | 'so_tuan'
    | 'ap_dung_tu'
    | 'tu_tuan'
    | 'phien_ban'
  >;
}

function thanhFormSua(dto: BanSuaDto): FormSua {
  const idTheoAnh = new Map<string, string>();
  const anh = (id: string | null, url: string | null) => {
    if (!id || !url) return undefined;
    idTheoAnh.set(url, id);
    return url;
  };
  // Mỗi tuần là một bản độc lập (N51); tuần đã qua không sửa được nên để trống và không gửi đi.
  const tuan = (so: number): BuoiTapTuan[] =>
    (so < dto.tu_tuan ? [] : (dto.lich_tap.find((t) => t.tuan === so)?.buoi ?? [])).map((b) => ({
      thu: b.thu,
      ten: b.ten,
      gio: b.gio,
      nhomCo: b.nhom_co ?? undefined,
      thoiLuongPhut: b.thoi_luong_phut ?? undefined,
      baiTap: b.bai_tap.map((x, i) => ({
        id: `bt-${so}-${b.thu}-${i}`,
        ten: x.ten,
        soSet: x.so_set,
        soLan: x.so_lan ?? '',
        link: x.link ?? undefined,
        anh: anh(x.anh_tep_tin_id, x.anh_url),
      })),
    }));
  return {
    ten: dto.ten_lo_trinh,
    mucTieu: dto.muc_tieu,
    ghiChu: dto.mo_ta ?? '',
    anhBia: anh(dto.anh_bia_tep_tin_id, dto.anh_bia_url),
    buaAn: dto.bua_an.map((b, i) => ({
      id: `bua-${i}`,
      ten: b.ten,
      gio: b.gio,
      bat: true,
      moTa: b.mo_ta ?? undefined,
      kcal: b.kcal ?? undefined,
      anh: anh(b.anh_tep_tin_id, b.anh_url),
    })),
    lichTap: {
      chung: tuan(1),
      rieng: Object.fromEntries(
        Array.from({ length: dto.so_tuan - 1 }, (_, i) => [i + 2, tuan(i + 2)]),
      ),
    },
    canNang: { bat: dto.can_nang_moi_tuan !== null, tanSuat: String(dto.can_nang_moi_tuan ?? 2) },
    anhCoThe: { bat: dto.anh_moi_may_tuan !== null, tanSuat: String(dto.anh_moi_may_tuan ?? 2) },
    idTheoAnh,
    chiDoc: dto,
  };
}

/**
 * Dữ liệu nạp PT-06, đọc một lần mỗi lần mở. Khóa không nằm dưới ['lo-trinh'] để làm mới danh sách không nạp đè lên form
 * đang sửa.
 */
export function useBanSua(id: string | undefined) {
  return useQuery({
    queryKey: ['lo-trinh-sua', id],
    queryFn: async () => thanhFormSua(await loTrinhApi.banSua(id!)),
    enabled: Boolean(id),
    gcTime: 0,
    staleTime: Infinity,
    refetchOnReconnect: false,
  });
}

export type YeuCauSua = Omit<SuaLoTrinhDto, 'bua_an' | 'lich_tap' | 'anh_bia_tep_tin_id'> & {
  buaAn: readonly BuaAnKeHoach[];
  lichTap: LichTapTheoTuan;
  soTuan: number;
  anhBia?: string;
};

/** Tải ảnh mới lên rồi ghi bản sửa; xong thì tải lại mọi dữ liệu lộ trình. */
export function useSuaLoTrinh(id: string, idTheoAnh: Map<string, string>) {
  const client = useQueryClient();
  return useMutation({
    mutationFn: async ({ buaAn, lichTap, soTuan, anhBia, ...thongTin }: YeuCauSua) => {
      const cacAnh = anhCanTaiLen(buaAn, lichTap, soTuan);
      if (anhBia) cacAnh.push(anhBia);
      const vuaTai: string[] = [];
      try {
        for (const anh of cacAnh) {
          if (idTheoAnh.has(anh)) continue;
          idTheoAnh.set(anh, (await uploadMultipartFile(anh, 'lo_trinh')).file_id);
          vuaTai.push(anh);
        }
        await loTrinhApi.sua(id, {
          ...thongTin,
          anh_bia_tep_tin_id: anhBia ? idTheoAnh.get(anhBia) : undefined,
          ...keHoachGuiDi(buaAn, lichTap, soTuan, idTheoAnh),
        });
      } catch (loi) {
        // Server gắn ảnh trước khi ghi nên sau lỗi, file vừa tải có thể không dùng lại được: lần sau tải lại.
        vuaTai.forEach((anh) => idTheoAnh.delete(anh));
        throw loi;
      }
    },
    onSuccess: () => client.invalidateQueries({ queryKey: ['lo-trinh'] }),
  });
}
