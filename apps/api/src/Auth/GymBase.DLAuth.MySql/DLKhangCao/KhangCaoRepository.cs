using GymBase.Base.Paging;
using GymBase.DLAuth.Contract.DLKhangCao;
using GymBase.Entities.Auth;
using GymBase.Entities.Auth.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLAuth.MySql.DLKhangCao;

public sealed class KhangCaoRepository(AppDbContext db) : BaseRepository<khang_cao>(db), IKhangCaoRepository
{
    public Task<khang_cao?> DLFindMoiNhatAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        Set.AsNoTracking().Where(k => k.tai_khoan_id == taiKhoanId)
            .OrderByDescending(k => k.ngay_tao).ThenByDescending(k => k.Id)
            .FirstOrDefaultAsync(cancellationToken);

    public async Task<PagingResult<khang_cao>> DLGetPageByTrangThaiAsync(
        TrangThaiKhangCao? trangThai, PagingRequest trang, CancellationToken cancellationToken)
    {
        var query = Set.AsNoTracking().Where(k => trangThai == null || k.trang_thai == trangThai);
        var total = await query.CountAsync(cancellationToken);
        var data = await query.OrderByDescending(k => k.ngay_tao).ThenByDescending(k => k.Id)
            .Skip(trang.Skip).Take(trang.page_size).ToListAsync(cancellationToken);
        return new PagingResult<khang_cao>(data, trang.page, trang.page_size, total);
    }

    public Task DLCloseChoDuyetAsync(Guid taiKhoanId, Guid? nguoiXuLyId, DateTime luc, CancellationToken cancellationToken) =>
        Set.Where(k => k.tai_khoan_id == taiKhoanId && k.trang_thai == TrangThaiKhangCao.cho_duyet)
            .ExecuteUpdateAsync(
                u => u.SetProperty(k => k.trang_thai, TrangThaiKhangCao.chap_nhan)
                    .SetProperty(k => k.nguoi_xu_ly_id, nguoiXuLyId)
                    .SetProperty(k => k.ngay_xu_ly, luc),
                cancellationToken);

    public Task DLDeleteAllOfUserAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        Set.Where(k => k.tai_khoan_id == taiKhoanId).ExecuteDeleteAsync(cancellationToken);
}
