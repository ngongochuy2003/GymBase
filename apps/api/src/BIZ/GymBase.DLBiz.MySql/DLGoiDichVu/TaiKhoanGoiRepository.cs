using GymBase.Base.Paging;
using GymBase.DLBiz.Contract.DLGoiDichVu;
using GymBase.Entities.Biz;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLGoiDichVu;

/// <summary>Truy cập bảng <c>tai_khoan_goi</c> trên MySQL.</summary>
public sealed class TaiKhoanGoiRepository(AppDbContext db) : BaseRepository<tai_khoan_goi>(db), ITaiKhoanGoiRepository
{
    public async Task<IReadOnlyList<tai_khoan_goi>> DLFindByTaiKhoanAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        await Set.Where(t => t.tai_khoan_id == taiKhoanId)
            .OrderByDescending(t => t.ngay_bat_dau)
            .ToListAsync(cancellationToken);

    public async Task<PagingResult<tai_khoan_goi>> DLFindDangDungAsync(
        Guid goiDichVuId, DateTime bayGio, PagingRequest trang, CancellationToken cancellationToken)
    {
        var query = Set.Where(t => t.goi_dich_vu_id == goiDichVuId
            && t.ngay_bat_dau <= bayGio
            && (t.ngay_ket_thuc == null || t.ngay_ket_thuc > bayGio));
        var total = await query.CountAsync(cancellationToken);
        var rows = await query
            .OrderBy(t => t.ngay_ket_thuc == null)
            .ThenBy(t => t.ngay_ket_thuc)
            .ThenBy(t => t.Id)
            .Skip(trang.Skip)
            .Take(trang.page_size)
            .ToListAsync(cancellationToken);
        return new PagingResult<tai_khoan_goi>(rows, trang.page, trang.page_size, total);
    }

    /// <summary>Gói chưa bắt đầu thì xóa dòng (ngày kết thúc không được trước ngày bắt đầu), gói đang chạy thì đặt ngày kết thúc.</summary>
    public async Task<int> DLKetThucTatCaAsync(Guid taiKhoanId, DateTime luc, string? nguoiChinhSua, CancellationToken cancellationToken) =>
        await Set.Where(t => t.tai_khoan_id == taiKhoanId && t.ngay_bat_dau >= luc).ExecuteDeleteAsync(cancellationToken)
        + await Set.Where(t => t.tai_khoan_id == taiKhoanId && t.ngay_bat_dau < luc && (t.ngay_ket_thuc == null || t.ngay_ket_thuc > luc))
            .ExecuteUpdateAsync(
                update => update
                    .SetProperty(t => t.ngay_ket_thuc, luc)
                    .SetProperty(t => t.ngay_chinh_sua, luc)
                    .SetProperty(t => t.nguoi_chinh_sua, nguoiChinhSua),
                cancellationToken);
}
