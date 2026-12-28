using System.Runtime.CompilerServices;
using System.Collections.Concurrent;
using GymBase.Base.Exceptions;
using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.TestDoubles;

public sealed class InMemoryThanhVienHoiThoaiStore
{
    private readonly ConcurrentDictionary<(Guid, Guid), thanh_vien_cuoc_tro_chuyen> _rows = new();

    public void Add(thanh_vien_cuoc_tro_chuyen tv) => _rows.TryAdd((tv.cuoc_tro_chuyen_id, tv.tai_khoan_id), tv);

    public IReadOnlyList<thanh_vien_cuoc_tro_chuyen> GetTatCa(Guid cuocTroChuyenId) =>
        _rows.Values.Where(x => x.cuoc_tro_chuyen_id == cuocTroChuyenId).ToList();

    public bool Roi(Guid cuocTroChuyenId, Guid taiKhoanId, DateTime ngayRoi)
    {
        if (Find(cuocTroChuyenId, taiKhoanId) is not { } tv)
        {
            return false;
        }

        tv.ngay_roi = ngayRoi;
        return true;
    }

    public IReadOnlyList<thanh_vien_cuoc_tro_chuyen> GetByHoiThoai(Guid cuocTroChuyenId) =>
        _rows.Values.Where(x => x.cuoc_tro_chuyen_id == cuocTroChuyenId && x.ngay_roi == null).ToList();

    public IReadOnlyList<Guid> GetHoiThoaiIdsByUser(Guid taiKhoanId) =>
        _rows.Values
            .Where(x => x.tai_khoan_id == taiKhoanId && x.ngay_roi == null)
            .Select(x => x.cuoc_tro_chuyen_id)
            .ToList();

    public thanh_vien_cuoc_tro_chuyen? Find(Guid cuocTroChuyenId, Guid taiKhoanId) =>
        _rows.TryGetValue((cuocTroChuyenId, taiKhoanId), out var tv) && tv.ngay_roi == null ? tv : null;

    public bool DatTatChuong(Guid cuocTroChuyenId, Guid taiKhoanId, bool tatChuong)
    {
        if (Find(cuocTroChuyenId, taiKhoanId) is not { } tv)
        {
            return false;
        }

        tv.tat_chuong = tatChuong;
        return true;
    }

    public bool UpdateNgayDocDen(Guid cuocTroChuyenId, Guid taiKhoanId, DateTime ngayDocDen)
    {
        if (_rows.TryGetValue((cuocTroChuyenId, taiKhoanId), out var tv)
            && (tv.ngay_doc_den is null || tv.ngay_doc_den < ngayDocDen))
        {
            tv.ngay_doc_den = ngayDocDen;
            return true;
        }

        return false;
    }
}

