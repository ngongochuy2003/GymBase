namespace GymBase.TestDoubles;

/// <summary>Công tắc để test ép một lần ghi database lỗi.</summary>
public sealed class GiaLapSuCo
{
    public bool LoiKhiTaoLoTrinh { get; set; }

    public bool LoiKhiSuaLoTrinh { get; set; }

    /// <summary>Request khác sửa xong trước: chạy hành động này (một lần) ngay trước lần ghi đang gọi.</summary>
    public Func<Task>? SuaLoTrinhChenNgang { get; set; }

    /// <summary>Bản sửa đã commit rồi mới mất kết nối.</summary>
    public bool LoiSauKhiGhiSuaLoTrinh { get; set; }

    /// <summary>Gắn tệp này vào đối tượng thì database lỗi.</summary>
    public Guid? LoiKhiGanTep { get; set; }

    /// <summary>Request khác vừa ghi check-in của cùng nhiệm vụ: lần chèn này bị ràng buộc duy nhất chặn.</summary>
    public bool CheckInTrungLucGhi { get; set; }

    /// <summary>Request khác sửa xong trước: chạy hành động này rồi từ chối lần ghi đang gọi.</summary>
    public Action? SuaCheckInChenNgang { get; set; }

    public bool LoiKhiTaoChiSo { get; set; }

    /// <summary>Ghi cân nặng của lộ trình cùng dòng hồ sơ thì database lỗi; cả hai cùng không được lưu.</summary>
    public bool LoiKhiGhiHoSoTuLoTrinh { get; set; }

    /// <summary>Đọc thành viên của lộ trình đã đóng thì database lỗi (mất kết nối ngay sau khi ghi việc đóng).</summary>
    public bool LoiKhiDocThanhVienSauDong { get; set; }

    /// <summary>Không đọc được danh sách lộ trình quá hạn, nên cả lượt job lỗi.</summary>
    public bool LoiKhiTimLoTrinhQuaHan { get; set; }

    /// <summary>Gỡ tệp này khỏi đối tượng đang gắn thì database lỗi.</summary>
    public Guid? LoiKhiGoTep { get; set; }
}
