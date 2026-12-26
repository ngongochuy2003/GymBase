using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.TestDoubles;

/// <summary>Repository lộ trình giả cho test, cùng luật lọc và thứ tự như DL thật.</summary>
public sealed class InMemoryLoTrinhRepository(
    InMemoryStore<lo_trinh> loTrinhs,
    InMemoryStore<lich_nhiem_vu> lich,
    InMemoryStore<lo_trinh_thanh_vien> thanhViens,
    InMemoryStore<nhat_ky_hoat_dong> nhatKys,
    InMemoryStore<lo_trinh_nhap> nhaps,
    GiaLapSuCo suCo)
    : ILoTrinhRepository
{
    public Task DLInsertAsync(
        lo_trinh loTrinh,
        IReadOnlyCollection<lich_nhiem_vu> cacDong,
        IReadOnlyCollection<lo_trinh_thanh_vien> thanhVien,
        CancellationToken cancellationToken)
    {
        if (suCo.LoiKhiTaoLoTrinh)
        {
            throw new InvalidOperationException("Database lỗi (giả lập).");
        }

        loTrinhs.TryAdd(loTrinh);
        foreach (var dong in cacDong)
        {
            lich.TryAdd(dong);
        }

        foreach (var nguoi in thanhVien)
        {
            thanhViens.TryAdd(nguoi);
        }

        foreach (var nhap in nhaps.All().Where(n => n.nguoi_tao_id == loTrinh.nguoi_tao_id))
        {
            nhaps.TryRemove(nhap.Id);
        }

        return Task.CompletedTask;
    }

    public Task<lo_trinh?> DLGetByIdAsync(Guid id, CancellationToken cancellationToken) => Task.FromResult(loTrinhs.Find(id));

    public Task<IReadOnlyList<lo_trinh>> DLFindByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<lo_trinh>>(loTrinhs.All().Where(l => ids.Contains(l.Id)).ToList());

    public Task<IReadOnlyList<lo_trinh_thanh_vien>> DLFindThanhVienByHocVienAsync(
        Guid hocVienId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<lo_trinh_thanh_vien>>(thanhViens.All()
            .Where(t => t.hoc_vien_id == hocVienId)
            .OrderBy(t => t.ngay_moi)
            .ThenBy(t => t.Id)
            .ToList());

    public Task DLInsertThanhVienAsync(lo_trinh_thanh_vien thanhVien, bool thanhNhom, CancellationToken cancellationToken)
    {
        thanhViens.TryAdd(thanhVien);
        if (thanhNhom && loTrinhs.Find(thanhVien.lo_trinh_id) is { } loTrinh)
        {
            loTrinh.loai_lo_trinh = LoaiLoTrinh.nhom;
            loTrinhs.TryReplace(loTrinh);
        }

        return Task.CompletedTask;
    }

    public Task<bool> DLUpdatePhanHoiAsync(lo_trinh_thanh_vien thanhVien, CancellationToken cancellationToken) =>
        Task.FromResult(thanhViens.Find(thanhVien.Id)?.trang_thai == TrangThaiThanhVien.cho_chap_nhan
            && thanhViens.TryReplace(thanhVien));

    public Task<IReadOnlyList<lo_trinh_thanh_vien>?> DLUpdateDongAsync(lo_trinh loTrinh, CancellationToken cancellationToken)
    {
        if (loTrinhs.Find(loTrinh.Id)?.trang_thai != TrangThaiLoTrinh.dang_hoat_dong || !loTrinhs.TryReplace(loTrinh))
        {
            return Task.FromResult<IReadOnlyList<lo_trinh_thanh_vien>?>(null);
        }

        var vuaHuy = new HashSet<Guid>();
        foreach (var nguoi in thanhViens.All().Where(t => t.lo_trinh_id == loTrinh.Id))
        {
            if (nguoi.trang_thai == TrangThaiThanhVien.cho_chap_nhan)
            {
                vuaHuy.Add(nguoi.Id);
                nguoi.trang_thai = TrangThaiThanhVien.da_huy;
            }
            else if (nguoi.trang_thai == TrangThaiThanhVien.tham_gia)
            {
                nguoi.trang_thai = TrangThaiThanhVien.da_ket_thuc;
                nguoi.ngay_ket_thuc = loTrinh.ngay_dong;
            }
            else
            {
                continue;
            }

            thanhViens.TryReplace(nguoi);
        }

        return Task.FromResult<IReadOnlyList<lo_trinh_thanh_vien>?>(thanhViens.All()
            .Where(t => t.lo_trinh_id == loTrinh.Id
                && (t.trang_thai == TrangThaiThanhVien.da_ket_thuc
                    || (t.trang_thai == TrangThaiThanhVien.da_huy && vuaHuy.Contains(t.Id))))
            .OrderBy(t => t.ngay_moi)
            .ThenBy(t => t.Id)
            .ToList());
    }

    public async Task<bool> DLUpdateKeHoachAsync(
        lo_trinh loTrinh,
        int phienBanCu,
        IReadOnlyCollection<Guid> dongDongIds,
        DateOnly hieuLucDen,
        IReadOnlyCollection<lich_nhiem_vu> dongMoi,
        CancellationToken cancellationToken)
    {
        if (suCo.LoiKhiSuaLoTrinh)
        {
            throw new InvalidOperationException("Database lỗi (giả lập).");
        }

        if (suCo.SuaLoTrinhChenNgang is { } chenNgang)
        {
            suCo.SuaLoTrinhChenNgang = null;
            await chenNgang();
        }

        var cu = loTrinhs.Find(loTrinh.Id);
        if (cu?.trang_thai != TrangThaiLoTrinh.dang_hoat_dong || cu.phien_ban != phienBanCu || !loTrinhs.TryReplace(loTrinh))
        {
            return false;
        }

        foreach (var id in dongDongIds)
        {
            var dong = lich.Find(id)!;
            dong.hieu_luc_den = hieuLucDen;
            dong.trang_thai = TrangThaiNhiemVu.ngung;
            dong.ngay_chinh_sua = loTrinh.ngay_chinh_sua;
            dong.nguoi_chinh_sua = loTrinh.nguoi_chinh_sua;
            lich.TryReplace(dong);
        }

        foreach (var dong in dongMoi)
        {
            lich.TryAdd(dong);
        }

        return suCo.LoiSauKhiGhiSuaLoTrinh
            ? throw new InvalidOperationException("Database lỗi (giả lập).")
            : true;
    }

    public Task<IReadOnlyList<lo_trinh>> DLFindDangHoatDongAsync(CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<lo_trinh>>(
            loTrinhs.All().Where(l => l.trang_thai == TrangThaiLoTrinh.dang_hoat_dong).ToList());

    public Task<IReadOnlyList<lo_trinh>> DLFindDangHoatDongKetThucTruocAsync(
        DateOnly ngay, CancellationToken cancellationToken) =>
        suCo.LoiKhiTimLoTrinhQuaHan
            ? throw new InvalidOperationException("Database lỗi (giả lập).")
            : Task.FromResult<IReadOnlyList<lo_trinh>>(loTrinhs.All()
                .Where(l => l.trang_thai == TrangThaiLoTrinh.dang_hoat_dong && l.ngay_ket_thuc < ngay)
                .ToList());

    public Task<IReadOnlyList<lo_trinh>> DLFindByNguoiTaoAsync(
        Guid nguoiTaoId, TrangThaiLoTrinh? trangThai, DateOnly? tuNgay, DateOnly? denNgay, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<lo_trinh>>(loTrinhs.All()
            .Where(l => l.nguoi_tao_id == nguoiTaoId)
            .Where(l => trangThai is null || l.trang_thai == trangThai)
            .Where(l => tuNgay is null || l.ngay_ket_thuc is null || l.ngay_ket_thuc >= tuNgay)
            .Where(l => denNgay is null || l.ngay_bat_dau <= denNgay)
            .OrderByDescending(l => l.ngay_tao)
            .ThenByDescending(l => l.Id)
            .ToList());

    public Task<IReadOnlyList<lo_trinh>> DLFindByPtAsync(
        Guid ptId, DateOnly? tuNgay, DateOnly? denNgay, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<lo_trinh>>(loTrinhs.All()
            .Where(l => l.pt_id == ptId && l.nguoi_tao_id == ptId)
            .Where(l => tuNgay is null || l.ngay_ket_thuc is null || l.ngay_ket_thuc >= tuNgay)
            .Where(l => denNgay is null || l.ngay_bat_dau <= denNgay)
            .OrderByDescending(l => l.ngay_tao)
            .ThenByDescending(l => l.Id)
            .ToList());

    public Task<IReadOnlyList<lo_trinh_thanh_vien>> DLFindThanhVienAsync(
        IReadOnlyCollection<Guid> loTrinhIds, CancellationToken cancellationToken)
    {
        if (suCo.LoiKhiDocThanhVienSauDong
            && loTrinhs.All().Any(l => loTrinhIds.Contains(l.Id) && l.trang_thai != TrangThaiLoTrinh.dang_hoat_dong))
        {
            throw new InvalidOperationException("Database lỗi (giả lập).");
        }

        return Task.FromResult<IReadOnlyList<lo_trinh_thanh_vien>>(thanhViens.All()
            .Where(t => loTrinhIds.Contains(t.lo_trinh_id))
            .OrderBy(t => t.ngay_moi)
            .ThenBy(t => t.Id)
            .ToList());
    }

    public Task<IReadOnlyList<lich_nhiem_vu>> DLFindLichAsync(
        IReadOnlyCollection<Guid> loTrinhIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<lich_nhiem_vu>>(lich.All().Where(d => loTrinhIds.Contains(d.lo_trinh_id)).ToList());

    public Task<IReadOnlyDictionary<Guid, int>> DLCountCheckInChoDuyetAsync(
        IReadOnlyCollection<Guid> thanhVienIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyDictionary<Guid, int>>(nhatKys.All()
            .Where(n => n.trang_thai == TrangThaiNhatKy.cho_kiem_tra
                && n.lo_trinh_thanh_vien_id is { } id && thanhVienIds.Contains(id))
            .GroupBy(n => n.lo_trinh_thanh_vien_id!.Value)
            .ToDictionary(g => g.Key, g => g.Count()));

    public Task<int> DLCountPtDangHoatDongAsync(Guid ptId, CancellationToken cancellationToken) =>
        Task.FromResult(loTrinhs.All().Count(l => l.pt_id == ptId && l.trang_thai == TrangThaiLoTrinh.dang_hoat_dong));

    public Task<int> DLCountTuTaoAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        Task.FromResult(loTrinhs.All().Count(l => l.nguoi_tao_id == taiKhoanId && l.pt_id is null));
}
