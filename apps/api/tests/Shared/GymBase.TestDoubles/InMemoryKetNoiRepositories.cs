using System.Collections.Concurrent;
using GymBase.Base.Crud;
using GymBase.DLBiz.Contract.DLChanTaiKhoan;
using GymBase.DLBiz.Contract.DLKetBan;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLTheoDoi;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.TestDoubles;

public sealed class NoOpGiaoDich : IGiaoDich
{
    public Task ExecuteAsync(Func<CancellationToken, Task> hanhDong, CancellationToken cancellationToken = default) =>
        hanhDong(cancellationToken);

    public Task<T> ExecuteAsync<T>(Func<CancellationToken, Task<T>> hanhDong, CancellationToken cancellationToken = default) =>
        hanhDong(cancellationToken);
}

public sealed class InMemoryKetBanRepository(InMemoryStore<ket_ban> store)
    : InMemoryBaseRepository<ket_ban>(store), IKetBanRepository
{
    public Task<ket_ban?> DLFindHieuLucAsync(Guid taiKhoanA, Guid taiKhoanB, CancellationToken cancellationToken) =>
        Task.FromResult(Store.All().FirstOrDefault(k =>
            (k.trang_thai == TrangThaiKetBan.cho_phan_hoi || k.trang_thai == TrangThaiKetBan.da_chap_nhan)
            && ((k.nguoi_gui_id == taiKhoanA && k.nguoi_nhan_id == taiKhoanB)
                || (k.nguoi_gui_id == taiKhoanB && k.nguoi_nhan_id == taiKhoanA))));

    public Task<IReadOnlyList<Guid>> DLGetBanBeIdsAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        IReadOnlyList<Guid> ids = Store.All()
            .Where(k => k.trang_thai == TrangThaiKetBan.da_chap_nhan
                && (k.nguoi_gui_id == taiKhoanId || k.nguoi_nhan_id == taiKhoanId))
            .Select(k => k.nguoi_gui_id == taiKhoanId ? k.nguoi_nhan_id : k.nguoi_gui_id)
            .Distinct()
            .ToList();
        return Task.FromResult(ids);
    }

    public Task<IReadOnlyList<ket_ban>> DLGetLoiMoiNhanAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        IReadOnlyList<ket_ban> list = Store.All()
            .Where(k => k.trang_thai == TrangThaiKetBan.cho_phan_hoi && k.nguoi_nhan_id == taiKhoanId)
            .OrderByDescending(k => k.ngay_gui)
            .ToList();
        return Task.FromResult(list);
    }

    public Task<IReadOnlyList<ket_ban>> DLGetLoiMoiDaGuiAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        IReadOnlyList<ket_ban> list = Store.All()
            .Where(k => k.trang_thai == TrangThaiKetBan.cho_phan_hoi && k.nguoi_gui_id == taiKhoanId)
            .OrderByDescending(k => k.ngay_gui)
            .ToList();
        return Task.FromResult(list);
    }
}

public sealed class InMemoryTheoDoiStore
{
    private readonly ConcurrentDictionary<(Guid, Guid), DateTime> _rows = new();

    public bool Exists(Guid from, Guid to) => _rows.ContainsKey((from, to));

    public void Add(Guid from, Guid to, DateTime at) => _rows.TryAdd((from, to), at);

    public bool Remove(Guid from, Guid to) => _rows.TryRemove((from, to), out _);

    public IReadOnlyList<(Guid From, Guid To, DateTime At)> All() =>
        _rows.Select(kv => (kv.Key.Item1, kv.Key.Item2, kv.Value)).ToList();
}

public sealed class InMemoryTheoDoiRepository(InMemoryTheoDoiStore store) : ITheoDoiRepository
{
    public Task<bool> DLExistsAsync(Guid nguoiTheoDoiId, Guid nguoiDuocTheoDoiId, CancellationToken cancellationToken) =>
        Task.FromResult(store.Exists(nguoiTheoDoiId, nguoiDuocTheoDoiId));

    public Task DLInsertIfNotExistsAsync(
        Guid nguoiTheoDoiId,
        Guid nguoiDuocTheoDoiId,
        DateTime ngayTheoDoi,
        CancellationToken cancellationToken)
    {
        store.Add(nguoiTheoDoiId, nguoiDuocTheoDoiId, ngayTheoDoi);
        return Task.CompletedTask;
    }

    public Task<bool> DLDeleteAsync(Guid nguoiTheoDoiId, Guid nguoiDuocTheoDoiId, CancellationToken cancellationToken) =>
        Task.FromResult(store.Remove(nguoiTheoDoiId, nguoiDuocTheoDoiId));

    public Task DLDeleteHaiChieuAsync(Guid taiKhoanA, Guid taiKhoanB, CancellationToken cancellationToken)
    {
        store.Remove(taiKhoanA, taiKhoanB);
        store.Remove(taiKhoanB, taiKhoanA);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<Guid>> DLGetDangTheoDoiIdsAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        IReadOnlyList<Guid> ids = store.All()
            .Where(x => x.From == taiKhoanId)
            .OrderByDescending(x => x.At)
            .Select(x => x.To)
            .ToList();
        return Task.FromResult(ids);
    }

