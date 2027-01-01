using System.Collections.Concurrent;
using GymBase.DLBiz.Contract.DLChiSoCoThe;
using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.Entities.Biz;

namespace GymBase.TestDoubles;

/// <summary>
/// "Bảng" hồ sơ trong bộ nhớ, đăng ký singleton. Hồ sơ có khóa chính là <c>tai_khoan_id</c> nên không dùng
/// <see cref="InMemoryStore{TEntity}"/> (cần <c>Id</c>).
/// </summary>
public sealed class InMemoryHoSoNguoiDungStore
{
    private readonly ConcurrentDictionary<Guid, ho_so_nguoi_dung> _rows = new();

    public void Set(ho_so_nguoi_dung hoSo) => _rows[hoSo.tai_khoan_id] = hoSo;

    public ho_so_nguoi_dung? Find(Guid taiKhoanId) => _rows.GetValueOrDefault(taiKhoanId);

    public IReadOnlyList<ho_so_nguoi_dung> All() => _rows.Values.ToList();

    public ho_so_nguoi_dung? FindByTenNguoiDung(string tenNguoiDung) =>
        _rows.Values.FirstOrDefault(h =>
            h.ten_nguoi_dung is not null &&
            h.ten_nguoi_dung.Equals(tenNguoiDung.Trim(), StringComparison.OrdinalIgnoreCase));

    private readonly ConcurrentDictionary<Guid, ho_so_pt> _pt = new();
    private readonly ConcurrentDictionary<Guid, chung_chi_pt> _chungChi = new();

    public void SetPt(ho_so_pt hoSoPt) => _pt[hoSoPt.ho_so_id] = hoSoPt;

    public ho_so_pt? FindPt(Guid taiKhoanId) => _pt.GetValueOrDefault(taiKhoanId);

    public chung_chi_pt? FindChungChi(Guid taiKhoanId) => _chungChi.GetValueOrDefault(taiKhoanId);

    /// <summary>Đặt hoặc gỡ chứng chỉ, giữ dòng cũ khi cùng tệp như DL thật.</summary>
    public void SetChungChi(Guid taiKhoanId, chung_chi_pt? chungChi)
    {
        if (chungChi is null)
        {
            _chungChi.TryRemove(taiKhoanId, out _);
        }
        else if (FindChungChi(taiKhoanId)?.tep_tin_id != chungChi.tep_tin_id)
        {
            _chungChi[taiKhoanId] = chungChi;
        }
    }
}

/// <summary>"Bảng" chỉ số cơ thể trong bộ nhớ: bảng chỉ thêm, giữ nguyên thứ tự chèn.</summary>
public sealed class InMemoryChiSoCoTheStore
{
    private readonly List<chi_so_co_the> _rows = [];

    public void Add(chi_so_co_the chiSo)
    {
        lock (_rows)
        {
            _rows.Add(Copy(chiSo));
        }
    }

    /// <summary>Thay dòng cùng <c>Id</c>, giữ nguyên vị trí.</summary>
    public void Replace(chi_so_co_the chiSo)
    {
        lock (_rows)
        {
            _rows[_rows.FindIndex(c => c.Id == chiSo.Id)] = Copy(chiSo);
        }
    }

    public IReadOnlyList<chi_so_co_the> All()
    {
        lock (_rows)
        {
            return _rows.Select(Copy).ToList();
        }
    }

    // Bản sao để BL sửa object mà chưa gọi lưu thì dữ liệu không đổi, giống đọc từ DB thật.
    private static chi_so_co_the Copy(chi_so_co_the c) => new()
    {
        Id = c.Id,
        hoc_vien_id = c.hoc_vien_id,
        lo_trinh_thanh_vien_id = c.lo_trinh_thanh_vien_id,
        lich_nhiem_vu_id = c.lich_nhiem_vu_id,
        che_do_xem_anh = c.che_do_xem_anh,
        ngay_do = c.ngay_do,
        can_nang_kg = c.can_nang_kg,
        chieu_cao_cm = c.chieu_cao_cm,
        ty_le_mo_pct = c.ty_le_mo_pct,
        ghi_chu = c.ghi_chu,
        nguoi_nhap_id = c.nguoi_nhap_id,
        ngay_tao = c.ngay_tao,
    };
}

