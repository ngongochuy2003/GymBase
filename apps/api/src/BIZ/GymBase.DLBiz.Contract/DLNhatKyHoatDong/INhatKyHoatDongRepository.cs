using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLNhatKyHoatDong;

/// <summary>Truy cập bảng <c>nhat_ky_hoat_dong</c> (check-in bữa ăn và buổi tập).</summary>
public interface INhatKyHoatDongRepository
{
    /// <summary>Nhật ký của các thành viên có ngày hoạt động trong khoảng, tính cả hai đầu.</summary>
    Task<IReadOnlyList<nhat_ky_hoat_dong>> DLFindByThanhVienAsync(
        IReadOnlyCollection<Guid> thanhVienIds, DateOnly tuNgay, DateOnly denNgay, CancellationToken cancellationToken);

    Task<IReadOnlyList<nhat_ky_hoat_dong>> DLFindByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken);

    /// <summary>
    /// Một trang check-in đang chờ duyệt của các thành viên, gửi trước đứng trước, kèm tổng số bản đang chờ.
    /// </summary>
    Task<(IReadOnlyList<nhat_ky_hoat_dong> Trang, int Tong)> DLFindChoDuyetAsync(
        IReadOnlyCollection<Guid> thanhVienIds, int skip, int take, CancellationToken cancellationToken);

    /// <exception cref="GymBase.Base.Exceptions.ConflictException">
    /// Thành viên đã có nhật ký cho mục lịch này trong ngày này (ràng buộc duy nhất của database).
    /// </exception>
    Task DLInsertAsync(nhat_ky_hoat_dong nhatKy, CancellationToken cancellationToken);

    /// <summary>Xóa nhật ký vừa chèn khi bước sau đó hỏng.</summary>
    Task DLDeleteAsync(Guid id, CancellationToken cancellationToken);

    /// <summary>
    /// Ghi nội dung học viên sửa hoặc đánh giá của PT cùng dòng lịch sử trong một transaction, chỉ khi bản trong database
    /// còn đúng phiên bản và trạng thái của <paramref name="banDaDoc"/>; false là không ghi.
    /// </summary>
    Task<bool> DLUpdateAsync(
        nhat_ky_hoat_dong nhatKy, nhat_ky_hoat_dong banDaDoc, lich_su_chinh_sua lichSu, CancellationToken cancellationToken);
}
