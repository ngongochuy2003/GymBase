using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLLoTrinh;

public interface ILoTrinhThanhVienRepository
{
    Task<lo_trinh_thanh_vien?> DLFindByIdAsync(Guid thanhVienId, CancellationToken cancellationToken);

    Task<lo_trinh_thanh_vien?> DLFindByLoTrinhVaHocVienAsync(
        Guid loTrinhId,
        Guid hocVienId,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<lo_trinh_thanh_vien>> DLGetByLoTrinhAsync(
        Guid loTrinhId,
        CancellationToken cancellationToken);

    Task<IReadOnlyList<lo_trinh_thanh_vien>> DLGetCuaHocVienAsync(
        Guid hocVienId,
        CancellationToken cancellationToken);

    Task DLInsertAsync(lo_trinh_thanh_vien thanhVien, CancellationToken cancellationToken);

    Task DLUpdateAsync(lo_trinh_thanh_vien thanhVien, CancellationToken cancellationToken);

    /// <summary>
    /// Chuyển các lời mời lộ trình đang <c>cho_chap_nhan</c> giữa hai tài khoản sang <c>da_huy</c>
    /// (áp dụng khi hủy kết bạn). Giữ nguyên các lộ trình đang <c>tham_gia</c>.
    /// </summary>
    Task DLHuyLoiMoiChoGiuaHaiTaiKhoanAsync(
        Guid taiKhoanA,
        Guid taiKhoanB,
        DateTime utcNow,
        string lyDo,
        CancellationToken cancellationToken);

    /// <summary>
    /// Chuyển mọi lời mời chờ hoặc thành viên đang <c>tham_gia</c> giữa hai tài khoản sang <c>cham_dut</c>
    /// (áp dụng khi chặn tài khoản). Trả Id các lộ trình vừa mất người.
    /// </summary>
    Task<IReadOnlyList<Guid>> DLChamDutGiuaHaiTaiKhoanAsync(
        Guid taiKhoanA,
        Guid taiKhoanB,
        DateTime utcNow,
        string lyDo,
        CancellationToken cancellationToken);
}
