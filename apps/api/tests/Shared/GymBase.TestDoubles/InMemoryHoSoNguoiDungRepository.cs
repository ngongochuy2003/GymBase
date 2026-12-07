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
    private readonly ConcurrentQueue<chi_so_co_the> _rows = new();

    public void Add(chi_so_co_the chiSo) => _rows.Enqueue(chiSo);

    public IReadOnlyList<chi_so_co_the> All() => _rows.ToList();
}

/// <summary>Repository hồ sơ giả cho test; lưu hồ sơ và chỉ số như một lần ghi của DL thật.</summary>
public sealed class InMemoryHoSoNguoiDungRepository(
    InMemoryHoSoNguoiDungStore hoSoStore, InMemoryChiSoCoTheStore chiSoStore) : IHoSoNguoiDungRepository
{
    public Task<ho_so_nguoi_dung?> DLFindByTaiKhoanIdAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        Task.FromResult(hoSoStore.Find(taiKhoanId) is { } hoSo ? Copy(hoSo) : null);

    public Task<ho_so_nguoi_dung?> DLFindByTenNguoiDungAsync(string tenNguoiDung, CancellationToken cancellationToken) =>
        Task.FromResult(hoSoStore.FindByTenNguoiDung(tenNguoiDung) is { } hoSo ? Copy(hoSo) : null);

    public Task<IReadOnlyList<ho_so_nguoi_dung>> DLGetByTaiKhoanIdsAsync(
        IReadOnlyCollection<Guid> taiKhoanIds,
        CancellationToken cancellationToken)
    {
        IReadOnlyList<ho_so_nguoi_dung> result = taiKhoanIds
            .Select(id => hoSoStore.Find(id))
            .Where(h => h is not null)
            .Select(h => Copy(h!))
            .ToList();
        return Task.FromResult(result);
    }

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
        var paged = list.Skip((safePage - 1) * safeSize).Take(safeSize).ToList();
        return Task.FromResult<(IReadOnlyList<(ho_so_nguoi_dung HoSo, ho_so_pt Pt)> Items, int Total)>((paged, list.Count));
    }

    public Task<ho_so_pt?> DLFindPtByTaiKhoanIdAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        Task.FromResult(hoSoStore.FindPt(taiKhoanId) is { } hoSoPt ? Copy(hoSoPt) : null);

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
public sealed class InMemoryChiSoCoTheRepository(InMemoryChiSoCoTheStore store) : IChiSoCoTheRepository
{
    public Task<chi_so_co_the?> DLFindMoiNhatAsync(Guid hocVienId, CancellationToken cancellationToken) =>
        Task.FromResult(store.All()
            .Where(c => c.hoc_vien_id == hocVienId)
            .OrderByDescending(c => c.ngay_do)
            .ThenByDescending(c => c.ngay_tao)
            .FirstOrDefault());
}
