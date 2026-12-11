using System.Globalization;
using GymBase.Base.Paging;
using GymBase.DLBiz.Contract.DLKetBan;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.TestDoubles;

/// <summary>Repository kết bạn giả cho test, cùng luật lọc và thứ tự như DL thật.</summary>
public sealed class InMemoryKetBanRepository(
    InMemoryStore<ket_ban> ketBans, InMemoryHoSoNguoiDungStore? hoSos = null)
    : InMemoryBaseRepository<ket_ban>(ketBans), IKetBanRepository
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

    public Task<IReadOnlyList<Guid>> DLFindBanIdsAsync(
        Guid taiKhoanId, IReadOnlyCollection<Guid> nguoiKhacIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Guid>>(Store.All()
            .Where(k => k.trang_thai == TrangThaiKetBan.da_chap_nhan
                && (k.nguoi_gui_id == taiKhoanId || k.nguoi_nhan_id == taiKhoanId))
            .Select(k => k.nguoi_gui_id == taiKhoanId ? k.nguoi_nhan_id : k.nguoi_gui_id)
            .Where(nguoiKhacIds.Contains)
            .ToList());

    public Task<PagingResult<BanBe>> DLGetBanBePagingAsync(
        Guid taiKhoanId, PagingRequest request, CancellationToken cancellationToken)
    {
        var tatCa = Store.All()
            .Where(k => k.trang_thai == TrangThaiKetBan.da_chap_nhan
                && (k.nguoi_gui_id == taiKhoanId || k.nguoi_nhan_id == taiKhoanId))
            .Select(k => k.nguoi_gui_id == taiKhoanId ? k.nguoi_nhan_id : k.nguoi_gui_id)
            .Select(id => hoSos?.Find(id))
            .OfType<ho_so_nguoi_dung>()
            .Select(h => new BanBe(h.tai_khoan_id, h.ten_hien_thi, h.ten_nguoi_dung, h.anh_dai_dien_tep_tin_id))
            .Where(b => request.search is null || b.ten_hien_thi.Contains(request.search, StringComparison.OrdinalIgnoreCase))
            .OrderBy(b => b.ten_hien_thi, StringComparer.Create(CultureInfo.GetCultureInfo("vi-VN"), ignoreCase: true))
            .ThenBy(b => b.tai_khoan_id)
            .ToList();

        return Task.FromResult(new PagingResult<BanBe>(
            tatCa.Skip(request.Skip).Take(request.page_size).ToList(), request.page, request.page_size, tatCa.Count));
    }
}
