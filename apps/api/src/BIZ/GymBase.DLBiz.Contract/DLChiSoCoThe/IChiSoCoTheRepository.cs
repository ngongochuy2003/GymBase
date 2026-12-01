using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLChiSoCoThe;

/// <summary>Truy cập bảng <c>chi_so_co_the</c>. Có khóa chính riêng nên không dùng CRUD chung; chỉ số đo của lộ trình được sửa.</summary>
public interface IChiSoCoTheRepository
{
    /// <summary>Số đo hồ sơ mới nhất của học viên (theo <c>ngay_do</c>, sau đó <c>ngay_tao</c>); null nếu chưa có. Không tính số đo ghi trong
    /// lộ trình: chúng thiếu chiều cao và không theo chế độ công khai của hồ sơ.</summary>
    Task<chi_so_co_the?> DLFindMoiNhatAsync(Guid hocVienId, CancellationToken cancellationToken);

    /// <summary>Số đo của các thành viên có <c>ngay_do</c> (UTC) từ <paramref name="tu"/> tới trước <paramref name="truoc"/>.</summary>
    Task<IReadOnlyList<chi_so_co_the>> DLFindByThanhVienAsync(
        IReadOnlyCollection<Guid> thanhVienIds, DateTime tu, DateTime truoc, CancellationToken cancellationToken);

    Task<IReadOnlyList<chi_so_co_the>> DLFindByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken);

    Task DLInsertAsync(chi_so_co_the chiSo, CancellationToken cancellationToken);

    Task DLUpdateAsync(chi_so_co_the chiSo, CancellationToken cancellationToken);
}
