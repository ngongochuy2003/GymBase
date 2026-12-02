import { ApiError } from '@/core/api/api-error';
import { getMobClient } from '@/core/api/mobile-client';
import type {
  HoatDongDto,
  KeHoachDto,
  LoTrinhChiTietDto,
  NhiemVuDto,
  TienDoDto,
  TrangChoDuyetDto,
} from '@/features/lo-trinh/api/lo-trinh-api';
import { taoChiTietQuanLyMau, taoDuLieuMau } from '@/features/lo-trinh/data/seed';
import { buoiTapCuaTuan } from '@/features/lo-trinh/utils/lich-tap';
import { homNayVietNam } from '@/features/lo-trinh/utils/ngay';

/** Hàng chờ duyệt của một lộ trình mẫu; lộ trình đã đóng thì không còn bản nào để duyệt. */
function hangChoMau(loTrinhId: string, homNay: Date): TrangChoDuyetDto {
  const lo = taoDuLieuMau(homNay).quanLy.find((l) => l.id === loTrinhId);
  const cho =
    lo?.trangThai === 'dang_hoat_dong'
      ? taoChiTietQuanLyMau(lo, homNay).checkIn.filter((c) => c.trangThai === 'cho_duyet')
      : [];
  return {
    data: cho.map((c) => ({
      id: c.id,
      lo_trinh_id: loTrinhId,
      ten_lo_trinh: lo!.ten,
      hoc_vien: { tai_khoan_id: c.hocVien.id, ten_hien_thi: c.hocVien.ten, anh_dai_dien_url: null },
      loai: c.loai,
      tieu_de: c.tieuDe,
      ngay: homNayVietNam(),
      gui_luc: new Date().toISOString(),
      ket_qua: c.loai === 'bua_an' ? 'da_an' : 'da_tap',
      phien_ban: c.phienBan,
      ghi_chu: null,
      anh: [],
    })),
    meta: { page: 1, page_size: 20, total: cho.length, total_page: cho.length > 0 ? 1 : 0 },
  };
}

/**
 * HTTP giả cho đầu màn và kế hoạch của PT-03, dựng từ dữ liệu mẫu theo id (`ql-*`); id khác trả 404. Tiến độ và lịch
 * sử để trống.
 */
export function gaLapChiTietLoTrinh() {
  const homNay = new Date();
  return jest.spyOn(getMobClient(), 'get').mockImplementation(async (url, cauHinh) => {
    if (url === '/check-in/cho-duyet') {
      return { data: hangChoMau((cauHinh?.params as { lo_trinh_id: string }).lo_trinh_id, homNay) };
    }
    const [, , id, duoi] = url.split('/');
    if (duoi === 'lich-su-check-in') {
      return {
        data: {
          data: [],
          meta: { page: 1, page_size: 20, total: 0, total_page: 0 },
          so_luong: { cho_kiem_tra: 0, dat: 0, can_dieu_chinh: 0, bo_lo: 0 },
        },
      };
    }
    if (duoi === 'tien-do') {
      const tienDo: TienDoDto = {
        ten_lo_trinh: 'Lộ trình mẫu',
        ngay_ket_thuc: homNayVietNam(),
        muc_tieu: null,
        can_nang_muc_tieu: null,
        can_nang: [],
        buoi_tap: { da_check: 0, tong: 0 },
        bua_an: { da_check: 0, tong: 0 },
        tuan_thu: null,
        anh: [],
        so_anh_an: 0,
        nhan_xet_moi_nhat: null,
      };
      return { data: tienDo };
    }
    const lo = taoDuLieuMau(homNay).quanLy.find((l) => l.id === id);
    if (!url.startsWith('/lo-trinh/') || !lo) {
      throw new ApiError('Không tìm thấy dữ liệu.', 404);
    }
    const mau = taoChiTietQuanLyMau(lo, homNay);
    if (duoi === 'hoat-dong') {
      const data: HoatDongDto[] = mau.hoatDong.map((h) => ({
        id: h.id,
        loai: 'check_in',
        luc: new Date().toISOString(),
        nguoi: { tai_khoan_id: h.nguoi.id, ten_hien_thi: h.nguoi.ten, anh_dai_dien_url: null },
        noi_dung: h.noiDung,
      }));
      return {
        data: {
          data,
          meta: { page: 1, page_size: 10, total: data.length, total_page: data.length > 0 ? 1 : 0 },
        },
      };
    }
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
