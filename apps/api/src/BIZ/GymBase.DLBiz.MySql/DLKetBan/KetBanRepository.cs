using GymBase.DLBiz.Contract.DLKetBan;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLKetBan;

public sealed class KetBanRepository(AppDbContext db) : BaseRepository<ket_ban>(db), IKetBanRepository
{
    public Task<ket_ban?> DLFindHieuLucAsync(Guid taiKhoanA, Guid taiKhoanB, CancellationToken cancellationToken) =>
        Set.AsNoTracking()
            .FirstOrDefaultAsync(
                k => (k.trang_thai == TrangThaiKetBan.cho_phan_hoi || k.trang_thai == TrangThaiKetBan.da_chap_nhan)
                    && ((k.nguoi_gui_id == taiKhoanA && k.nguoi_nhan_id == taiKhoanB)
                        || (k.nguoi_gui_id == taiKhoanB && k.nguoi_nhan_id == taiKhoanA)),
                cancellationToken);

    public async Task<IReadOnlyList<Guid>> DLGetBanBeIdsAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        var guiIds = await Set.AsNoTracking()
            .Where(k => k.trang_thai == TrangThaiKetBan.da_chap_nhan && k.nguoi_gui_id == taiKhoanId)
            .Select(k => k.nguoi_nhan_id)
            .ToListAsync(cancellationToken);

        var nhanIds = await Set.AsNoTracking()
            .Where(k => k.trang_thai == TrangThaiKetBan.da_chap_nhan && k.nguoi_nhan_id == taiKhoanId)
            .Select(k => k.nguoi_gui_id)
            .ToListAsync(cancellationToken);

        return guiIds.Concat(nhanIds).Distinct().ToList();
    }

    public async Task<IReadOnlyList<ket_ban>> DLGetLoiMoiNhanAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        await Set.AsNoTracking()
            .Where(k => k.trang_thai == TrangThaiKetBan.cho_phan_hoi && k.nguoi_nhan_id == taiKhoanId)
            .OrderByDescending(k => k.ngay_gui)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<ket_ban>> DLGetLoiMoiDaGuiAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        await Set.AsNoTracking()
            .Where(k => k.trang_thai == TrangThaiKetBan.cho_phan_hoi && k.nguoi_gui_id == taiKhoanId)
            .OrderByDescending(k => k.ngay_gui)
            .ToListAsync(cancellationToken);
}
