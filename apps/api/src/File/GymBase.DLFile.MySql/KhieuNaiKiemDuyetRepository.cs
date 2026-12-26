using System.Linq.Expressions;
using GymBase.Base.Paging;
using GymBase.DLFile.Contract;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLFile.MySql;

public sealed class KhieuNaiKiemDuyetRepository(AppDbContext db) : BaseRepository<khieu_nai_kiem_duyet>(db), IKhieuNaiKiemDuyetRepository
{
    protected override IReadOnlyList<Expression<Func<khieu_nai_kiem_duyet, string?>>> SearchColumns { get; } =
        [e => e.ly_do, e => e.ghi_chu_xu_ly];

    protected override QueryColumns<khieu_nai_kiem_duyet> AllowedColumns => KiemDuyetQueryColumns.KhieuNaiAllowed;

    public Task<khieu_nai_kiem_duyet?> DLFindByTepTinAndNguoiAsync(
        Guid tepTinId, Guid nguoiKhieuNaiId, CancellationToken ct = default) =>
        Set.AsNoTracking()
            .FirstOrDefaultAsync(k => k.tep_tin_id == tepTinId && k.nguoi_khieu_nai_id == nguoiKhieuNaiId, ct);

    public async Task<IReadOnlyList<khieu_nai_kiem_duyet>> DLFindOpenByTepTinIdsAsync(
        IReadOnlyCollection<Guid> tepTinIds, CancellationToken ct = default)
    {
        if (tepTinIds.Count == 0)
        {
            return [];
        }

        return await Set.AsNoTracking()
            .Where(k => tepTinIds.Contains(k.tep_tin_id)
                        && (k.trang_thai == TrangThaiKhieuNai.moi || k.trang_thai == TrangThaiKhieuNai.dang_xem_xet))
            .OrderBy(k => k.ngay_tao)
            .ToListAsync(ct);
    }
}
