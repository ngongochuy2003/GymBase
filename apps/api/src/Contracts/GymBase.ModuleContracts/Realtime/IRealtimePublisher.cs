namespace GymBase.ModuleContracts.Realtime;

/// <summary>
/// Cách các nhóm (nhắn tin, cuộc gọi) đẩy sự kiện tức thì tới app mà không phải tham chiếu SignalR.
/// Host hiện thực bằng SignalR (docs/architecture/nhan-tin-goi-dien.md, mục 2.7). Đẩy là cố gắng tối đa: app mất kết nối
/// thì không nhận được, và phải tải bù qua REST hoặc nhận push. Nên chỉ gọi sau khi dữ liệu đã COMMIT.
/// </summary>
public interface IRealtimePublisher
{
    /// <summary>
    /// Gửi một sự kiện tới mọi thiết bị đang kết nối của tài khoản. Client không tự xin vào nhóm nên không có đường nghe lén.
    /// Tài khoản không có kết nối nào thì không có gì xảy ra.
    /// </summary>
    /// <param name="taiKhoanId">Người nhận (<c>tai_khoan_id</c>).</param>
    /// <param name="suKien">Tên sự kiện, ví dụ <c>TinNhanMoi</c>.</param>
    /// <param name="duLieu">Dữ liệu đi kèm, được serialize thành JSON.</param>
    Task PhatAsync(Guid taiKhoanId, string suKien, object duLieu, CancellationToken ct = default);
}
