import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSession } from '@/core/auth/session';
import { loTrinhApi, type NhapDto } from '../api/lo-trinh-api';
import {
  datAnhTrongNhap,
  boAnhChuaVaoNhap,
  idCacAnh,
  napAnhCuaNhap,
  taiAnhConThieu,
} from '../data/anh-da-tai';
import {
  danhDauDaLuuNhap,
  datKeHoach,
  datLaiBanNhap,
  nhanKho,
} from '../data/ban-nhap-lo-trinh-store';
import { doiAnh, moiAnh, type FormNhap } from '../utils/nhap';

// Không nằm dưới khóa ['lo-trinh']: làm mới danh sách lộ trình không được nạp đè lên form đang mở.
const KHOA = ['lo-trinh-nhap'];

/** Nạp kế hoạch và ảnh của nháp vào kho dùng chung, trả form với ảnh là URL xem được. */
// TODO(FILE): URL ảnh của nháp có hạn; để form mở lâu thì ảnh chưa vào cache không hiện (file_id gửi đi vẫn đúng).
function napNhap({ du_lieu, anh }: NhapDto, nguoiDungId: string | null): FormNhap | null {
  nhanKho(nguoiDungId, du_lieu !== null);
  if (!du_lieu) return null;
  napAnhCuaNhap(anh);
  const url = new Map(anh.map((a) => [a.tep_tin_id, a.url]));
  const keHoach = doiAnh(du_lieu.buaAn, du_lieu.lichTap, (id) => url.get(id));
  datKeHoach(keHoach);
  const anhBia = du_lieu.anhBia ? url.get(du_lieu.anhBia) : undefined;
  return { ...du_lieu, ...keHoach, anhBia };
}

/** Nháp lúc mở form, đọc một lần mỗi lần mở. `data` null là chưa có nháp. */
export function useNhapLoTrinh() {
  const nguoiDungId = useSession().user?.id ?? null;
  return useQuery({
    queryKey: KHOA,
    queryFn: async () => napNhap(await loTrinhApi.nhap(), nguoiDungId),
    gcTime: 0,
    staleTime: Infinity,
    refetchOnReconnect: false,
  });
}

/** Tải ảnh chưa có trên server rồi ghi đè nháp. Trả thời điểm lưu. */
export function useLuuNhap() {
  return useMutation({
    mutationFn: async (form: FormNhap) => {
      const cacAnh = moiAnh(form);
      await taiAnhConThieu(cacAnh);
      const keHoach = doiAnh(form.buaAn, form.lichTap, (a) => idCacAnh.get(a));
      try {
        await loTrinhApi.luuNhap({
          du_lieu: {
            ...form,
            ...keHoach,
            anhBia: form.anhBia ? idCacAnh.get(form.anhBia) : undefined,
          },
          anh_tep_tin_ids: cacAnh.map((a) => idCacAnh.get(a)!),
        });
      } catch (loi) {
        boAnhChuaVaoNhap();
        throw loi;
      }
      datAnhTrongNhap(cacAnh);
      danhDauDaLuuNhap();
      return new Date();
    },
  });
}

/** Xóa nháp trên server rồi đưa kế hoạch về trống. */
export function useXoaNhap() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: () => loTrinhApi.xoaNhap(),
    onSuccess: () => {
      datLaiBanNhap();
      client.setQueryData(KHOA, null);
    },
  });
}
