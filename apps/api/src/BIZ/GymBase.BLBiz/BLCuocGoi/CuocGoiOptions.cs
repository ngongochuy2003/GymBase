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
}
