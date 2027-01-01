using System.ComponentModel.DataAnnotations;

namespace GymBase.BLBiz.BLCuocGoi;

/// <summary>
/// Cấu hình mục <c>CuocGoi</c> (docs/architecture/nhan-tin-goi-dien.md, mục 2.10). Giá trị mặc định chỉ khai báo ở đây;
/// phải lớn hơn 0, sai thì app không khởi động.
/// </summary>
public sealed class CuocGoiOptions
{
    public const string SectionName = "CuocGoi";

    /// <summary>Số giây đổ chuông; hết hạn mà chưa ai nghe thì thành cuộc gọi nhỡ.</summary>
    [Range(1, int.MaxValue)]
    public int HanDoChuongGiay { get; set; } = 30;

    /// <summary>Token vào phòng sống bao lâu (giây); chỉ cần lúc vào phòng.</summary>
    [Range(1, int.MaxValue)]
    public int HanTokenGiay { get; set; } = 300;

    /// <summary>Số cuộc gọi tối đa một tài khoản được bắt đầu trong một cửa sổ.</summary>
    [Range(1, int.MaxValue)]
    public int GioiHanGoiMoiCuaSo { get; set; } = 5;

    /// <summary>Độ dài cửa sổ trượt của giới hạn bắt đầu gọi, tính bằng giây.</summary>
    [Range(1, int.MaxValue)]
    public int CuaSoGiay { get; set; } = 60;

    /// <summary>Chu kỳ worker tìm cuộc gọi quá hạn đổ chuông (giây).</summary>
    [Range(1, int.MaxValue)]
    public int ChuKyWorkerGiay { get; set; } = 5;

    /// <summary>Người đang nói mất kết nối quá số giây này mà chưa nối lại thì cuộc gọi kết thúc.</summary>
    [Range(1, int.MaxValue)]
    public int MatKetNoiToiDaGiay { get; set; } = 30;

    /// <summary>Chu kỳ worker đối chiếu cuộc gọi đang nói với danh sách phòng của LiveKit (giây).</summary>
    [Range(1, int.MaxValue)]
    public int ChuKyDoiChieuGiay { get; set; } = 30;

    /// <summary>
    /// Cuộc gọi vừa chuyển sang đang nói được chừng này giây trước khi coi việc "không thấy phòng" là lệch: LiveKit chỉ tạo phòng
    /// khi người đầu tiên vào.
    /// </summary>
    [Range(1, int.MaxValue)]
    public int ChoPhongXuatHienGiay { get; set; } = 60;

    /// <summary>Số lần đối chiếu liên tiếp không hỏi được LiveKit thì đóng mọi cuộc đang nói với kết quả lỗi.</summary>
    [Range(1, int.MaxValue)]
    public int SoLanLoiLiveKitDongCuocGoi { get; set; } = 3;

    /// <summary>Số người tối đa trong một cuộc gọi thoại nhóm. Chưa được xác nhận (mục 3 của tài liệu thiết kế), đề xuất 20.</summary>
    [Range(2, int.MaxValue)]
    public int NguoiToiDaGoiThoaiNhom { get; set; } = 20;

    /// <summary>Số người tối đa trong một cuộc gọi video nhóm.</summary>
    [Range(2, int.MaxValue)]
    public int NguoiToiDaGoiVideoNhom { get; set; } = 8;

    /// <summary>
    /// Request bắt đầu gọi chờ gửi chuông FCM tối đa chừng này giây (gọi nhóm gửi tới nhiều người); hết giờ thì phần chưa gửi
    /// được gửi lại ở nền thay vì giữ người gọi chờ.
    /// </summary>
    [Range(1, int.MaxValue)]
    public int ChoPhatChuongToiDaGiay { get; set; } = 5;
}
