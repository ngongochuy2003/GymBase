namespace GymBase.ModuleContracts.Realtime;

/// <summary>Tên các sự kiện realtime đẩy qua <see cref="IRealtimePublisher"/>; dùng chung cho nơi phát và nơi kiểm thử.</summary>
public static class SuKienRealtime
{
    /// <summary>Có tin nhắn mới gửi tới người nhận (kèm <c>thu_tu</c> để tải bù).</summary>
    public const string TinNhanMoi = "TinNhanMoi";
}
