using GymBase.Base;
using GymBase.Base.Auth;
using System.Linq.Expressions;
using GymBase.Base.Paging;
using GymBase.DLAuth.Contract.DLTaiKhoan;
using GymBase.Entities.Auth;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLAuth.MySql.DLTaiKhoan;

/// <summary>Truy cập bảng <c>tai_khoan</c>.</summary>
public sealed class TaiKhoanRepository(AppDbContext db) : BaseRepository<tai_khoan>(db), ITaiKhoanRepository
{
    protected override IReadOnlyList<Expression<Func<tai_khoan, string?>>> SearchColumns { get; } =
        [u => u.ten_dang_nhap, u => u.ho_ten, u => u.email, u => u.so_dien_thoai];

    protected override QueryColumns<tai_khoan> AllowedColumns => TaiKhoanQueryColumns.Allowed;

    public Task<bool> DLExistsByTenDangNhapAsync(string tenDangNhap, CancellationToken cancellationToken) =>
        Set.AnyAsync(u => u.ten_dang_nhap == tenDangNhap, cancellationToken);

    public Task<bool> DLExistsByEmailAsync(string email, Guid? exceptId, CancellationToken cancellationToken) =>
        Set.AnyAsync(u => u.email == email && u.Id != exceptId, cancellationToken);

    public Task<tai_khoan?> DLFindByEmailAsync(string email, CancellationToken cancellationToken) =>
        Set.FirstOrDefaultAsync(u => u.email == email, cancellationToken);

    public async Task<IReadOnlyList<tai_khoan>> DLFindByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken) =>
        ids.Count == 0 ? [] : await Set.Where(u => ids.Contains(u.Id)).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<Guid>> DLGetIdDangHoatDongAsync(
        string vaiTro, Guid? sauId, int soLuong, CancellationToken cancellationToken)
    {
        var query = Set.Where(u => u.dang_hoat_dong && u.vai_tro == vaiTro);
        if (sauId is { } id)
        {
            query = query.Where(u => u.Id.CompareTo(id) > 0);
        }

        return await query.OrderBy(u => u.Id).Take(soLuong).Select(u => u.Id).ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<Guid>> DLGetIdBiKhoaAsync(bool gomAdmin, CancellationToken cancellationToken) =>
        await Set.Where(u => !u.dang_hoat_dong || (gomAdmin && u.vai_tro == AppRoles.Admin))
            .Select(u => u.Id)
            .ToListAsync(cancellationToken);

    public async Task<SoLieuTaiKhoan> DLCountTongHopAsync(CancellationToken cancellationToken) =>
        await Set.Where(u => u.ngay_xoa == null).GroupBy(_ => 1)
            .Select(g => new SoLieuTaiKhoan(
                g.Count(), g.Count(u => !u.dang_hoat_dong), g.Count(u => u.vai_tro == AppRoles.Admin)))
            .FirstOrDefaultAsync(cancellationToken)
        ?? new SoLieuTaiKhoan(0, 0, 0);

    public async Task<IReadOnlyDictionary<DateOnly, int>> DLCountMoiTheoNgayAsync(DateTime tuNgay, CancellationToken cancellationToken)
    {
        var rows = await Set.Where(u => u.ngay_tao >= tuNgay && u.vai_tro != AppRoles.Admin)
            .GroupBy(u => u.ngay_tao.AddHours(GioVietNam.LechGio).Date)
            .Select(g => new { Ngay = g.Key, SoLuong = g.Count() })
            .ToListAsync(cancellationToken);
        return rows.ToDictionary(r => DateOnly.FromDateTime(r.Ngay), r => r.SoLuong);
    }

    public async Task<bool> DLGhiBuocHaiLopAsync(Guid id, long buoc, CancellationToken cancellationToken) =>
        await Set.Where(u => u.Id == id && u.hai_lop_bat && (u.hai_lop_buoc_cuoi == null || u.hai_lop_buoc_cuoi < buoc))
            .ExecuteUpdateAsync(update => update.SetProperty(u => u.hai_lop_buoc_cuoi, buoc), cancellationToken) == 1;
}
