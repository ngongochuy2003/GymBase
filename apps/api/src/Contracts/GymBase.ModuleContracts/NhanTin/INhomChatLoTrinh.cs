namespace GymBase.ModuleContracts.NhanTin;

/// <summary>
/// Cách nhóm lộ trình báo cho nhắn tin biết thành viên của Lộ trình nhóm đã đổi, để Nhóm chat đi theo
/// (docs/architecture/nhan-tin-goi-dien.md, mục 1.4 và 2.8). Hiện thực nằm ở BLNhanTin và được host đăng ký.
/// </summary>
public interface INhomChatLoTrinh
{
    /// <summary>
    /// Đưa Nhóm chat của lộ trình về khớp với trạng thái thành viên trong lộ trình: tạo nhóm nếu lộ trình là nhóm mà chưa có
    /// nhóm, thêm PT và học viên đang tham gia (chưa có trong nhóm; vào nhóm thì chỉ thấy tin từ lúc vào), cho rời người đã
    /// bị chấm dứt. Học viên chưa trả lời lời mời thì chưa vào nhóm. Gọi lại là an toàn; lộ trình đơn hoặc tự tạo thì không
    /// làm gì. Không tính chuyện lộ trình đóng: nhóm của lộ trình đã đóng chỉ đọc, và người kết thúc vẫn ở trong nhóm.
    /// </summary>
    Task BLDongBoThanhVienAsync(Guid loTrinhId, CancellationToken ct = default);
}
