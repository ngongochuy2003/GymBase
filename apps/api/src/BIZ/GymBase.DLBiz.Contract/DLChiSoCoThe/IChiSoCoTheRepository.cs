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

    /// <summary>
    /// Dòng hồ sơ (không gắn lộ trình) do việc ghi cân nặng trong lộ trình tạo ra, của ngày <paramref name="ngay"/> (UTC); null
    /// nếu chưa có. Nhận ra bằng <c>ghi_chu</c> bằng <paramref name="dauHieu"/>.
    /// </summary>
    Task<chi_so_co_the?> DLFindHoSoTuLoTrinhAsync(
        Guid hocVienId, DateTime ngay, string dauHieu, CancellationToken cancellationToken);

    /// <summary>
    /// Trong một transaction: ghi số đo của lộ trình (thêm hoặc sửa) và dòng hồ sơ đi kèm (thêm, sửa, hoặc null là không đổi).
    /// Lỗi thì cả hai cùng không được lưu.
    /// </summary>
    Task DLSaveCanNangLoTrinhAsync(
        chi_so_co_the chiSo, bool chiSoLaMoi, chi_so_co_the? hoSo, bool hoSoLaMoi, CancellationToken cancellationToken);

    Task DLInsertAsync(chi_so_co_the chiSo, CancellationToken cancellationToken);

    Task DLUpdateAsync(chi_so_co_the chiSo, CancellationToken cancellationToken);

    /// <summary>
    /// Số đo hồ sơ của học viên, mới nhất trước, tối đa <paramref name="limit"/> dòng. Không tính số đo ghi trong lộ trình (xem
    /// <see cref="DLFindMoiNhatAsync"/>): cân nặng ghi ở đó đã có dòng hồ sơ đi kèm.
    /// </summary>
    Task<IReadOnlyList<chi_so_co_the>> DLGetLichSuAsync(Guid hocVienId, int limit, CancellationToken cancellationToken);

    /// <summary>
    /// Số lần đo của học viên: mỗi lần lưu số đo ở hồ sơ và mỗi lần ghi cân nặng trong lộ trình tính một. Dòng hồ sơ đi kèm lần
    /// ghi trong lộ trình (<c>ghi_chu</c> bằng <paramref name="dauHieu"/>) không tính lại.
    /// </summary>
    Task<int> DLCountLanDoAsync(Guid hocVienId, string dauHieu, CancellationToken cancellationToken);
}
