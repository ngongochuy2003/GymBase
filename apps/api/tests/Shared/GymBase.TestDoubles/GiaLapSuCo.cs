namespace GymBase.TestDoubles;

/// <summary>Công tắc để test ép một lần ghi database lỗi.</summary>
public sealed class GiaLapSuCo
{
    public bool LoiKhiTaoLoTrinh { get; set; }

    /// <summary>Request khác vừa ghi check-in của cùng nhiệm vụ: lần chèn này bị ràng buộc duy nhất chặn.</summary>
    public bool CheckInTrungLucGhi { get; set; }

    /// <summary>Request khác sửa xong trước: chạy hành động này rồi từ chối lần ghi đang gọi.</summary>
    public Action? SuaCheckInChenNgang { get; set; }

    public bool LoiKhiTaoChiSo { get; set; }

    /// <summary>Gỡ tệp này khỏi đối tượng đang gắn thì database lỗi.</summary>
    public Guid? LoiKhiGoTep { get; set; }
}
