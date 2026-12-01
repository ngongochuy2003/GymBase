import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import type {
  KeHoachDto,
  LoTrinhChiTietDto,
  NhiemVuDto,
} from '@/features/lo-trinh/api/lo-trinh-api';
import { taoChiTietQuanLyMau, taoDuLieuMau } from '@/features/lo-trinh/data/seed';
import { buoiTapCuaTuan } from '@/features/lo-trinh/utils/lich-tap';
import { homNayVietNam } from '@/features/lo-trinh/utils/ngay';

/**
 * HTTP giả cho đầu màn và kế hoạch của PT-03, dựng từ dữ liệu mẫu theo id (`ql-*`); id khác trả 404. Dùng cho test các tab
 * chưa có API.
 */
export function gaLapChiTietLoTrinh() {
  const homNay = new Date();
  return jest.spyOn(getMobClient(), 'get').mockImplementation(async (url) => {
    const [, , id, duoi] = url.split('/');
    const lo = taoDuLieuMau(homNay).quanLy.find((l) => l.id === id);
    if (!url.startsWith('/lo-trinh/') || !lo) {
      throw new ApiError('Không tìm thấy dữ liệu.', 404);
    }
    const mau = taoChiTietQuanLyMau(lo, homNay);
    if (duoi === 'nhiem-vu') {
      const dangThamGia = mau.thanhVien.filter((t) => t.thamGia === 'tham_gia').map((t) => t.id);
      const nhiemVu: NhiemVuDto[] = mau.nhiemVuHomNay
        // API chỉ trả việc của hôm nay.
        .filter((nv) => nv.moc !== 'ngay_mai')
        .map((nv) => ({
          id: nv.id,
          loai: nv.loai,
          tieu_de: nv.loai === 'buoi_tap' ? nv.moTa : nv.tieuDe,
          gio: nv.gio,
          mo_tu: nv.gio,
          dong_luc: '23:59',
          trang_thai: nv.moc === 'sap_toi' ? 'chua_toi_khung' : 'trong_khung',
          ket_qua: null,
          mo_ta: null,
          kcal: null,
          nhom_co: null,
          thoi_luong_phut: null,
          so_bai_tap: null,
          thanh_vien_ids: dangThamGia,
          da_lam_ids: nv.daCheckIn,
          check_in_id: null,
        }));
      return { data: { cac_ngay: [{ ngay: homNayVietNam(), nhiem_vu: nhiemVu }] } };
    }
    if (duoi === 'ke-hoach') {
      const keHoach: KeHoachDto = {
        bua_an: mau.keHoach.buaAn
          .filter((b) => b.bat)
          .map((b) => ({
            id: b.id,
            ten: b.ten,
            gio: b.gio,
            mo_ta: b.moTa ?? null,
            kcal: b.kcal ?? null,
            anh_url: null,
          })),
        lich_tap: Array.from({ length: lo.tongTuan }, (_, i) => ({
          tuan: i + 1,
          buoi: buoiTapCuaTuan(mau.keHoach.lichTap, i + 1).map((b) => ({
            id: `buoi-${i}-${b.thu}`,
            thu: b.thu,
            ten: b.ten,
            gio: b.gio,
            nhom_co: b.nhomCo ?? null,
            thoi_luong_phut: b.thoiLuongPhut ?? null,
            bai_tap: (b.baiTap ?? []).map((x) => ({
              id: x.id,
              ten: x.ten,
              so_set: x.soSet,
              so_lan: x.soLan,
              link: x.link ?? null,
              anh_url: null,
            })),
          })),
        })),
        can_nang_moi_tuan: 2,
        anh_moi_may_tuan: 2,
      };
      return { data: keHoach };
    }
    const chiTiet: LoTrinhChiTietDto = {
      id: lo.id,
      ten_lo_trinh: lo.ten,
      loai_lo_trinh: lo.loai,
      trang_thai: lo.trangThai,
      tu_tao: false,
      ngay_bat_dau: lo.ngayBatDau,
      ngay_ket_thuc: lo.ngayKetThuc,
      so_tuan: lo.tongTuan,
      tuan_hien_tai: mau.tuanHienTai,
      tien_do: lo.tienDo,
      muc_tieu: null,
      mo_ta: null,
      loi_nhan: null,
      ly_do_dong: lo.lyDoDong ?? null,
      pt: { tai_khoan_id: mau.pt!.id, ten_hien_thi: mau.pt!.ten, anh_dai_dien_url: null },
      thanh_vien: mau.thanhVien.map((t) => ({
        tai_khoan_id: t.id,
        ten_hien_thi: t.ten,
        anh_dai_dien_url: null,
        trang_thai: t.thamGia,
      })),
    };
    return { data: chiTiet };
  });
}
