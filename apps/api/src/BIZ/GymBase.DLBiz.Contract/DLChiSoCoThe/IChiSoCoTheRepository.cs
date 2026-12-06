using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLChiSoCoThe;

/// <summary>Truy cập bảng <c>chi_so_co_the</c>. Bảng chỉ thêm, có khóa chính riêng nên không dùng CRUD chung.</summary>
public interface IChiSoCoTheRepository
{
    /// <summary>Bản ghi mới nhất của học viên (theo <c>ngay_do</c>, sau đó <c>ngay_tao</c>); null nếu chưa có.</summary>
    Task<chi_so_co_the?> DLFindMoiNhatAsync(Guid hocVienId, CancellationToken cancellationToken);

    /// <summary>Lịch sử đo chỉ số cơ thể của học viên (mới nhất trước, tối đa <paramref name="limit"/> bản ghi).</summary>
    Task<IReadOnlyList<chi_so_co_the>> DLGetLichSuAsync(
        Guid hocVienId, int limit, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<chi_so_co_the>>([]);
}