    public Task<IReadOnlyList<Guid>> DLGetNguoiTheoDoiIdsAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        IReadOnlyList<Guid> ids = store.All()
            .Where(x => x.To == taiKhoanId)
            .OrderByDescending(x => x.At)
            .Select(x => x.From)
            .ToList();
        return Task.FromResult(ids);
    }
}

public sealed class InMemoryChanTaiKhoanStore
{
    private readonly ConcurrentDictionary<(Guid, Guid), DateTime> _rows = new();

    public bool Exists(Guid from, Guid to) => _rows.ContainsKey((from, to));

    public void Add(Guid from, Guid to, DateTime at) => _rows.TryAdd((from, to), at);

    public bool Remove(Guid from, Guid to) => _rows.TryRemove((from, to), out _);

    public IReadOnlyList<(Guid From, Guid To, DateTime At)> All() =>
        _rows.Select(kv => (kv.Key.Item1, kv.Key.Item2, kv.Value)).ToList();
}

public sealed class InMemoryChanTaiKhoanRepository(InMemoryChanTaiKhoanStore store) : IChanTaiKhoanRepository
{
    public Task<bool> DLExistsAsync(Guid nguoiChanId, Guid nguoiBiChanId, CancellationToken cancellationToken) =>
        Task.FromResult(store.Exists(nguoiChanId, nguoiBiChanId));

    public Task<bool> DLExistsHaiChieuAsync(Guid taiKhoanA, Guid taiKhoanB, CancellationToken cancellationToken) =>
        Task.FromResult(store.Exists(taiKhoanA, taiKhoanB) || store.Exists(taiKhoanB, taiKhoanA));

    public Task DLInsertIfNotExistsAsync(
        Guid nguoiChanId,
        Guid nguoiBiChanId,
        DateTime ngayChan,
        CancellationToken cancellationToken)
    {
        store.Add(nguoiChanId, nguoiBiChanId, ngayChan);
        return Task.CompletedTask;
    }

    public Task<bool> DLDeleteAsync(Guid nguoiChanId, Guid nguoiBiChanId, CancellationToken cancellationToken) =>
        Task.FromResult(store.Remove(nguoiChanId, nguoiBiChanId));

    public Task<IReadOnlyList<Guid>> DLGetDaChanIdsAsync(Guid nguoiChanId, CancellationToken cancellationToken)
    {
        IReadOnlyList<Guid> ids = store.All()
            .Where(x => x.From == nguoiChanId)
            .OrderByDescending(x => x.At)
            .Select(x => x.To)
            .ToList();
        return Task.FromResult(ids);
    }
}

public sealed class InMemoryLoTrinhThanhVienRepository : ILoTrinhThanhVienRepository
{
    private readonly List<lo_trinh_thanh_vien> _rows = [];
    public int SoLanHuyLoiMoi { get; private set; }
    public int SoLanChamDut { get; private set; }

    public Task<lo_trinh_thanh_vien?> DLFindByIdAsync(Guid thanhVienId, CancellationToken cancellationToken) =>
        Task.FromResult(_rows.FirstOrDefault(x => x.Id == thanhVienId));

    public Task<lo_trinh_thanh_vien?> DLFindByLoTrinhVaHocVienAsync(
        Guid loTrinhId,
        Guid hocVienId,
        CancellationToken cancellationToken) =>
        Task.FromResult(_rows.FirstOrDefault(x => x.lo_trinh_id == loTrinhId && x.hoc_vien_id == hocVienId));

    public Task<IReadOnlyList<lo_trinh_thanh_vien>> DLGetByLoTrinhAsync(
        Guid loTrinhId,
        CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<lo_trinh_thanh_vien>>(_rows.Where(x => x.lo_trinh_id == loTrinhId).ToList());

    public Task<IReadOnlyList<lo_trinh_thanh_vien>> DLGetCuaHocVienAsync(
        Guid hocVienId,
        CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<lo_trinh_thanh_vien>>(
            _rows.Where(x => x.hoc_vien_id == hocVienId).OrderByDescending(x => x.ngay_moi).ToList());

    public Task DLInsertAsync(lo_trinh_thanh_vien thanhVien, CancellationToken cancellationToken)
    {
        _rows.Add(thanhVien);
        return Task.CompletedTask;
    }

    public Task DLUpdateAsync(lo_trinh_thanh_vien thanhVien, CancellationToken cancellationToken)
    {
        var idx = _rows.FindIndex(x => x.Id == thanhVien.Id);
        if (idx >= 0)
        {
            _rows[idx] = thanhVien;
        }

        return Task.CompletedTask;
    }

    public Task DLHuyLoiMoiChoGiuaHaiTaiKhoanAsync(
        Guid taiKhoanA,
        Guid taiKhoanB,
        DateTime utcNow,
        string lyDo,
        CancellationToken cancellationToken)
    {
        SoLanHuyLoiMoi++;
        return Task.CompletedTask;
    }

    public Task DLChamDutGiuaHaiTaiKhoanAsync(
        Guid taiKhoanA,
        Guid taiKhoanB,
        DateTime utcNow,
        string lyDo,
        CancellationToken cancellationToken)
    {
        SoLanChamDut++;
        return Task.CompletedTask;
    }
}
