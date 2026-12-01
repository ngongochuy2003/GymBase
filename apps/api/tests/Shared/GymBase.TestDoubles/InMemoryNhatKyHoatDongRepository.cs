using GymBase.Base.Exceptions;
using GymBase.DLBiz.Contract.DLNhatKyHoatDong;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.TestDoubles;

/// <summary>Repository nhật ký hoạt động giả cho test, chặn trùng như ràng buộc duy nhất của database.</summary>
public sealed class InMemoryNhatKyHoatDongRepository(
    InMemoryStore<nhat_ky_hoat_dong> store, InMemoryStore<lich_su_chinh_sua> lichSus, GiaLapSuCo suCo)
    : INhatKyHoatDongRepository
{
    public Task<IReadOnlyList<nhat_ky_hoat_dong>> DLFindByThanhVienAsync(
        IReadOnlyCollection<Guid> thanhVienIds, DateOnly tuNgay, DateOnly denNgay, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<nhat_ky_hoat_dong>>(store.All()
            .Where(n => n.lo_trinh_thanh_vien_id is { } id && thanhVienIds.Contains(id))
            .Where(n => n.ngay_hoat_dong >= tuNgay && n.ngay_hoat_dong <= denNgay)
            .ToList());

    public Task<IReadOnlyList<nhat_ky_hoat_dong>> DLFindByIdsAsync(
        IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<nhat_ky_hoat_dong>>(store.All().Where(n => ids.Contains(n.Id)).ToList());

    public Task<(IReadOnlyList<nhat_ky_hoat_dong> Trang, int Tong)> DLFindChoDuyetAsync(
        IReadOnlyCollection<Guid> thanhVienIds, int skip, int take, CancellationToken cancellationToken)
    {
        var choDuyet = store.All()
            .Where(n => n.trang_thai == TrangThaiNhatKy.cho_kiem_tra
                && n.lo_trinh_thanh_vien_id is { } id && thanhVienIds.Contains(id))
            .OrderBy(n => n.thoi_gian_thuc_hien)
            .ThenBy(n => n.Id)
            .ToList();
        return Task.FromResult<(IReadOnlyList<nhat_ky_hoat_dong>, int)>(
            (choDuyet.Skip(skip).Take(take).ToList(), choDuyet.Count));
    }

    public Task DLInsertAsync(nhat_ky_hoat_dong nhatKy, CancellationToken cancellationToken)
    {
        if (suCo.CheckInTrungLucGhi || store.All().Any(n => n.lo_trinh_thanh_vien_id == nhatKy.lo_trinh_thanh_vien_id
            && n.lich_nhiem_vu_id == nhatKy.lich_nhiem_vu_id && n.ngay_hoat_dong == nhatKy.ngay_hoat_dong))
        {
            throw new ConflictException();
        }

        store.TryAdd(nhatKy);
        return Task.CompletedTask;
    }

    public Task DLDeleteAsync(Guid id, CancellationToken cancellationToken)
    {
        store.TryRemove(id);
        return Task.CompletedTask;
    }

    public Task<bool> DLUpdateAsync(
        nhat_ky_hoat_dong nhatKy, nhat_ky_hoat_dong banDaDoc, lich_su_chinh_sua lichSu, CancellationToken cancellationToken)
    {
        if (suCo.SuaCheckInChenNgang is { } chenNgang)
        {
            suCo.SuaCheckInChenNgang = null;
            chenNgang();
            return Task.FromResult(false);
        }

        var hienTai = store.Find(nhatKy.Id);
        if (hienTai is null || hienTai.phien_ban != banDaDoc.phien_ban || hienTai.trang_thai != banDaDoc.trang_thai
            || !store.TryReplace(nhatKy))
        {
            return Task.FromResult(false);
        }

        lichSus.TryAdd(lichSu);
        return Task.FromResult(true);
    }
}
