using GymBase.Base.Paging;
using GymBase.DLAuth.Contract.DLKhangCao;
using GymBase.Entities.Auth;
using GymBase.Entities.Auth.Enums;

namespace GymBase.TestDoubles;

/// <summary>Repository kháng cáo giả cho test.</summary>
public sealed class InMemoryKhangCaoRepository(InMemoryStore<khang_cao> store)
    : InMemoryBaseRepository<khang_cao>(store), IKhangCaoRepository
{
    public Task<khang_cao?> DLFindMoiNhatAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        Task.FromResult(Store.All().Where(k => k.tai_khoan_id == taiKhoanId).OrderByDescending(k => k.ngay_tao).FirstOrDefault());

    public Task<PagingResult<khang_cao>> DLGetPageByTrangThaiAsync(
        TrangThaiKhangCao? trangThai, PagingRequest trang, CancellationToken cancellationToken)
    {
        var tatCa = Store.All().Where(k => trangThai is null || k.trang_thai == trangThai)
            .OrderByDescending(k => k.ngay_tao).ToList();
        return Task.FromResult(new PagingResult<khang_cao>(
            tatCa.Skip(trang.Skip).Take(trang.page_size).ToList(), trang.page, trang.page_size, tatCa.Count));
    }

    public Task DLCloseChoDuyetAsync(Guid taiKhoanId, Guid? nguoiXuLyId, DateTime luc, CancellationToken cancellationToken)
    {
        foreach (var don in Store.All().Where(k => k.tai_khoan_id == taiKhoanId && k.trang_thai == TrangThaiKhangCao.cho_duyet).ToList())
        {
            don.trang_thai = TrangThaiKhangCao.chap_nhan;
            don.nguoi_xu_ly_id = nguoiXuLyId;
            don.ngay_xu_ly = luc;
            Store.TryReplace(don);
        }

        return Task.CompletedTask;
    }

    public async Task DLDeleteAllOfUserAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        foreach (var don in Store.All().Where(k => k.tai_khoan_id == taiKhoanId).ToList())
        {
            await DLDeleteAsync(don.Id, cancellationToken);
        }
    }
}
