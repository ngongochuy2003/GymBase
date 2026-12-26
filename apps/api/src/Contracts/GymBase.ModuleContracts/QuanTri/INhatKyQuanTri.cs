namespace GymBase.ModuleContracts.QuanTri;

/// <summary>
/// Ghi nhật ký quản trị (bảng <c>lich_su_chinh_sua</c>) cho mọi nhóm mà không phải tham chiếu BLBiz. Người thực hiện lấy từ request
/// hiện tại; chạy ngoài request (job, seed) thì không ghi.
/// </summary>
public interface INhatKyQuanTri
{
    /// <summary>Ghi một việc. Gọi trong cùng <c>IGiaoDich</c> với thay đổi để không có thay đổi nào thiếu nhật ký.</summary>
    Task BLGhiAsync(MucNhatKy muc, CancellationToken cancellationToken);
}

/// <param name="LoaiDoiTuong">Tên <c>LoaiDoiTuongLichSu</c> (snake_case).</param>
/// <param name="HanhDong">Tên <c>HanhDongLichSu</c> (snake_case).</param>
/// <param name="Truoc">Giá trị trước khi đổi, ghi dạng JSON. Không đưa mật khẩu, token, email, số điện thoại hay dữ liệu sức khỏe.</param>
/// <param name="Sau">Giá trị sau khi đổi, cùng quy tắc với <paramref name="Truoc"/>.</param>
public sealed record MucNhatKy(string LoaiDoiTuong, Guid DoiTuongId, string HanhDong, object? Truoc = null, object? Sau = null);