/// <summary>Repository hồ sơ giả cho test; lưu hồ sơ và chỉ số như một lần ghi của DL thật.</summary>
public sealed class InMemoryHoSoNguoiDungRepository(
    InMemoryHoSoNguoiDungStore hoSoStore, InMemoryChiSoCoTheStore chiSoStore) : IHoSoNguoiDungRepository
{
    public Task<ho_so_nguoi_dung?> DLFindByTaiKhoanIdAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        Task.FromResult(hoSoStore.Find(taiKhoanId) is { } hoSo ? Copy(hoSo) : null);

    public Task<IReadOnlyList<ho_so_nguoi_dung>> DLFindByTaiKhoanIdsAsync(
        IReadOnlyCollection<Guid> taiKhoanIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<ho_so_nguoi_dung>>(
            taiKhoanIds.Select(hoSoStore.Find).OfType<ho_so_nguoi_dung>().Select(Copy).ToList());

    public Task<ho_so_nguoi_dung?> DLFindByTenNguoiDungAsync(string tenNguoiDung, CancellationToken cancellationToken) =>
        Task.FromResult(hoSoStore.FindByTenNguoiDung(tenNguoiDung) is { } hoSo ? Copy(hoSo) : null);

    public Task<(IReadOnlyList<(ho_so_nguoi_dung HoSo, ho_so_pt Pt)> Items, int Total)> DLTimPtAsync(
        IReadOnlyCollection<Guid>? khuVucIds,
        string? kinhNghiem,
        string? chuyenMon,
        IReadOnlyCollection<Guid> loaiTruIds,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var loaiTru = loaiTruIds.ToHashSet();
        var list = new List<(ho_so_nguoi_dung HoSo, ho_so_pt Pt)>();

        foreach (var hoSo in hoSoStore.All())
        {
            if (hoSo.loai_nguoi_dung is not (Entities.Biz.Enums.LoaiNguoiDung.pt or Entities.Biz.Enums.LoaiNguoiDung.ca_hai))
            {
                continue;
            }

            if (hoSo.che_do_hien_thi != Entities.Biz.Enums.CheDoHienThi.cong_khai
                || loaiTru.Contains(hoSo.tai_khoan_id))
            {
                continue;
            }

            var pt = hoSoStore.FindPt(hoSo.tai_khoan_id);
            if (pt is null)
            {
                continue;
            }

            if (khuVucIds is { Count: > 0 } && (!hoSo.khu_vuc_hoat_dong_id.HasValue || !khuVucIds.Contains(hoSo.khu_vuc_hoat_dong_id.Value)))
            {
                continue;
            }

            var exp = pt.so_nam_kinh_nghiem ?? 0;
            var matchExp = kinhNghiem switch
            {
                "duoi_1_nam" => exp < 1,
                "1_3_nam" => exp is >= 1 and <= 3,
                "tren_3_nam" => exp > 3,
                _ => true,
            };
            if (!matchExp)
            {
                continue;
            }

            if (!string.IsNullOrWhiteSpace(chuyenMon)
                && (pt.chuyen_mon is null || !pt.chuyen_mon.Contains(chuyenMon.Trim(), StringComparer.OrdinalIgnoreCase)))
            {
                continue;
            }

            list.Add((Copy(hoSo), Copy(pt)));
        }

        var safePage = Math.Max(1, page);
        var safeSize = Math.Clamp(pageSize, 1, 50);
        var paged = list
            .OrderByDescending(x => x.Pt.trang_thai_xac_minh == Entities.Biz.Enums.TrangThaiXacMinh.da_xac_minh)
            .ThenByDescending(x => x.Pt.so_nam_kinh_nghiem)
            .ThenBy(x => x.HoSo.ten_hien_thi, StringComparer.OrdinalIgnoreCase)
            .ThenBy(x => x.HoSo.tai_khoan_id)
            .Skip((safePage - 1) * safeSize).Take(safeSize).ToList();
        return Task.FromResult<(IReadOnlyList<(ho_so_nguoi_dung HoSo, ho_so_pt Pt)> Items, int Total)>((paged, list.Count));
    }

    public Task<ho_so_pt?> DLFindPtByTaiKhoanIdAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        Task.FromResult(hoSoStore.FindPt(taiKhoanId) is { } hoSoPt ? Copy(hoSoPt) : null);

    public Task<IReadOnlyList<chung_chi_pt>> DLGetChungChiByHoSoIdAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<chung_chi_pt>>(hoSoStore.FindChungChi(taiKhoanId) is { } chungChi ? [chungChi] : []);

    public Task DLUpsertAsync(
        ho_so_nguoi_dung hoSo,
        ho_so_pt? hoSoPt,
        chung_chi_pt? chungChi,
        chi_so_co_the? chiSoMoi,
        CancellationToken cancellationToken,
        IReadOnlyList<chung_chi_pt>? chungChiMoiList = null)
    {
        hoSoStore.Set(Copy(hoSo));
        if (hoSoPt is not null)
        {
            hoSoStore.SetPt(Copy(hoSoPt));
            hoSoStore.SetChungChi(hoSoPt.ho_so_id, chungChi);
        }

        if (chiSoMoi is not null)
        {
            chiSoStore.Add(chiSoMoi);
        }

        return Task.CompletedTask;
    }

    /// <summary>Trả bản sao để BL sửa object mà chưa gọi lưu thì dữ liệu không đổi, giống đọc từ DB thật.</summary>
    private static ho_so_nguoi_dung Copy(ho_so_nguoi_dung hoSo) => new()
    {
        tai_khoan_id = hoSo.tai_khoan_id,
        loai_nguoi_dung = hoSo.loai_nguoi_dung,
        ten_hien_thi = hoSo.ten_hien_thi,
        ten_nguoi_dung = hoSo.ten_nguoi_dung,
        gioi_thieu = hoSo.gioi_thieu,
        ngay_sinh = hoSo.ngay_sinh,
        gioi_tinh = hoSo.gioi_tinh,
        anh_dai_dien_tep_tin_id = hoSo.anh_dai_dien_tep_tin_id,
        anh_bia_tep_tin_id = hoSo.anh_bia_tep_tin_id,
        muc_tieu_tap_luyen_id = hoSo.muc_tieu_tap_luyen_id,
        trinh_do_tap_id = hoSo.trinh_do_tap_id,
        khu_vuc_hoat_dong_id = hoSo.khu_vuc_hoat_dong_id,
        lien_ket = hoSo.lien_ket,
        cong_khai_chi_so = hoSo.cong_khai_chi_so,
        che_do_hien_thi = hoSo.che_do_hien_thi,
        cho_phep_ket_ban = hoSo.cho_phep_ket_ban,
        cho_phep_theo_doi = hoSo.cho_phep_theo_doi,
        ngay_tao = hoSo.ngay_tao,
        nguoi_tao = hoSo.nguoi_tao,
        ngay_chinh_sua = hoSo.ngay_chinh_sua,
        nguoi_chinh_sua = hoSo.nguoi_chinh_sua,
    };

    private static ho_so_pt Copy(ho_so_pt hoSoPt) => new()
    {
        ho_so_id = hoSoPt.ho_so_id,
        chuyen_mon = hoSoPt.chuyen_mon,
        so_nam_kinh_nghiem = hoSoPt.so_nam_kinh_nghiem,
        hinh_thuc_huan_luyen = hoSoPt.hinh_thuc_huan_luyen,
        trang_thai_xac_minh = hoSoPt.trang_thai_xac_minh,
        ngay_xac_minh = hoSoPt.ngay_xac_minh,
        nguoi_xac_minh_id = hoSoPt.nguoi_xac_minh_id,
        ly_do_tu_choi = hoSoPt.ly_do_tu_choi,
        ngay_tao = hoSoPt.ngay_tao,
        nguoi_tao = hoSoPt.nguoi_tao,
        ngay_chinh_sua = hoSoPt.ngay_chinh_sua,
        nguoi_chinh_sua = hoSoPt.nguoi_chinh_sua,
    };
}

/// <summary>Repository chỉ số cơ thể giả cho test.</summary>
public sealed class InMemoryChiSoCoTheRepository(InMemoryChiSoCoTheStore store, GiaLapSuCo? suCo = null) : IChiSoCoTheRepository
{
    public Task<chi_so_co_the?> DLFindMoiNhatAsync(Guid hocVienId, CancellationToken cancellationToken) =>
        Task.FromResult(store.All()
            .Where(c => c.hoc_vien_id == hocVienId && c.lo_trinh_thanh_vien_id == null)
            .OrderByDescending(c => c.ngay_do)
            .ThenByDescending(c => c.ngay_tao)
            .FirstOrDefault());

    public Task<IReadOnlyList<chi_so_co_the>> DLFindByThanhVienAsync(
        IReadOnlyCollection<Guid> thanhVienIds, DateTime tu, DateTime truoc, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<chi_so_co_the>>(store.All()
            .Where(c => c.lo_trinh_thanh_vien_id is { } id && thanhVienIds.Contains(id))
            .Where(c => c.ngay_do >= tu && c.ngay_do < truoc)
            .ToList());

    public Task<IReadOnlyList<chi_so_co_the>> DLFindByIdsAsync(
        IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<chi_so_co_the>>(store.All().Where(c => ids.Contains(c.Id)).ToList());

    public Task<chi_so_co_the?> DLFindHoSoTuLoTrinhAsync(
        Guid hocVienId, DateTime ngay, string dauHieu, CancellationToken cancellationToken) =>
        Task.FromResult(store.All().FirstOrDefault(c => c.hoc_vien_id == hocVienId && c.lo_trinh_thanh_vien_id == null
            && c.ngay_do == ngay && c.ghi_chu == dauHieu));

    public Task DLSaveCanNangLoTrinhAsync(
        chi_so_co_the chiSo, bool chiSoLaMoi, chi_so_co_the? hoSo, bool hoSoLaMoi, CancellationToken cancellationToken)
    {
        // Như transaction thật: lỗi thì chưa ghi gì.
        if (suCo?.LoiKhiGhiHoSoTuLoTrinh == true || (chiSoLaMoi && suCo?.LoiKhiTaoChiSo == true))
        {
            throw new InvalidOperationException("Database lỗi (giả lập).");
        }

        if (chiSoLaMoi)
        {
            store.Add(chiSo);
        }
        else
        {
            store.Replace(chiSo);
        }

        if (hoSo is not null)
        {
            if (hoSoLaMoi)
            {
                store.Add(hoSo);
            }
            else
            {
                store.Replace(hoSo);
            }
        }

        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<chi_so_co_the>> DLGetLichSuAsync(Guid hocVienId, int limit, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<chi_so_co_the>>(store.All()
            .Where(c => c.hoc_vien_id == hocVienId && c.lo_trinh_thanh_vien_id == null)
            .OrderByDescending(c => c.ngay_do)
            .ThenByDescending(c => c.ngay_tao)
            .Take(limit)
            .ToList());

    public Task<int> DLCountLanDoAsync(Guid hocVienId, string dauHieu, CancellationToken cancellationToken) =>
        Task.FromResult(store.All().Count(c => c.hoc_vien_id == hocVienId
            && (c.lo_trinh_thanh_vien_id == null ? c.ghi_chu != dauHieu : c.can_nang_kg != null)));

    public Task DLInsertAsync(chi_so_co_the chiSo, CancellationToken cancellationToken)
    {
        if (suCo?.LoiKhiTaoChiSo == true)
        {
            throw new InvalidOperationException("Database lỗi (giả lập).");
        }

        store.Add(chiSo);
        return Task.CompletedTask;
    }

    public Task DLUpdateAsync(chi_so_co_the chiSo, CancellationToken cancellationToken)
    {
        store.Replace(chiSo);
        return Task.CompletedTask;
    }
}
