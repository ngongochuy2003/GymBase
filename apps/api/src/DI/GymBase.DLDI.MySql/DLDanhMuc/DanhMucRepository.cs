using System.Linq.Expressions;
using GymBase.Base.Paging;
using GymBase.DLDI.Contract.DLDanhMuc;
using GymBase.Entities.DI;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLDI.MySql.DLDanhMuc;

/// <summary>Truy cập bảng <c>danh_muc</c>.</summary>
public sealed class DanhMucRepository(AppDbContext db) : BaseRepository<danh_muc>(db), IDanhMucRepository
{
    /// <summary>Tìm kiếm theo tên hoặc mã, dùng ở màn quản trị danh mục.</summary>
    protected override IReadOnlyList<Expression<Func<danh_muc, string?>>> SearchColumns => [e => e.ten, e => e.ma];

    protected override QueryColumns<danh_muc> AllowedColumns => DanhMucQueryColumns.Allowed;

    public async Task<IReadOnlyList<danh_muc>> DLFindByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken) =>
        ids.Count == 0 ? [] : await Set.AsNoTracking().Where(e => ids.Contains(e.Id)).ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<danh_muc>> DLFindByMaDinhDanhAsync(string maDinhDanh, CancellationToken cancellationToken) =>
        await Set.AsNoTracking().Where(e => e.ma_dinh_danh == maDinhDanh).ToListAsync(cancellationToken);

    public Task<bool> DLExistsMaAsync(string maDinhDanh, string ma, CancellationToken cancellationToken) =>
        Set.AnyAsync(e => e.ma_dinh_danh == maDinhDanh && e.ma == ma, cancellationToken);

    public Task DLDoiTenChaTrongMucLucAsync(Guid chaId, string tenChaMoi, CancellationToken cancellationToken) =>
        Set.Where(e => e.danh_muc_cap_tren_id == chaId)
            .ExecuteUpdateAsync(s => s.SetProperty(e => e.muc_luc, e => tenChaMoi + "/" + e.ten), cancellationToken);

    public async Task<IReadOnlyList<SoMucDanhMuc>> DLCountTheoLoaiAsync(CancellationToken cancellationToken) =>
        await Set.GroupBy(e => e.ma_dinh_danh)
            .Select(g => new SoMucDanhMuc(g.Key, g.Count(e => e.tinh_trang), g.Count()))
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<danh_muc>> DLFindDangDungAsync(
        IReadOnlyCollection<string>? maDinhDanhs, string? maCapTren, CancellationToken cancellationToken)
    {
        var query = Set.AsNoTracking().Where(e => e.tinh_trang);
        if (maDinhDanhs is { Count: > 0 })
        {
            query = query.Where(e => maDinhDanhs.Contains(e.ma_dinh_danh));
        }

        query = maCapTren == null
            ? query.Where(e => e.danh_muc_cap_tren_id == null)
            : query.Where(e => Set.Any(cha =>
                cha.Id == e.danh_muc_cap_tren_id && cha.ma_dinh_danh == e.ma_dinh_danh && cha.ma == maCapTren));

        // TODO(DANH-MUC): bảng chưa có cột thứ tự; khi cần kéo-thả thứ tự hiển thị thì thêm cột và sắp theo đó.
        return await query
            .OrderBy(e => e.ma_dinh_danh)
            .ThenBy(e => e.ten)
            .ToListAsync(cancellationToken);
    }

    public Task<bool> DLExistsByMaAsync(string maDinhDanh, string ma, CancellationToken cancellationToken) =>
        Set.AnyAsync(e => e.ma_dinh_danh == maDinhDanh && e.ma == ma && e.tinh_trang, cancellationToken);

    public Task<Guid?> DLFindIdByMaAsync(string maDinhDanh, string ma, CancellationToken cancellationToken) =>
        Set.Where(e => e.ma_dinh_danh == maDinhDanh && e.ma == ma && e.tinh_trang)
            .Select(e => (Guid?)e.Id)
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<IReadOnlyList<Guid>> DLGetIdVaConDangDungAsync(
        string maDinhDanh,
        string ma,
        CancellationToken cancellationToken)
    {
        var chaId = await DLFindIdByMaAsync(maDinhDanh, ma, cancellationToken);
        if (!chaId.HasValue)
        {
            return [];
        }

        var conIds = await Set.AsNoTracking()
            .Where(e => e.tinh_trang && e.danh_muc_cap_tren_id == chaId.Value)
            .Select(e => e.Id)
            .ToListAsync(cancellationToken);

        return [chaId.Value, .. conIds];
    }
}
