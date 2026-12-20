using System.Globalization;
using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.BLBiz.BLLoTrinh;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLLichTap;

/// <summary>
/// Lịch tập của PT: gộp buổi tập của mọi lộ trình PT quản lý (kể cả lộ trình đã đóng, để xem lại quá khứ) thành danh sách
/// theo ngày. Mỗi buổi tính bằng <see cref="LichNhiemVuCalculator"/> nên luôn khớp với kế hoạch của lộ trình.
/// </summary>
public sealed class LichTapService(
    ILoTrinhRepository loTrinhs,
    NguoiLoTrinhService nguoiLoTrinh,
    ICurrentUser currentUser,
    TimeProvider timeProvider)
{
    internal const int SoNgayToiDa = 42;

    private const int ThoiLuongMacDinhPhut = 60;
    private const int PhutCuaNgay = 24 * 60;

    /// <summary>
    /// Buổi tập của PT từ <paramref name="tu"/> đến <paramref name="den"/> (<c>yyyy-MM-dd</c>, gồm cả hai đầu, tối đa
    /// <see cref="SoNgayToiDa"/> ngày). Lộ trình đóng sớm chỉ tính đến hết ngày đóng.
    /// </summary>
    /// <exception cref="ValidationFailedException">Ngày sai dạng, đảo ngược hoặc quá dài.</exception>
    public async Task<LichTapDto> BLXemLichTapAsync(string? tu, string? den, CancellationToken cancellationToken)
    {
        var taiKhoanId = currentUser.UserId ?? throw new UnauthorizedException();
        var (dau, cuoi) = DocKhoang(tu, den);

        var cuaToi = (await loTrinhs.DLFindByNguoiTaoAsync(taiKhoanId, null, dau, cuoi, cancellationToken))
            .Where(l => l.pt_id == taiKhoanId)
            .ToList();
        if (cuaToi.Count == 0)
        {
            return new LichTapDto([]);
        }

        var ids = cuaToi.Select(l => l.Id).ToList();
        var dong = (await loTrinhs.DLFindLichAsync(ids, cancellationToken)).ToLookup(d => d.lo_trinh_id);
        var thanhVien = (await loTrinhs.DLFindThanhVienAsync(ids, cancellationToken))
            .Where(LoTrinhService.ConTrongLoTrinh)
            .ToLookup(t => t.lo_trinh_id);
        var nguoi = await nguoiLoTrinh.BLLayNguoiAsync(
            taiKhoanId, thanhVien.SelectMany(g => g).Select(t => t.hoc_vien_id), cancellationToken);

        var bayGio = timeProvider.GetUtcNow();
        // Cả lộ trình chung một danh sách buổi, không phụ thuộc ai vào lúc nào.
        var chung = new HoatDongThanhVien(DateTime.MinValue, null, [], []);
        var buoi = new List<BuoiLichTapDto>();
        foreach (var loTrinh in cuaToi)
        {
            // Bộ tính nhiệm vụ cắt cả ngày đóng vì ngày đó chưa hết lúc đóng; lịch tập thì hiện đến hết ngày đóng nên tự cắt theo ngày.
            var lich = LoTrinhService.Lich(loTrinh, dong[loTrinh.Id].ToList()) with { ngay_dong = null };
            var ngayCuoi = loTrinh.ngay_dong is { } dongLuc
                ? DateOnly.FromDayNumber(Math.Min(cuoi.DayNumber, LichNhiemVuCalculator.BLNgayVietNam(dongLuc).DayNumber))
                : cuoi;
            var hocVien = thanhVien[loTrinh.Id].Select(t => nguoi[t.hoc_vien_id]).ToList();
            for (var ngay = dau; ngay <= ngayCuoi; ngay = ngay.AddDays(1))
            {
                foreach (var nhiemVu in LichNhiemVuCalculator.BLTinhNhiemVu(lich, chung, ngay, bayGio)
                    .Where(n => n.dong_lich.loai_nhiem_vu == LoaiNhiemVu.buoi_tap))
                {
                    buoi.Add(DungBuoi(loTrinh, nhiemVu.dong_lich, ngay, hocVien));
                }
            }
        }

        return new LichTapDto(
            buoi.OrderBy(b => b.ngay).ThenBy(b => b.gio_bat_dau, StringComparer.Ordinal)
                .ThenBy(b => b.ten_lo_trinh, StringComparer.Ordinal).ThenBy(b => b.dong_id).ToList());
    }

    private static BuoiLichTapDto DungBuoi(
        lo_trinh loTrinh, lich_nhiem_vu dong, DateOnly ngay, IReadOnlyList<NguoiDto> hocVien)
    {
        var chiTiet = LoTrinhService.Doc<ChiTietBuoiTap>(dong);
        var thoiLuong = chiTiet.thoi_luong_phut is > 0 ? chiTiet.thoi_luong_phut.Value : ThoiLuongMacDinhPhut;
        var batDau = (int)dong.gio_du_kien.ToTimeSpan().TotalMinutes;
        var ketThuc = Math.Min(batDau + thoiLuong, PhutCuaNgay);
        return new BuoiLichTapDto(
            ngay,
            loTrinh.Id,
            dong.Id,
            loTrinh.ten_lo_trinh,
            loTrinh.loai_lo_trinh.ToString(),
            loTrinh.trang_thai.ToString(),
            dong.tieu_de,
            chiTiet.nhom_co,
            Gio(batDau),
            Gio(ketThuc),
            thoiLuong,
            hocVien);
    }

    private static string Gio(int phut) => string.Create(CultureInfo.InvariantCulture, $"{phut / 60:00}:{phut % 60:00}");

    private static (DateOnly Dau, DateOnly Cuoi) DocKhoang(string? tu, string? den)
    {
        var dau = DocNgay(tu, "tu");
        var cuoi = DocNgay(den, "den");
        if (cuoi < dau)
        {
            throw new ValidationFailedException("den", "Ngày kết thúc không được trước ngày bắt đầu.");
        }

        if (cuoi.DayNumber - dau.DayNumber + 1 > SoNgayToiDa)
        {
            throw new ValidationFailedException("den", $"Chỉ xem tối đa {SoNgayToiDa} ngày một lần.");
        }

        return (dau, cuoi);
    }

    private static DateOnly DocNgay(string? giaTri, string truong) =>
        DateOnly.TryParseExact(giaTri, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var ngay)
            ? ngay
            : throw new ValidationFailedException(truong, "Ngày dạng yyyy-MM-dd.");
}
