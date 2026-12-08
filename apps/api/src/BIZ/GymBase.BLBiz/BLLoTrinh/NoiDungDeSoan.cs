using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>Dựng các dòng lịch thành nội dung form soạn lộ trình, dùng cho sửa kế hoạch và nhập từ lộ trình cũ.</summary>
internal sealed record NoiDungDeSoan(
    IReadOnlyList<BuaAnBanSuaDto> BuaAn,
    IReadOnlyList<TuanTapBanSuaDto> LichTap,
    int? CanNangMoiTuan,
    int? AnhMoiMayTuan)
{
    /// <summary>Id ảnh món ăn và ảnh bài tập của các dòng; dòng không có ảnh cho null.</summary>
    public static IEnumerable<Guid?> AnhCua(IEnumerable<lich_nhiem_vu> cacDong) =>
        cacDong.SelectMany(d => d.loai_nhiem_vu switch
        {
            LoaiNhiemVu.bua_an => [LoTrinhService.Doc<ChiTietBuaAn>(d).anh_tep_tin_id],
            LoaiNhiemVu.buoi_tap => LoTrinhService.Doc<ChiTietBuoiTap>(d).bai_tap.Select(b => b.anh_tep_tin_id),
            _ => [],
        });

    /// <param name="cacDong">Các dòng đang dùng, mỗi tuần tập và mỗi bữa một bản.</param>
    /// <param name="doiAnh">Id ảnh của dòng sang id ảnh mà form sẽ gửi lại; null là bỏ ảnh.</param>
    /// <param name="url">URL đọc của id ảnh form sẽ gửi lại.</param>
    public static NoiDungDeSoan Dung(
        IEnumerable<lich_nhiem_vu> cacDong, Func<Guid?, Guid?> doiAnh, Func<Guid?, string?> url)
    {
        var dong = cacDong.OrderBy(d => d.gio_du_kien).ThenBy(d => d.Id).ToList();
        var buaAn = dong.Where(d => d.loai_nhiem_vu == LoaiNhiemVu.bua_an)
            .Select(d =>
            {
                var chiTiet = LoTrinhService.Doc<ChiTietBuaAn>(d);
                var anh = doiAnh(chiTiet.anh_tep_tin_id);
                return new BuaAnBanSuaDto(d.tieu_de, LoTrinhService.Gio(d), chiTiet.mo_ta, chiTiet.kcal, anh, url(anh));
            })
            .ToList();
        var lichTap = dong.Where(d => d.loai_nhiem_vu == LoaiNhiemVu.buoi_tap)
            .GroupBy(d => d.tuan ?? 1)
            .OrderBy(t => t.Key)
            .Select(t => new TuanTapBanSuaDto(t.Key, t
                .SelectMany(d => d.cac_thu_trong_tuan.Select(thu => (Thu: thu, Dong: d)))
                .OrderBy(b => b.Thu)
                .Select(b =>
                {
                    var chiTiet = LoTrinhService.Doc<ChiTietBuoiTap>(b.Dong);
                    return new BuoiTapBanSuaDto(
                        b.Thu,
                        b.Dong.tieu_de,
                        LoTrinhService.Gio(b.Dong),
                        chiTiet.nhom_co,
                        chiTiet.thoi_luong_phut,
                        chiTiet.bai_tap
                            .Select(x =>
                            {
                                var anh = doiAnh(x.anh_tep_tin_id);
                                return new BaiTapBanSuaDto(x.ten, x.so_set, x.so_lan, x.link, anh, url(anh));
                            })
                            .ToList());
                })
                .ToList()))
            .ToList();
        return new NoiDungDeSoan(
            buaAn,
            lichTap,
            dong.FirstOrDefault(d => d.loai_nhiem_vu == LoaiNhiemVu.can_nang)?.cac_thu_trong_tuan.Count,
            dong.FirstOrDefault(d => d.loai_nhiem_vu == LoaiNhiemVu.anh_co_the)?.chu_ky_tuan);
    }
}
