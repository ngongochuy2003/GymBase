using System.Collections.Concurrent;
using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.Entities.Biz;

namespace GymBase.TestDoubles;

public sealed class InMemoryThanhVienHoiThoaiStore
{
    private readonly ConcurrentDictionary<(Guid, Guid), thanh_vien_cuoc_tro_chuyen> _rows = new();

    public void Add(thanh_vien_cuoc_tro_chuyen tv) => _rows.TryAdd((tv.cuoc_tro_chuyen_id, tv.tai_khoan_id), tv);

    public IReadOnlyList<thanh_vien_cuoc_tro_chuyen> GetByHoiThoai(Guid cuocTroChuyenId) =>
        _rows.Values.Where(x => x.cuoc_tro_chuyen_id == cuocTroChuyenId && x.ngay_roi == null).ToList();

    public IReadOnlyList<Guid> GetHoiThoaiIdsByUser(Guid taiKhoanId) =>
        _rows.Values
            .Where(x => x.tai_khoan_id == taiKhoanId && x.ngay_roi == null)
            .Select(x => x.cuoc_tro_chuyen_id)
            .ToList();

    public thanh_vien_cuoc_tro_chuyen? Find(Guid cuocTroChuyenId, Guid taiKhoanId) =>
        _rows.TryGetValue((cuocTroChuyenId, taiKhoanId), out var tv) && tv.ngay_roi == null ? tv : null;

    public void UpdateNgayDocDen(Guid cuocTroChuyenId, Guid taiKhoanId, DateTime ngayDocDen)
    {
        if (_rows.TryGetValue((cuocTroChuyenId, taiKhoanId), out var tv))
        {
            tv.ngay_doc_den = ngayDocDen;
        }
    }
}

public sealed class InMemoryCuocTroChuyenRepository(
    InMemoryStore<cuoc_tro_chuyen> store,
    InMemoryThanhVienHoiThoaiStore thanhVienStore)
    : InMemoryBaseRepository<cuoc_tro_chuyen>(store), ICuocTroChuyenRepository
{
    public Task<cuoc_tro_chuyen?> DLFindByMaHoiThoaiDoiAsync(
        string maHoiThoaiDoi,
        CancellationToken cancellationToken) =>
        Task.FromResult(Store.All().FirstOrDefault(c => c.ma_hoi_thoai_doi == maHoiThoaiDoi));

    public Task<IReadOnlyList<cuoc_tro_chuyen>> DLGetHoiThoaiCuaTaiKhoanAsync(
        Guid taiKhoanId,
        CancellationToken cancellationToken)
    {
        var ids = thanhVienStore.GetHoiThoaiIdsByUser(taiKhoanId).ToHashSet();
        IReadOnlyList<cuoc_tro_chuyen> list = Store.All()
            .Where(c => ids.Contains(c.Id))
            .OrderByDescending(c => c.ngay_cap_nhat)
            .ToList();
        return Task.FromResult(list);
    }

    public Task DLThemThanhVienAsync(thanh_vien_cuoc_tro_chuyen thanhVien, CancellationToken cancellationToken)
    {
        thanhVienStore.Add(thanhVien);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<thanh_vien_cuoc_tro_chuyen>> DLGetThanhVienAsync(
        Guid cuocTroChuyenId,
        CancellationToken cancellationToken) =>
        Task.FromResult(thanhVienStore.GetByHoiThoai(cuocTroChuyenId));

    public Task<thanh_vien_cuoc_tro_chuyen?> DLFindThanhVienAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        CancellationToken cancellationToken) =>
        Task.FromResult(thanhVienStore.Find(cuocTroChuyenId, taiKhoanId));

    public Task DLCapNhatNgayDocDenAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        DateTime ngayDocDen,
        CancellationToken cancellationToken)
    {
        thanhVienStore.UpdateNgayDocDen(cuocTroChuyenId, taiKhoanId, ngayDocDen);
        return Task.CompletedTask;
    }
}

public sealed class InMemoryTinNhanRepository(InMemoryStore<tin_nhan> store)
    : InMemoryBaseRepository<tin_nhan>(store), ITinNhanRepository
{
    public Task<tin_nhan?> DLFindByClientKeyAsync(
        Guid nguoiGuiId,
        Guid maTinNhanClient,
        CancellationToken cancellationToken) =>
        Task.FromResult(Store.All().FirstOrDefault(
            t => t.nguoi_gui_id == nguoiGuiId && t.ma_tin_nhan_client == maTinNhanClient));

    public Task<IReadOnlyList<tin_nhan>> DLGetTheoCuocTroChuyenAsync(
        Guid cuocTroChuyenId,
        int limit,
        DateTime? truocNgay,
        CancellationToken cancellationToken)
    {
        var query = Store.All()
            .Where(t => t.cuoc_tro_chuyen_id == cuocTroChuyenId && t.ngay_xoa == null);
        if (truocNgay.HasValue)
        {
            query = query.Where(t => t.ngay_gui < truocNgay.Value);
        }

        var rows = query
            .OrderByDescending(t => t.ngay_gui)
            .Take(Math.Clamp(limit, 1, 100))
            .ToList();
        rows.Reverse();
        IReadOnlyList<tin_nhan> result = rows;
        return Task.FromResult(result);
    }

    public Task<tin_nhan?> DLFindTinCuoiAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken) =>
        Task.FromResult(Store.All()
            .Where(t => t.cuoc_tro_chuyen_id == cuocTroChuyenId && t.ngay_xoa == null)
            .OrderByDescending(t => t.ngay_gui)
            .FirstOrDefault());

    public Task<int> DLCountCuaNguoiGuiAsync(
        Guid cuocTroChuyenId,
        Guid nguoiGuiId,
        CancellationToken cancellationToken) =>
        Task.FromResult(Store.All().Count(
            t => t.cuoc_tro_chuyen_id == cuocTroChuyenId && t.nguoi_gui_id == nguoiGuiId && t.ngay_xoa == null));

    public Task<int> DLCountChuaDocAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        DateTime? ngayDocDen,
        CancellationToken cancellationToken)
    {
        var count = Store.All().Count(t =>
            t.cuoc_tro_chuyen_id == cuocTroChuyenId
            && t.nguoi_gui_id != taiKhoanId
            && t.ngay_xoa == null
            && (!ngayDocDen.HasValue || t.ngay_gui > ngayDocDen.Value));
        return Task.FromResult(count);
    }
}
