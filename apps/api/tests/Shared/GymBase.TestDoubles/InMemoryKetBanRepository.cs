using System.Globalization;
using GymBase.Base.Paging;
using GymBase.DLBiz.Contract.DLKetBan;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.TestDoubles;

/// <summary>Repository kết bạn giả cho test, cùng luật lọc và thứ tự như DL thật.</summary>
public sealed class InMemoryKetBanRepository(
    InMemoryStore<ket_ban> ketBans, InMemoryHoSoNguoiDungStore hoSos)
    : IKetBanRepository
{
    public Task<IReadOnlyList<Guid>> DLFindBanIdsAsync(
        Guid taiKhoanId, IReadOnlyCollection<Guid> nguoiKhacIds, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<Guid>>(ketBans.All()
            .Where(k => k.trang_thai == TrangThaiKetBan.da_chap_nhan
                && (k.nguoi_gui_id == taiKhoanId || k.nguoi_nhan_id == taiKhoanId))
            .Select(k => k.nguoi_gui_id == taiKhoanId ? k.nguoi_nhan_id : k.nguoi_gui_id)
            .Where(nguoiKhacIds.Contains)
            .ToList());

    public Task<PagingResult<BanBe>> DLGetBanBePagingAsync(
        Guid taiKhoanId, PagingRequest request, CancellationToken cancellationToken)
    {
        var tatCa = ketBans.All()
            .Where(k => k.trang_thai == TrangThaiKetBan.da_chap_nhan
                && (k.nguoi_gui_id == taiKhoanId || k.nguoi_nhan_id == taiKhoanId))
            .Select(k => k.nguoi_gui_id == taiKhoanId ? k.nguoi_nhan_id : k.nguoi_gui_id)
            .Select(hoSos.Find)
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
