using GymBase.Base.Crud;
using GymBase.Base.Paging;
using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLGoiDichVu;

/// <summary>Truy cập bảng <c>tai_khoan_goi</c>: tài khoản nào dùng gói nào, trong khoảng thời gian nào.</summary>
public interface ITaiKhoanGoiRepository : IBaseRepository<tai_khoan_goi>
{
    /// <summary>Mọi lần gán gói của một tài khoản, mới nhất trước.</summary>
    Task<IReadOnlyList<tai_khoan_goi>> DLFindByTaiKhoanAsync(Guid taiKhoanId, CancellationToken cancellationToken);

    /// <summary>Các lần gán còn hiệu lực của một gói, sắp hết hạn trước rồi tới gói không thời hạn.</summary>
    Task<PagingResult<tai_khoan_goi>> DLFindDangDungAsync(
        Guid goiDichVuId, DateTime bayGio, PagingRequest trang, CancellationToken cancellationToken);

    /// <summary>Kết thúc mọi gói còn hiệu lực hoặc chưa bắt đầu của tài khoản tại <paramref name="luc"/>. Trả số dòng đã đổi.</summary>
    Task<int> DLKetThucTatCaAsync(Guid taiKhoanId, DateTime luc, string? nguoiChinhSua, CancellationToken cancellationToken);
}
