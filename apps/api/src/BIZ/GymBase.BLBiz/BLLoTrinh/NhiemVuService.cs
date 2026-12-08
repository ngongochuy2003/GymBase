using System.Globalization;
using System.Text.Json;
using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.BLBiz.BLTruyCap;
using GymBase.DLBiz.Contract.DLChiSoCoThe;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLNhatKyHoatDong;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>Nhiệm vụ theo ngày của một lộ trình, tính bằng <see cref="LichNhiemVuCalculator"/>.</summary>
public sealed class NhiemVuService(
    ILoTrinhRepository loTrinhs,
    INhatKyHoatDongRepository nhatKys,
    IChiSoCoTheRepository chiSos,
    TruyCapService truyCap,
    ICurrentUser currentUser,
    TimeProvider timeProvider)
{
    private const int SoNgayToiDa = 31;

    /// <summary>
    /// <paramref name="soNgay"/> ngày (1 đến 31, mặc định 1) từ <paramref name="tuNgay"/> (<c>yyyy-MM-dd</c>, mặc định hôm nay).
    /// </summary>
    /// <exception cref="ForbiddenException">Người gọi không quản lý và không đang tham gia lộ trình.</exception>
    public async Task<NhiemVuDanhSachDto> BLLayNhiemVuAsync(
        Guid loTrinhId, string? tuNgay, int? soNgay, CancellationToken cancellationToken)
    {
        var taiKhoanId = currentUser.UserId ?? throw new UnauthorizedException();
        var bayGio = timeProvider.GetUtcNow();
        var dau = DocNgay(tuNgay) ?? LichNhiemVuCalculator.BLNgayVietNam(bayGio.UtcDateTime);
        var so = soNgay ?? 1;
        if (so is < 1 or > SoNgayToiDa)
        {
            throw new ValidationFailedException("so_ngay", $"Số ngày từ 1 đến {SoNgayToiDa}.");
        }

        var loTrinh = await loTrinhs.DLGetByIdAsync(loTrinhId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lộ trình.");
        var thanhVien = await loTrinhs.DLFindThanhVienAsync([loTrinhId], cancellationToken);
        var cuaToi = thanhVien.FirstOrDefault(
            t => t.hoc_vien_id == taiKhoanId && t.trang_thai == TrangThaiThanhVien.tham_gia);
        var laQuanLy = truyCap.BLLaNguoiQuanLy(loTrinh, taiKhoanId);
        if (cuaToi is null && !laQuanLy)
        {
            throw new ForbiddenException("Bạn không tham gia lộ trình này.");
        }

        // Người quản lý xem trạng thái của cả nhóm; học viên chỉ cần hoạt động của mình.
        var canDoc = laQuanLy
            ? thanhVien.Where(t => t.trang_thai is TrangThaiThanhVien.tham_gia or TrangThaiThanhVien.da_ket_thuc).ToList()
            : [cuaToi!];
        var cacNgay = Enumerable.Range(0, so).Select(dau.AddDays).ToList();
        var hoatDong = await DocHoatDongAsync(canDoc, dau, cacNgay[^1], cancellationToken);
        var lich = LoTrinhService.Lich(loTrinh, await loTrinhs.DLFindLichAsync([loTrinhId], cancellationToken));
        // Cả lộ trình chung một danh sách việc, không phụ thuộc ai vào lúc nào.
        var chung = new HoatDongThanhVien(DateTime.MinValue, null, [], []);

        return new NhiemVuDanhSachDto(cacNgay.Select(ngay =>
        {
            var cuaTungNguoi = canDoc.ToDictionary(
                t => t.hoc_vien_id,
                t => LichNhiemVuCalculator.BLTinhNhiemVu(lich, hoatDong[t.Id], ngay, bayGio)
                    .ToDictionary(n => n.dong_lich.Id));
            var danhSach = cuaToi is null
                ? LichNhiemVuCalculator.BLTinhNhiemVu(lich, chung, ngay, bayGio)
                : LichNhiemVuCalculator.BLTinhNhiemVu(lich, hoatDong[cuaToi.Id], ngay, bayGio);

            return new NhiemVuNgayDto(ngay, danhSach.Select(n =>
            {
                List<Guid>? coViec = null;
                List<Guid>? daLam = null;
                if (laQuanLy)
                {
                    coViec = cuaTungNguoi.Where(p => p.Value.ContainsKey(n.dong_lich.Id)).Select(p => p.Key).ToList();
                    daLam = coViec
                        .Where(id => cuaTungNguoi[id][n.dong_lich.Id] is { check_in: not null } or { ghi_nhan: not null })
                        .ToList();
                }

                return Dto(n, coViec, daLam);
            }).ToList());
        }).ToList());
    }

    private async Task<Dictionary<Guid, HoatDongThanhVien>> DocHoatDongAsync(
        IReadOnlyCollection<lo_trinh_thanh_vien> thanhVien, DateOnly tuNgay, DateOnly denNgay,
        CancellationToken cancellationToken)
    {
        var ids = thanhVien.Select(t => t.Id).ToList();
        var checkIn = (await nhatKys.DLFindByThanhVienAsync(ids, tuNgay, denNgay, cancellationToken))
            .ToLookup(n => n.lo_trinh_thanh_vien_id!.Value);
        // Số đo lưu mốc UTC: lấy dư một ngày mỗi đầu, bộ tính tự xếp vào đúng ngày Việt Nam.
        var ghiNhan = (await chiSos.DLFindByThanhVienAsync(
                ids,
                tuNgay.AddDays(-1).ToDateTime(TimeOnly.MinValue),
                denNgay.AddDays(2).ToDateTime(TimeOnly.MinValue),
                cancellationToken))
            .ToLookup(c => c.lo_trinh_thanh_vien_id!.Value);

        // ngay_bat_dau là lúc chấp nhận; thiếu thì coi như chưa tới lượt, không sinh nhiệm vụ.
        return thanhVien.ToDictionary(
            t => t.Id,
            t => new HoatDongThanhVien(
                t.ngay_bat_dau ?? DateTime.MaxValue.AddDays(-1), t.ngay_ket_thuc, checkIn[t.Id].ToList(), ghiNhan[t.Id].ToList()));
    }

    private static NhiemVuDto Dto(NhiemVuTrongNgay n, List<Guid>? coViec, List<Guid>? daLam)
    {
        var dong = n.dong_lich;
        var buaAn = dong.loai_nhiem_vu == LoaiNhiemVu.bua_an
            ? JsonSerializer.Deserialize<ChiTietBuaAn>(dong.chi_tiet)
            : null;
        var buoiTap = dong.loai_nhiem_vu == LoaiNhiemVu.buoi_tap
            ? JsonSerializer.Deserialize<ChiTietBuoiTap>(dong.chi_tiet)
            : null;

        return new NhiemVuDto(
            dong.Id,
            dong.loai_nhiem_vu.ToString(),
            dong.tieu_de,
            Gio(dong.gio_du_kien),
            Gio(n.mo_tu),
            Gio(n.dong_luc),
            n.trang_thai.ToString(),
            n.check_in?.ket_qua?.ToString(),
            n.check_in?.Id,
            buaAn?.mo_ta,
            buaAn?.kcal,
            buoiTap?.nhom_co,
            buoiTap?.thoi_luong_phut,
            buoiTap?.bai_tap.Count,
            coViec,
            daLam);
    }

    private static string Gio(TimeOnly gio) => gio.ToString("HH:mm", CultureInfo.InvariantCulture);

    private static DateOnly? DocNgay(string? giaTri)
    {
        if (string.IsNullOrWhiteSpace(giaTri))
        {
            return null;
        }

        return DateOnly.TryParseExact(giaTri, "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.None, out var ngay)
            ? ngay
            : throw new ValidationFailedException("tu_ngay", "Ngày dạng yyyy-MM-dd.");
    }
}
