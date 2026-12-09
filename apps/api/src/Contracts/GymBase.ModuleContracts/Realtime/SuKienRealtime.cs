namespace GymBase.ModuleContracts.Realtime;

/// <summary>Tên các sự kiện realtime đẩy qua <see cref="IRealtimePublisher"/>; dùng chung cho nơi phát và nơi kiểm thử.</summary>
public static class SuKienRealtime
{
    /// <summary>Có tin nhắn mới gửi tới người nhận (kèm <c>thu_tu</c> để tải bù).</summary>
    public const string TinNhanMoi = "TinNhanMoi";

    /// <summary>Tin nhắn đổi (thu hồi): kèm <c>id</c> và <c>thu_tu_thay_doi</c> mới; app chỉ áp khi số lớn hơn số đang có.</summary>
    public const string TinNhanThayDoi = "TinNhanThayDoi";

    /// <summary>Một thành viên đã xem đến mốc mới trong hội thoại.</summary>
    public const string DaDoc = "DaDoc";

    /// <summary>
    /// Hội thoại đổi (Nhóm chat có thêm người hoặc mới có nhóm): kèm <c>cuoc_tro_chuyen_id</c> và <c>loai_thay_doi</c>;
    /// app tải lại hội thoại. Không gửi cho người đã rời.
    /// </summary>
    public const string HoiThoaiThayDoi = "HoiThoaiThayDoi";
}
