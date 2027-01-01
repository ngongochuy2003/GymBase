namespace GymBase.ModuleContracts.Realtime;

/// <summary>Tên các sự kiện realtime đẩy qua <see cref="IRealtimePublisher"/>; dùng chung cho nơi phát và nơi kiểm thử.</summary>
public static class SuKienRealtime
{
    /// <summary>Có tin nhắn mới gửi tới người nhận (kèm <c>thu_tu</c> để tải bù).</summary>
    public const string TinNhanMoi = "TinNhanMoi";

    /// <summary>Tin nhắn đổi (thu hồi): kèm <c>id</c> và <c>thu_tu_thay_doi</c> mới; app chỉ áp khi số lớn hơn số đang có.</summary>
    public const string TinNhanThayDoi = "TinNhanThayDoi";

    /// <summary>
    /// Cảm xúc trên một tin đổi: kèm <c>id</c>, <c>thu_tu_thay_doi</c> mới và <c>cam_xuc</c> tính theo người nhận sự kiện.
    /// </summary>
    public const string CamXucThayDoi = "CamXucThayDoi";

    /// <summary>Một thành viên đã xem đến mốc mới trong hội thoại.</summary>
    public const string DaDoc = "DaDoc";

    /// <summary>
    /// Hội thoại đổi (Nhóm chat có thêm người hoặc mới có nhóm; tin nhắn chờ được chấp nhận, bị từ chối hay mở khóa do kết bạn): kèm <c>cuoc_tro_chuyen_id</c> và <c>loai_thay_doi</c>;
    /// app tải lại hội thoại. Không gửi cho người đã rời.
    /// </summary>
    public const string HoiThoaiThayDoi = "HoiThoaiThayDoi";

    /// <summary>
    /// Có cuộc gọi đến: kèm <c>cuoc_goi_id</c>, <c>cuoc_tro_chuyen_id</c>, <c>nguoi_goi_id</c>, <c>ten_nguoi_goi</c>, <c>loai</c> và
    /// <c>ngay_het_han</c>. Chỉ gửi người nhận; app hiện màn gọi đến sau khi <c>GET cuoc-goi/{id}</c> xác nhận còn đổ chuông.
    /// </summary>
    public const string CuocGoiDen = "CuocGoiDen";

    /// <summary>
    /// Cuộc gọi đổi trạng thái (có máy nghe, từ chối, hủy, hết hạn, kết thúc): kèm <c>cuoc_goi_id</c>, <c>trang_thai</c>, <c>ket_qua</c>.
    /// Gửi cả hai bên; các máy khác của người nhận dùng nó để tắt chuông.
    /// </summary>
    public const string CuocGoiThayDoi = "CuocGoiThayDoi";
}
