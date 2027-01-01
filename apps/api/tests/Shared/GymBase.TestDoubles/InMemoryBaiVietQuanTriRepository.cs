using GymBase.Base.Paging;
using GymBase.DLBiz.Contract.DLBaiVietQuanTri;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.TestDoubles;

/// <summary>Repository bài viết của trang quản trị giả cho test; chỉ đọc nội dung bị báo cáo là bài viết và bình luận.</summary>
public sealed class InMemoryBaiVietQuanTriRepository(
    InMemoryStore<bai_viet> baiViets, InMemoryStore<tuong_tac_bai_viet> tuongTacs) : IBaiVietQuanTriRepository
{
    public Task<PagingResult<DongBaiViet>> DLFindBaiVietAsync(
        TrangThaiBaiViet? trangThai, Guid? tacGiaId, PagingRequest trang, CancellationToken cancellationToken)
    {
        var rows = baiViets.All()
            .Where(b => (trangThai is null || b.trang_thai == trangThai) && (tacGiaId is null || b.tac_gia_id == tacGiaId))
            .OrderByDescending(b => b.ngay_tao)
            .Select(b => new DongBaiViet(b, 0, 0, 0))
            .ToList();
        return Task.FromResult(new PagingResult<DongBaiViet>(
            rows.Skip(trang.Skip).Take(trang.page_size).ToList(), trang.page, trang.page_size, rows.Count));
    }

    public Task<PagingResult<tuong_tac_bai_viet>> DLFindBinhLuanAsync(
        Guid? baiVietId, bool? dangHien, PagingRequest trang, CancellationToken cancellationToken)
    {
        var rows = tuongTacs.All()
            .Where(t => t.loai_tuong_tac == LoaiTuongTac.binh_luan)
            .Where(t => (baiVietId is null || t.bai_viet_id == baiVietId) && (dangHien is null || t.ngay_xoa is null == dangHien))
            .OrderByDescending(t => t.ngay_tao)
            .ToList();
        return Task.FromResult(new PagingResult<tuong_tac_bai_viet>(
            rows.Skip(trang.Skip).Take(trang.page_size).ToList(), trang.page, trang.page_size, rows.Count));
    }

    public Task<IReadOnlyList<NoiDungBiBaoCao>> DLFindNoiDungBiBaoCaoAsync(
        LoaiDoiTuongBaoCao loai, IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken)
    {
        IEnumerable<NoiDungBiBaoCao> rows = loai switch
        {
            LoaiDoiTuongBaoCao.bai_viet => ids.Select(baiViets.Find).OfType<bai_viet>().Select(b => new NoiDungBiBaoCao(
                loai, b.Id, b.tac_gia_id, b.noi_dung, b.trang_thai == TrangThaiBaiViet.da_dang, b.Id, [])),
            LoaiDoiTuongBaoCao.tuong_tac_bai_viet => ids.Select(tuongTacs.Find).OfType<tuong_tac_bai_viet>().Select(t =>
                new NoiDungBiBaoCao(loai, t.Id, t.tai_khoan_id, t.noi_dung, t.ngay_xoa is null, t.bai_viet_id, [])),
            _ => [],
        };
        return Task.FromResult<IReadOnlyList<NoiDungBiBaoCao>>(rows.ToList());
    }

    public Task<bool> DLExistsNoiDungCoTheThayAsync(
        LoaiDoiTuongBaoCao loai, Guid id, Guid nguoiXemId, CancellationToken cancellationToken)
    {
        var bai = loai switch
        {
            LoaiDoiTuongBaoCao.bai_viet => baiViets.Find(id),
            LoaiDoiTuongBaoCao.tuong_tac_bai_viet when tuongTacs.Find(id) is { } t => baiViets.Find(t.bai_viet_id),
            _ => null,
        };
        return Task.FromResult(bai is not ({ che_do_hien_thi: CheDoHienThi.rieng_tu } or { trang_thai: TrangThaiBaiViet.nhap }));
    }
}
