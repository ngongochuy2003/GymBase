namespace GymBase.ModuleContracts.KiemDuyet;

/// <summary>Thông tin tối thiểu khi một tệp tin hoàn tất kiểm duyệt hoặc đổi trạng thái kiểm duyệt.</summary>
public sealed record SuKienKiemDuyetTepTin(
    Guid TepTinId,
    Guid NguoiTaiLenId,
    string? LoaiDoiTuong,
    Guid? DoiTuongId,
    string? MucDich,
    string TrangThaiKiemDuyetMoi,
    string? MaLyDo);

/// <summary>
/// Hợp đồng để các module nghiệp vụ (<c>BLBiz</c>) phản ứng khi tệp tin được duyệt, từ chối hoặc gỡ bỏ
/// (ví dụ mở khóa bài viết, áp dụng avatar mới, đẩy SignalR cho tin nhắn, gửi thông báo cho người dùng).
/// </summary>
public interface IKiemDuyetHoanTatHandler
{
    Task BLXuLyKetQuaKiemDuyetAsync(SuKienKiemDuyetTepTin suKien, CancellationToken ct = default);
}
