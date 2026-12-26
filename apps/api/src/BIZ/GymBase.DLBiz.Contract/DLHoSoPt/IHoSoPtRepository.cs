using GymBase.Base.Paging;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.DLBiz.Contract.DLHoSoPt;

/// <summary>Một PT trong danh sách xác minh.</summary>
public sealed record DongHoSoPt(ho_so_nguoi_dung HoSo, ho_so_pt Pt, int SoChungChi);

/// <summary>Đọc và đổi trạng thái xác minh của PT cho màn quản trị. Hồ sơ đã chuyển hẳn sang học viên thì không tính là PT.</summary>
public interface IHoSoPtRepository
{
    /// <summary>
    /// PT theo trạng thái xác minh, tìm theo tên hiển thị hoặc tên người dùng. Chờ lâu nhất trước (<c>ngay_chinh_sua</c>, chưa có
    /// thì <c>ngay_tao</c>).
    /// </summary>
    Task<PagingResult<DongHoSoPt>> DLFindTheoTrangThaiAsync(
        IReadOnlyCollection<TrangThaiXacMinh> trangThais, PagingRequest trang, CancellationToken cancellationToken);

    /// <summary>
    /// Đổi trạng thái một cách nguyên tử: chỉ thành công khi hồ sơ đang ở một trong <paramref name="tu"/>, nên hai Admin cùng bấm
    /// thì chỉ một người thắng.
    /// </summary>
    Task<bool> DLDoiTrangThaiAsync(
        Guid hoSoId,
        IReadOnlyCollection<TrangThaiXacMinh> tu,
        TrangThaiXacMinh sang,
        string? lyDo,
        Guid nguoiXacMinhId,
        DateTime luc,
        CancellationToken cancellationToken);
}
