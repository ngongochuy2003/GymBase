using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLGoiDichVu;

/// <summary>Đọc bảng <c>goi_dich_vu</c> và <c>tai_khoan_goi</c>.</summary>
public interface IGoiDichVuRepository
{
    /// <summary>Gói tài khoản đang dùng tại <paramref name="bayGio"/> (UTC); nhiều gói còn hiệu lực thì lấy gói bắt đầu sau cùng.</summary>
    Task<goi_dich_vu?> DLFindDangDungAsync(Guid taiKhoanId, DateTime bayGio, CancellationToken cancellationToken);

    Task<goi_dich_vu?> DLFindByMaAsync(string ma, CancellationToken cancellationToken);
}
