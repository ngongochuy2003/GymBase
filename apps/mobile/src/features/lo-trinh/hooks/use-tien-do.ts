import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { loTrinhApi, thanhNguoi, type LocLichSu, type TienDoDto } from '../api/lo-trinh-api';
import type { QuyenXemAnh, TienDoLoTrinh } from '../types';
import { khuTrung } from '../utils/khu-trung';
import { gioVietNam } from '../utils/ngay';

function thanhTienDo(dto: TienDoDto): TienDoLoTrinh {
  // Biểu đồ và lịch sử cân gọi tên mỗi lần cân bằng tuần và thứ tự trong tuần.
  const lanTrongTuan = new Map<number, number>();
  const mucTieu = dto.can_nang_muc_tieu;
  const nhanXet = dto.nhan_xet_moi_nhat;
  return {
    ten: dto.ten_lo_trinh,
    ngayKetThuc: dto.ngay_ket_thuc,
    maMucTieu: dto.muc_tieu ?? undefined,
    mucTieu: mucTieu ? { tu: mucTieu.bat_dau, den: mucTieu.muc_tieu, donVi: 'kg' } : undefined,
    canNang: dto.can_nang.map((c) => {
      const lan = (lanTrongTuan.get(c.tuan) ?? 0) + 1;
      lanTrongTuan.set(c.tuan, lan);
      return { tuan: c.tuan, lan, kg: c.can_nang_kg };
    }),
    buoiTap: { xong: dto.buoi_tap.da_check, tong: dto.buoi_tap.tong },
    buaAn: { xong: dto.bua_an.da_check, tong: dto.bua_an.tong },
    tuanThu: dto.tuan_thu ?? undefined,
    anhMoc: dto.anh.map((a) => ({
      id: a.chi_so_id,
      tuan: a.tuan,
      uri: a.url,
      quyenXem: a.che_do_xem_anh,
    })),
    soAnhAn: dto.so_anh_an,
    danhGia: nhanXet
      ? {
          pt: thanhNguoi(nhanXet.nguoi_danh_gia),
          noiDung: nhanXet.nhan_xet,
          thoiDiem: gioVietNam(nhanXet.ngay_danh_gia),
        }
      : undefined,
  };
}

/** Tiến độ của một thành viên; bỏ trống `hocVienId` là của người đang đăng nhập. `bat` tắt khi chưa biết xem của ai. */
export function useTienDo(loTrinhId: string | undefined, hocVienId?: string, bat = true) {
  const query = useQuery({
    queryKey: ['lo-trinh', 'tien-do', loTrinhId, hocVienId ?? null],
    queryFn: () => loTrinhApi.tienDo(loTrinhId!, hocVienId),
    enabled: bat && Boolean(loTrinhId),
  });
  return {
    du: query.data && thanhTienDo(query.data),
    dangTai: query.isLoading,
    loi: query.error,
    thuLai: () => void query.refetch(),
  };
}

/** Lịch sử check-in tải dần, lọc ở server. */
export function useLichSu(loTrinhId: string | undefined, loc: LocLichSu = {}) {
  const query = useInfiniteQuery({
    queryKey: ['lo-trinh', 'lich-su', loTrinhId, loc],
    queryFn: ({ pageParam }) => loTrinhApi.lichSu(loTrinhId!, loc, pageParam),
    initialPageParam: 1,
    getNextPageParam: (trang) =>
      trang.meta.page < trang.meta.total_page ? trang.meta.page + 1 : undefined,
    enabled: Boolean(loTrinhId),
  });
  return {
    dong: khuTrung(
      query.data?.pages.flatMap((t) => t.data) ?? [],
      (d) => `${d.lich_nhiem_vu_id}-${d.hoc_vien.tai_khoan_id}`,
    ),
    /** `undefined` khi chưa tải được. */
    soLuong: query.data?.pages.at(-1)?.so_luong,
    coDuLieu: Boolean(query.data),
    dangTai: query.isLoading,
    loi: query.error,
    thuLai: () => void query.refetch(),
    conTrangSau: query.hasNextPage,
    dangTaiThem: query.isFetchingNextPage,
    taiThem: () => void query.fetchNextPage(),
  };
}

/** Chủ ảnh đổi ai xem được một ảnh cơ thể đã lưu (adr.md, N74). */
export function useDoiCheDoXem() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, cheDo }: { id: string; cheDo: QuyenXemAnh }) =>
      loTrinhApi.doiCheDoXem(id, cheDo),
    // Chờ tải lại xong mới hết `isPending`, để nhãn không nháy về chế độ cũ.
    onSettled: () => client.invalidateQueries({ queryKey: ['lo-trinh'] }),
  });
}