public sealed class InMemoryCuocTroChuyenRepository(
    InMemoryStore<cuoc_tro_chuyen> store,
    InMemoryThanhVienHoiThoaiStore thanhVienStore,
    InMemoryStore<lo_trinh>? loTrinhStore = null)
    : InMemoryBaseRepository<cuoc_tro_chuyen>(store), ICuocTroChuyenRepository
{
    public Task<cuoc_tro_chuyen?> DLFindByLoTrinhIdAsync(Guid loTrinhId, CancellationToken cancellationToken) =>
        Task.FromResult(Store.All().FirstOrDefault(c => c.lo_trinh_id == loTrinhId));

    /// <summary>Giống unique index của MySQL: mỗi lộ trình tối đa một Nhóm chat.</summary>
    public override Task DLInsertAsync(cuoc_tro_chuyen entity, CancellationToken cancellationToken)
    {
        if (entity.lo_trinh_id is { } loTrinhId && Store.All().Any(c => c.lo_trinh_id == loTrinhId))
        {
            throw new ConflictException();
        }

        return base.DLInsertAsync(entity, cancellationToken);
    }

    public Task<IReadOnlyList<thanh_vien_cuoc_tro_chuyen>> DLGetTatCaThanhVienAsync(
        Guid cuocTroChuyenId,
        CancellationToken cancellationToken) =>
        Task.FromResult(thanhVienStore.GetTatCa(cuocTroChuyenId));

    public Task<bool> DLRoiAsync(Guid cuocTroChuyenId, Guid taiKhoanId, DateTime ngayRoi, CancellationToken cancellationToken) =>
        Task.FromResult(thanhVienStore.Roi(cuocTroChuyenId, taiKhoanId, ngayRoi));

    public Task<IReadOnlyList<ThanhVienVuaRoi>> DLRoiNhomGiuaHaiTaiKhoanAsync(
        Guid taiKhoanA,
        Guid taiKhoanB,
        DateTime ngayRoi,
        CancellationToken cancellationToken)
    {
        var ptIds = (loTrinhStore?.All() ?? []).ToDictionary(l => l.Id, l => l.pt_id);
        var daRoi = new List<ThanhVienVuaRoi>();
        foreach (var nhom in Store.All().Where(c => c.lo_trinh_id is not null && ptIds.ContainsKey(c.lo_trinh_id.Value)))
        {
            var ptId = ptIds[nhom.lo_trinh_id!.Value];
            var nguoiKia = ptId == taiKhoanA ? taiKhoanB : ptId == taiKhoanB ? taiKhoanA : (Guid?)null;
            if (nguoiKia is { } id && thanhVienStore.Roi(nhom.Id, id, ngayRoi))
            {
                daRoi.Add(new ThanhVienVuaRoi(nhom.Id, id));
            }
        }

        return Task.FromResult<IReadOnlyList<ThanhVienVuaRoi>>(daRoi);
    }

    public Task<cuoc_tro_chuyen?> DLFindByMaHoiThoaiDoiAsync(
        string maHoiThoaiDoi,
        CancellationToken cancellationToken) =>
        Task.FromResult(Store.All().FirstOrDefault(c => c.ma_hoi_thoai_doi == maHoiThoaiDoi));

    public override Task<bool> DLUpdateAsync(cuoc_tro_chuyen entity, CancellationToken cancellationToken)
    {
        // Giống EF: thu_tu_cuoi không được ghi qua Update.
        var current = Store.Find(entity.Id);
        if (current is null)
        {
            return Task.FromResult(false);
        }

        entity.thu_tu_cuoi = current.thu_tu_cuoi;
        return Task.FromResult(Store.TryReplace(entity));
    }

    public int SoLanTruyVan { get; private set; }

    public Task<IReadOnlyList<cuoc_tro_chuyen>> DLGetHoiThoaiAsync(
        Guid taiKhoanId,
        TrangThaiHoiThoai? trangThai,
        int limit,
        DateTime? truocNgayCapNhat,
        Guid? truocId,
        CancellationToken cancellationToken)
    {
        SoLanTruyVan++;
        var ids = thanhVienStore.GetHoiThoaiIdsByUser(taiKhoanId).ToHashSet();
        var query = Store.All().Where(c =>
            ids.Contains(c.Id)
            && !(c.trang_thai_hoi_thoai == TrangThaiHoiThoai.tu_choi && c.nguoi_khoi_tao_id != taiKhoanId));
        if (trangThai.HasValue)
        {
            query = query.Where(c => c.trang_thai_hoi_thoai == trangThai.Value);
        }

        if (truocNgayCapNhat is { } moc)
        {
            query = query.Where(c => c.ngay_cap_nhat < moc
                || (truocId is { } id && c.ngay_cap_nhat == moc && c.Id.CompareTo(id) < 0));
        }

        IReadOnlyList<cuoc_tro_chuyen> list = query
            .OrderByDescending(c => c.ngay_cap_nhat)
            .ThenByDescending(c => c.Id)
            .Take(Math.Clamp(limit, 1, 100))
            .ToList();
        return Task.FromResult(list);
    }

    public Task<IReadOnlyList<thanh_vien_cuoc_tro_chuyen>> DLGetThanhVienNhieuAsync(
        IReadOnlyCollection<Guid> cuocTroChuyenIds,
        CancellationToken cancellationToken)
    {
        SoLanTruyVan++;
        IReadOnlyList<thanh_vien_cuoc_tro_chuyen> list = cuocTroChuyenIds
            .SelectMany(thanhVienStore.GetByHoiThoai)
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

    public Task<long> DLCapSoThuTuAsync(Guid cuocTroChuyenId, int soLuong, CancellationToken cancellationToken)
    {
        var hoiThoai = Store.Find(cuocTroChuyenId) ?? throw new InvalidOperationException();
        hoiThoai.thu_tu_cuoi += soLuong;
        Store.TryReplace(hoiThoai);
        return Task.FromResult(hoiThoai.thu_tu_cuoi);
    }

    public Task<bool> DLDatTatChuongAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        bool tatChuong,
        CancellationToken cancellationToken) =>
        Task.FromResult(thanhVienStore.DatTatChuong(cuocTroChuyenId, taiKhoanId, tatChuong));

    public Task<bool> DLCapNhatNgayDocDenAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        DateTime ngayDocDen,
        CancellationToken cancellationToken)
    {
        return Task.FromResult(thanhVienStore.UpdateNgayDocDen(cuocTroChuyenId, taiKhoanId, ngayDocDen));
    }
}

