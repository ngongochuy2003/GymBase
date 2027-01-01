using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLLoTrinh;

public sealed class LoTrinhThanhVienRepository(AppDbContext db) : ILoTrinhThanhVienRepository
{
    public Task<lo_trinh_thanh_vien?> DLFindByIdAsync(Guid thanhVienId, CancellationToken cancellationToken) =>
        db.Set<lo_trinh_thanh_vien>()
            .AsNoTracking()
            .FirstOrDefaultAsync(tv => tv.Id == thanhVienId, cancellationToken);

    public Task<lo_trinh_thanh_vien?> DLFindByLoTrinhVaHocVienAsync(
        Guid loTrinhId,
        Guid hocVienId,
        CancellationToken cancellationToken) =>
        db.Set<lo_trinh_thanh_vien>()
            .AsNoTracking()
            .FirstOrDefaultAsync(tv => tv.lo_trinh_id == loTrinhId && tv.hoc_vien_id == hocVienId, cancellationToken);

    public async Task<IReadOnlyList<lo_trinh_thanh_vien>> DLGetByLoTrinhAsync(
        Guid loTrinhId,
        CancellationToken cancellationToken) =>
        await db.Set<lo_trinh_thanh_vien>()
            .AsNoTracking()
            .Where(tv => tv.lo_trinh_id == loTrinhId)
            .ToListAsync(cancellationToken);

    public async Task<IReadOnlyList<lo_trinh_thanh_vien>> DLGetCuaHocVienAsync(
        Guid hocVienId,
        CancellationToken cancellationToken) =>
        await db.Set<lo_trinh_thanh_vien>()
            .AsNoTracking()
            .Where(tv => tv.hoc_vien_id == hocVienId)
            .OrderByDescending(tv => tv.ngay_moi)
            .ToListAsync(cancellationToken);

    public async Task DLInsertAsync(lo_trinh_thanh_vien thanhVien, CancellationToken cancellationToken)
    {
        db.Set<lo_trinh_thanh_vien>().Add(thanhVien);
        await db.SaveChangesAsync(cancellationToken);
        db.Entry(thanhVien).State = EntityState.Detached;
    }

    public async Task DLUpdateAsync(lo_trinh_thanh_vien thanhVien, CancellationToken cancellationToken)
    {
        db.Set<lo_trinh_thanh_vien>().Update(thanhVien);
        await db.SaveChangesAsync(cancellationToken);
        db.Entry(thanhVien).State = EntityState.Detached;
    }

    public async Task DLHuyLoiMoiChoGiuaHaiTaiKhoanAsync(
        Guid taiKhoanA,
        Guid taiKhoanB,
        DateTime utcNow,
        string lyDo,
        CancellationToken cancellationToken)
    {
        await db.Set<lo_trinh_thanh_vien>()
            .Where(tv => tv.trang_thai == TrangThaiThanhVien.cho_chap_nhan
                && db.Set<lo_trinh>().Any(lt =>
                    lt.Id == tv.lo_trinh_id
                    && ((lt.nguoi_tao_id == taiKhoanA && tv.hoc_vien_id == taiKhoanB)
                        || (lt.nguoi_tao_id == taiKhoanB && tv.hoc_vien_id == taiKhoanA))))
            .ExecuteUpdateAsync(
                s => s
                    .SetProperty(tv => tv.trang_thai, TrangThaiThanhVien.da_huy)
                    .SetProperty(tv => tv.ly_do_ket_thuc, lyDo)
                    .SetProperty(tv => tv.ngay_ket_thuc, utcNow)
                    .SetProperty(tv => tv.ngay_chinh_sua, utcNow),
                cancellationToken);
    }

    public async Task<IReadOnlyList<Guid>> DLChamDutGiuaHaiTaiKhoanAsync(
        Guid taiKhoanA,
        Guid taiKhoanB,
        DateTime utcNow,
        string lyDo,
        CancellationToken cancellationToken)
    {
        var canDong = db.Set<lo_trinh_thanh_vien>()
            .Where(tv => (tv.trang_thai == TrangThaiThanhVien.cho_chap_nhan || tv.trang_thai == TrangThaiThanhVien.tham_gia)
                && db.Set<lo_trinh>().Any(lt =>
                    lt.Id == tv.lo_trinh_id
                    && ((lt.nguoi_tao_id == taiKhoanA && tv.hoc_vien_id == taiKhoanB)
                        || (lt.nguoi_tao_id == taiKhoanB && tv.hoc_vien_id == taiKhoanA))));
        var loTrinhIds = await canDong.Select(tv => tv.lo_trinh_id).Distinct().ToListAsync(cancellationToken);
        await canDong
            .ExecuteUpdateAsync(
                s => s
                    .SetProperty(tv => tv.trang_thai, TrangThaiThanhVien.cham_dut)
                    .SetProperty(tv => tv.ly_do_ket_thuc, lyDo)
                    .SetProperty(tv => tv.ngay_ket_thuc, utcNow)
                    .SetProperty(tv => tv.ngay_chinh_sua, utcNow),
                cancellationToken);
        return loTrinhIds;
    }
}
