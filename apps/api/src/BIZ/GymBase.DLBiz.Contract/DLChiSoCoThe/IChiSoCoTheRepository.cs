using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLChiSoCoThe;

/// <summary>Truy cập bảng <c>chi_so_co_the</c>. Bảng chỉ thêm, có khóa chính riêng nên không dùng CRUD chung.</summary>
public interface IChiSoCoTheRepository
{
    /// <summary>Bản ghi mới nhất của học viên (theo <c>ngay_do</c>, sau đó <c>ngay_tao</c>); null nếu chưa có.</summary>
    Task<chi_so_co_the?> DLFindMoiNhatAsync(Guid hocVienId, CancellationToken cancellationToken);

    /// <summary>Số đo của các thành viên có <c>ngay_do</c> (UTC) từ <paramref name="tu"/> tới trước <paramref name="truoc"/>.</summary>
    Task<IReadOnlyList<chi_so_co_the>> DLFindByThanhVienAsync(
        IReadOnlyCollection<Guid> thanhVienIds, DateTime tu, DateTime truoc, CancellationToken cancellationToken);
}