public sealed class InMemoryTinNhanRepository(
    InMemoryStore<tin_nhan> store,
    InMemoryThanhVienHoiThoaiStore thanhVienStore)
    : InMemoryBaseRepository<tin_nhan>(store), ITinNhanRepository
{
    // Cảm xúc đi theo kho tin để các request cùng một app thấy chung.
    private static readonly ConditionalWeakTable<InMemoryStore<tin_nhan>, ConcurrentDictionary<(Guid, Guid), cam_xuc_tin_nhan>>
        CacKhoCamXuc = new();

    private ConcurrentDictionary<(Guid, Guid), cam_xuc_tin_nhan> CamXucs => CacKhoCamXuc.GetOrCreateValue(Store);

    public Task<IReadOnlyList<cam_xuc_tin_nhan>> DLGetCamXucAsync(
        IReadOnlyCollection<Guid> tinNhanIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<cam_xuc_tin_nhan>>(CamXucs.Values.Where(c => tinNhanIds.Contains(c.tin_nhan_id)).ToList());

    public Task DLSetCamXucAsync(
        Guid tinNhanId, Guid taiKhoanId, string? camXuc, DateTime ngayTao, CancellationToken cancellationToken)
    {
        if (camXuc is null)
        {
            CamXucs.TryRemove((tinNhanId, taiKhoanId), out _);
        }
        else
        {
            CamXucs[(tinNhanId, taiKhoanId)] =
                new() { tin_nhan_id = tinNhanId, tai_khoan_id = taiKhoanId, cam_xuc = camXuc, ngay_tao = ngayTao };
        }

        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<tin_nhan>> DLFindByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<tin_nhan>>(Store.All().Where(t => ids.Contains(t.Id)).ToList());

    public Task<tin_nhan?> DLFindByClientKeyAsync(
        Guid nguoiGuiId,
        Guid maTinNhanClient,
        CancellationToken cancellationToken) =>
        Task.FromResult(Store.All().FirstOrDefault(
            t => t.nguoi_gui_id == nguoiGuiId && t.ma_tin_nhan_client == maTinNhanClient));

    public Task<IReadOnlyList<tin_nhan>> DLGetTepAnhVideoAsync(
        Guid cuocTroChuyenId,
        int limit,
        long? truocThuTu,
        long thuTuVao,
        CancellationToken cancellationToken)
    {
        var query = Store.All().Where(t =>
            t.cuoc_tro_chuyen_id == cuocTroChuyenId
            && t.thu_tu > thuTuVao
            && t.ngay_xoa == null
            && t.tep_tin_id != null
            && (t.loai_tep == LoaiTepTinNhan.anh || t.loai_tep == LoaiTepTinNhan.video));
        if (truocThuTu.HasValue)
        {
            query = query.Where(t => t.thu_tu < truocThuTu.Value);
        }

        IReadOnlyList<tin_nhan> result = query.OrderByDescending(t => t.thu_tu).Take(Math.Clamp(limit, 1, 100)).ToList();
        return Task.FromResult(result);
    }

    public Task<IReadOnlyList<tin_nhan>> DLGetTheoCuocTroChuyenAsync(
        Guid cuocTroChuyenId,
        int limit,
        long? truocThuTu,
        long thuTuVao,
        CancellationToken cancellationToken)
    {
        var query = Store.All()
            .Where(t => t.cuoc_tro_chuyen_id == cuocTroChuyenId && t.thu_tu > thuTuVao);
        if (truocThuTu.HasValue)
        {
            query = query.Where(t => t.thu_tu < truocThuTu.Value);
        }

        var rows = query
            .OrderByDescending(t => t.thu_tu)
            .Take(Math.Clamp(limit, 1, 100))
            .ToList();
        rows.Reverse();
        IReadOnlyList<tin_nhan> result = rows;
        return Task.FromResult(result);
    }

    /// <summary>Giống unique index của MySQL: trùng (người gửi, mã client) hoặc (hội thoại, thu_tu) là ConflictException.</summary>
    public override Task DLInsertAsync(tin_nhan entity, CancellationToken cancellationToken)
    {
        lock (_insertLock)
        {
            if (Store.All().Any(t =>
                    (t.nguoi_gui_id == entity.nguoi_gui_id && t.ma_tin_nhan_client == entity.ma_tin_nhan_client)
                    || (t.cuoc_tro_chuyen_id == entity.cuoc_tro_chuyen_id && t.thu_tu == entity.thu_tu)))
            {
                throw new ConflictException();
            }

            return base.DLInsertAsync(entity, cancellationToken);
        }
    }

    private readonly object _insertLock = new();

    public Task<IReadOnlyList<tin_nhan>> DLGetThayDoiAsync(
        Guid cuocTroChuyenId,
        long sau,
        long thuTuVao,
        int limit,
        CancellationToken cancellationToken)
    {
        IReadOnlyList<tin_nhan> rows = Store.All()
            .Where(t => t.cuoc_tro_chuyen_id == cuocTroChuyenId && t.thu_tu_thay_doi > sau && t.thu_tu > thuTuVao)
            .OrderBy(t => t.thu_tu_thay_doi)
            .Take(Math.Max(limit, 1))
            .ToList();
        return Task.FromResult(rows);
    }

    public int SoLanTruyVan { get; private set; }

    public Task<IReadOnlyDictionary<Guid, tin_nhan>> DLGetTinCuoiNhieuAsync(
        IReadOnlyCollection<Guid> cuocTroChuyenIds,
        CancellationToken cancellationToken)
    {
        SoLanTruyVan++;
        IReadOnlyDictionary<Guid, tin_nhan> result = Store.All()
            .Where(t => cuocTroChuyenIds.Contains(t.cuoc_tro_chuyen_id))
            .GroupBy(t => t.cuoc_tro_chuyen_id)
            .ToDictionary(g => g.Key, g => g.OrderByDescending(t => t.thu_tu).First());
        return Task.FromResult(result);
    }

    public Task<IReadOnlyDictionary<Guid, int>> DLCountChuaDocNhieuAsync(
        Guid taiKhoanId,
        IReadOnlyCollection<Guid> cuocTroChuyenIds,
        CancellationToken cancellationToken)
    {
        SoLanTruyVan++;
        var dict = new Dictionary<Guid, int>();
        foreach (var id in cuocTroChuyenIds)
        {
            var thanhVien = thanhVienStore.Find(id, taiKhoanId);
            var ngayDocDen = thanhVien?.ngay_doc_den;
            var thuTuVao = thanhVien?.thu_tu_vao ?? 0;
            var so = Store.All().Count(t =>
                t.cuoc_tro_chuyen_id == id
                && t.thu_tu > thuTuVao
                && t.nguoi_gui_id != taiKhoanId
                && t.ngay_xoa == null
                && (!ngayDocDen.HasValue || t.ngay_gui > ngayDocDen.Value));
            if (so > 0)
            {
                dict[id] = so;
            }
        }

        return Task.FromResult<IReadOnlyDictionary<Guid, int>>(dict);
    }

    public Task<tin_nhan?> DLFindTinCuoiAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken) =>
        Task.FromResult(Store.All()
            .Where(t => t.cuoc_tro_chuyen_id == cuocTroChuyenId)
            .OrderByDescending(t => t.thu_tu)
            .FirstOrDefault());

    public Task<int> DLCountCuaNguoiGuiAsync(
        Guid cuocTroChuyenId,
        Guid nguoiGuiId,
        CancellationToken cancellationToken) =>
        Task.FromResult(Store.All().Count(
            t => t.cuoc_tro_chuyen_id == cuocTroChuyenId && t.nguoi_gui_id == nguoiGuiId && t.ngay_xoa == null));

    public Task<int> DLCountGuiTuAsync(Guid nguoiGuiId, DateTime tuNgay, CancellationToken cancellationToken) =>
        Task.FromResult(Store.All().Count(t => t.nguoi_gui_id == nguoiGuiId && t.ngay_gui >= tuNgay));

    public Task<int> DLCountChuaDocAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        DateTime? ngayDocDen,
        long thuTuVao,
        CancellationToken cancellationToken)
    {
        var count = Store.All().Count(t =>
            t.cuoc_tro_chuyen_id == cuocTroChuyenId
            && t.thu_tu > thuTuVao
            && t.nguoi_gui_id != taiKhoanId
            && t.ngay_xoa == null
            && (!ngayDocDen.HasValue || t.ngay_gui > ngayDocDen.Value));
        return Task.FromResult(count);
    }
}
