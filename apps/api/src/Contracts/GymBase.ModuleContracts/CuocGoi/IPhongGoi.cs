namespace GymBase.ModuleContracts.CuocGoi;

/// <summary>
/// Cổng tới phòng gọi (SFU LiveKit, ADR-5): cấp quyền vào phòng và đóng phòng. Phòng trùng <c>cuoc_goi.Id</c>, nên BL không biết
/// gì về LiveKit và test dùng bản giả. Hiện thực thật nằm ở <c>GymBase.BLBiz.BLCuocGoi.LiveKitPhongGoi</c>.
/// </summary>
public interface IPhongGoi
{
    /// <summary>
    /// False khi phòng gọi chỉ là bản tạm (chưa có LiveKit thật): không có danh sách phòng thật để đối chiếu, nên worker bỏ qua
    /// việc đối chiếu thay vì coi mọi cuộc gọi là lệch.
    /// </summary>
    bool DoiChieuDuoc { get; }

    /// <summary>
    /// Cấp thông tin để một tài khoản vào đúng một phòng. Token chỉ có quyền vào phòng đó, hạn ngắn (<paramref name="hanSong"/>),
    /// identity là <paramref name="taiKhoanId"/>; khóa bí mật của phòng gọi không bao giờ đi ra khỏi server.
    /// </summary>
    Task<ThongTinVaoPhong> TaoThongTinVaoAsync(Guid phongId, Guid taiKhoanId, TimeSpan hanSong, CancellationToken ct = default);

    /// <summary>Đóng phòng, đẩy mọi người ra. Phòng không tồn tại thì không làm gì.</summary>
    Task DongPhongAsync(Guid phongId, CancellationToken ct = default);

    /// <summary>Id các phòng đang tồn tại ở phòng gọi (tên phòng không phải Guid thì bỏ qua). Phòng gọi không trả lời thì ném lỗi.</summary>
    Task<IReadOnlyCollection<Guid>> LayDanhSachPhongAsync(CancellationToken ct = default);

    /// <summary>Tài khoản (identity) đang ở trong phòng; phòng không tồn tại thì rỗng. Phòng gọi không trả lời thì ném lỗi.</summary>
    Task<IReadOnlyCollection<Guid>> LayNguoiTrongPhongAsync(Guid phongId, CancellationToken ct = default);

    /// <summary>Đuổi một tài khoản khỏi phòng. Phòng hoặc người không có thì không làm gì.</summary>
    Task DuoiKhoiPhongAsync(Guid phongId, Guid taiKhoanId, CancellationToken ct = default);
}

/// <param name="Url">Địa chỉ signaling để app kết nối.</param>
/// <param name="Token">Token vào phòng.</param>
/// <param name="HetHanLuc">Lúc token hết hạn (UTC).</param>
public sealed record ThongTinVaoPhong(string Url, string Token, DateTime HetHanLuc);
