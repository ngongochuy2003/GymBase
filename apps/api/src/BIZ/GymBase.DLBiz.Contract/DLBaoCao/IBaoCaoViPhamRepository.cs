using GymBase.Base.Crud;
using GymBase.Base.Paging;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.DLBiz.Contract.DLBaoCao;

public static class BaoCaoViPhamQueryColumns
{
    public static QueryColumns<bao_cao_vi_pham> Allowed { get; } = new QueryColumns<bao_cao_vi_pham>()
        .Add(e => e.trang_thai)
        .Add(e => e.loai_doi_tuong)
        .Add(e => e.muc_do_nghiem_trong)
        .Add(e => e.ngay_tao);
}

public interface IBaoCaoViPhamRepository : IBaseRepository<bao_cao_vi_pham>
{
    /// <summary>Kiểm tra người dùng đã có báo cáo đang mở (<c>moi</c> hoặc <c>dang_xu_ly</c>) cho đối tượng này chưa (chống report spam).</summary>
    Task<bool> DLExistsOpenReportAsync(
        Guid nguoiBaoCaoId, LoaiDoiTuongBaoCao loaiDoiTuong, Guid doiTuongId, CancellationToken ct = default);

    /// <summary>Trong các đối tượng đưa vào, những đối tượng người này đã báo cáo (mọi trạng thái), để ẩn với chính họ.</summary>
    Task<IReadOnlySet<Guid>> DLFindReportedIdsAsync(
        Guid nguoiBaoCaoId, LoaiDoiTuongBaoCao loaiDoiTuong, IReadOnlyCollection<Guid> doiTuongIds, CancellationToken ct = default);

    /// <summary>Lấy danh sách báo cáo cho Admin, ưu tiên báo cáo nghiêm trọng lên đầu.</summary>
    Task<(IReadOnlyList<bao_cao_vi_pham> Items, int Total)> DLFindForAdminAsync(
        TrangThaiBaoCao? trangThai, LoaiDoiTuongBaoCao? loaiDoiTuong, bool? chiNghiemTrong, int page, int pageSize, CancellationToken ct = default);
}
