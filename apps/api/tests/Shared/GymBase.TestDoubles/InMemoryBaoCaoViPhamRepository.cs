using GymBase.Base.Paging;
using GymBase.DLBiz.Contract.DLBaoCao;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.TestDoubles;

public sealed class InMemoryBaoCaoViPhamRepository(InMemoryStore<bao_cao_vi_pham> store)
    : InMemoryBaseRepository<bao_cao_vi_pham>(store), IBaoCaoViPhamRepository
{
    protected override IEnumerable<string?> GetSearchValues(bao_cao_vi_pham entity) => [entity.mo_ta, entity.ghi_chu_xu_ly];

    protected override QueryColumns<bao_cao_vi_pham> AllowedColumns => BaoCaoViPhamQueryColumns.Allowed;

    public Task<bool> DLExistsOpenReportAsync(
        Guid nguoiBaoCaoId, LoaiDoiTuongBaoCao loaiDoiTuong, Guid doiTuongId, CancellationToken ct = default) =>
        Task.FromResult(Store.All().Any(
            b => b.nguoi_bao_cao_id == nguoiBaoCaoId
                 && b.loai_doi_tuong == loaiDoiTuong
                 && b.doi_tuong_id == doiTuongId
                 && b.trang_thai is TrangThaiBaoCao.moi or TrangThaiBaoCao.dang_xu_ly));

    public Task<IReadOnlySet<Guid>> DLFindReportedIdsAsync(
        Guid nguoiBaoCaoId, LoaiDoiTuongBaoCao loaiDoiTuong, IReadOnlyCollection<Guid> doiTuongIds, CancellationToken ct = default) =>
        Task.FromResult<IReadOnlySet<Guid>>(Store.All()
            .Where(b => b.nguoi_bao_cao_id == nguoiBaoCaoId && b.loai_doi_tuong == loaiDoiTuong && doiTuongIds.Contains(b.doi_tuong_id))
            .Select(b => b.doi_tuong_id)
            .ToHashSet());

    public Task<(IReadOnlyList<bao_cao_vi_pham> Items, int Total)> DLFindForAdminAsync(
        TrangThaiBaoCao? trangThai, LoaiDoiTuongBaoCao? loaiDoiTuong, bool? chiNghiemTrong, int page, int pageSize, CancellationToken ct = default)
    {
        IEnumerable<bao_cao_vi_pham> query = Store.All();
        if (trangThai.HasValue)
        {
            query = query.Where(b => b.trang_thai == trangThai.Value);
        }

        if (loaiDoiTuong.HasValue)
        {
            query = query.Where(b => b.loai_doi_tuong == loaiDoiTuong.Value);
        }

        if (chiNghiemTrong == true)
        {
            query = query.Where(b => b.muc_do_nghiem_trong);
        }

        var list = query.OrderByDescending(b => b.muc_do_nghiem_trong).ThenBy(b => b.ngay_tao).ToList();
        var items = list.Skip((Math.Max(1, page) - 1) * Math.Clamp(pageSize, 1, 100)).Take(Math.Clamp(pageSize, 1, 100)).ToList();
        return Task.FromResult<(IReadOnlyList<bao_cao_vi_pham>, int)>((items, list.Count));
    }
}
