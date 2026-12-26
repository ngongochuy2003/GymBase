using System.ComponentModel.DataAnnotations;

namespace GymBase.BLBiz.BLNhanTin;

/// <summary>
/// Cấu hình mục <c>NhanTin</c>: giới hạn tốc độ gửi tin theo tài khoản (docs/architecture/nhan-tin-goi-dien.md, điểm nghẽn 4).
/// Giá trị mặc định chỉ khai báo ở đây; có thể ghi đè trong appsettings. Phải lớn hơn 0, sai thì app không khởi động.
/// </summary>
public sealed class NhanTinOptions
{
    public const string SectionName = "NhanTin";

    /// <summary>Số tin tối đa một tài khoản được gửi trong một cửa sổ.</summary>
    [Range(1, int.MaxValue)]
    public int GioiHanTinMoiCuaSo { get; set; } = 30;

    /// <summary>Độ dài cửa sổ trượt, tính bằng giây.</summary>
    [Range(1, int.MaxValue)]
    public int CuaSoGiay { get; set; } = 60;

    /// <summary>Mốc đã xem của một người chỉ được ghi và phát tối đa một lần trong khoảng này (giây).</summary>
    [Range(1, int.MaxValue)]
    public int KhoangGopDaDocGiay { get; set; } = 2;
}
