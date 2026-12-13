namespace GymBase.ModuleContracts.CuocGoi;

/// <summary>
/// Cổng push chuông cuộc gọi (docs/architecture/nhan-tin-goi-dien.md, mục 2.11): gửi ngay FCM data ưu tiên cao tới mọi thiết bị
/// của người nhận, không qua hộp thư và hàng đợi push. Hiện thực nằm ở BLThongBao (qua <c>IPushSender</c>); test dùng bản giả.
/// Mọi hàm là cố gắng tối đa: lỗi từng thiết bị không ném ra ngoài (người nhận vẫn có sự kiện realtime và <c>GET cuoc-goi/{id}</c>).
/// </summary>
public interface IChuongGoi
{
    /// <summary>Đổ chuông trên mọi thiết bị đang hoạt động của người nhận. Token chết thì gỡ khỏi thiết bị.</summary>
    Task BLDoChuongAsync(ChuongGoiDen chuong, CancellationToken ct = default);

    /// <summary>
    /// Tắt chuông trên mọi thiết bị của người nhận (đã có máy nghe, từ chối, hủy, hết hạn). Máy đã nghe cũng nhận tin này nên
    /// app phải bỏ qua khi cuộc gọi đã là của mình.
    /// </summary>
    Task BLTatChuongAsync(Guid nguoiNhanId, Guid cuocGoiId, string trangThai, string? ketQua, CancellationToken ct = default);

    /// <summary>
    /// Đổ chuông nhiều người một lúc (gọi nhóm): đọc thiết bị bằng một truy vấn rồi gửi song song có giới hạn, nên không tốn thời gian
    /// theo từng người. Lỗi từng thiết bị chỉ ghi log. Hủy <paramref name="ct"/> thì dừng chờ (chuông là cố gắng tối đa).
    /// </summary>
    Task BLDoChuongNhieuAsync(IReadOnlyList<ChuongGoiDen> chuongs, CancellationToken ct = default);

    /// <summary>
    /// Tắt chuông của nhiều người một lúc, cùng cách làm với <see cref="BLDoChuongNhieuAsync"/>. <paramref name="boQuaMaThietBi"/> là
    /// mã thiết bị vừa nghe máy: thiết bị đó không nhận tin (nó đang ở trong cuộc gọi, tin tắt chuông sẽ cắt cuộc gọi của chính nó).
    /// </summary>
    Task BLTatChuongNhieuAsync(
        IReadOnlyCollection<Guid> nguoiNhanIds,
        Guid cuocGoiId,
        string trangThai,
        string? ketQua,
        string? boQuaMaThietBi = null,
        CancellationToken ct = default);
}

/// <param name="NguoiNhanId">Người sẽ đổ chuông (<c>tai_khoan_id</c>).</param>
/// <param name="CuocGoiId">Id cuộc gọi, cũng là khóa gộp thông báo.</param>
/// <param name="NguoiGoiId">Người gọi.</param>
/// <param name="TenNguoiGoi">Tên hiển thị của người gọi.</param>
/// <param name="Loai">Loại cuộc gọi (<c>thoai</c> hoặc <c>video</c>).</param>
/// <param name="HetHanLuc">Hạn đổ chuông (UTC); TTL của push là phần còn lại tới mốc này.</param>
public sealed record ChuongGoiDen(
    Guid NguoiNhanId,
    Guid CuocGoiId,
    Guid NguoiGoiId,
    string TenNguoiGoi,
    string Loai,
    DateTime HetHanLuc);
