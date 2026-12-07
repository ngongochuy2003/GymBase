using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLNhanTin;

public sealed class CuocTroChuyenRepository(AppDbContext db)
    : BaseRepository<cuoc_tro_chuyen>(db), ICuocTroChuyenRepository
{
    public Task<cuoc_tro_chuyen?> DLFindByMaHoiThoaiDoiAsync(
        string maHoiThoaiDoi,
        CancellationToken cancellationToken) =>
        Set.AsNoTracking()
            .FirstOrDefaultAsync(c => c.ma_hoi_thoai_doi == maHoiThoaiDoi, cancellationToken);

    public async Task<IReadOnlyList<cuoc_tro_chuyen>> DLGetHoiThoaiCuaTaiKhoanAsync(
        Guid taiKhoanId,
        CancellationToken cancellationToken)
    {
        var ids = await Db.Set<thanh_vien_cuoc_tro_chuyen>()
            .AsNoTracking()
            .Where(tv => tv.tai_khoan_id == taiKhoanId && tv.ngay_roi == null)
            .Select(tv => tv.cuoc_tro_chuyen_id)
            .ToListAsync(cancellationToken);

        if (ids.Count == 0)
        {
            return [];
        }

        return await Set.AsNoTracking()
            .Where(c => ids.Contains(c.Id))
            .OrderByDescending(c => c.ngay_cap_nhat)
            .ToListAsync(cancellationToken);
    }

    public async Task DLThemThanhVienAsync(thanh_vien_cuoc_tro_chuyen thanhVien, CancellationToken cancellationToken)
    {
        Db.Set<thanh_vien_cuoc_tro_chuyen>().Add(thanhVien);
        await Db.SaveChangesAsync(cancellationToken);
        Db.Entry(thanhVien).State = EntityState.Detached;
    }

    public async Task<IReadOnlyList<thanh_vien_cuoc_tro_chuyen>> DLGetThanhVienAsync(
        Guid cuocTroChuyenId,
        CancellationToken cancellationToken) =>
        await Db.Set<thanh_vien_cuoc_tro_chuyen>()
            .AsNoTracking()
            .Where(tv => tv.cuoc_tro_chuyen_id == cuocTroChuyenId && tv.ngay_roi == null)
            .ToListAsync(cancellationToken);

    public Task<thanh_vien_cuoc_tro_chuyen?> DLFindThanhVienAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        CancellationToken cancellationToken) =>
        Db.Set<thanh_vien_cuoc_tro_chuyen>()
            .AsNoTracking()
            .FirstOrDefaultAsync(
                tv => tv.cuoc_tro_chuyen_id == cuocTroChuyenId && tv.tai_khoan_id == taiKhoanId && tv.ngay_roi == null,
                cancellationToken);

    public Task DLCapNhatNgayDocDenAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        DateTime ngayDocDen,
        CancellationToken cancellationToken) =>
        Db.Set<thanh_vien_cuoc_tro_chuyen>()
            .Where(tv => tv.cuoc_tro_chuyen_id == cuocTroChuyenId && tv.tai_khoan_id == taiKhoanId)
            .ExecuteUpdateAsync(s => s.SetProperty(tv => tv.ngay_doc_den, ngayDocDen), cancellationToken);
}
