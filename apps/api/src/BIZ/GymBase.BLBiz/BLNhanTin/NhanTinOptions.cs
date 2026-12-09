namespace GymBase.BLBiz.BLNhanTin;

/// <summary>
/// Cấu hình mục <c>NhanTin</c>: giới hạn tốc độ gửi tin theo tài khoản (docs/architecture/nhan-tin-goi-dien.md, điểm nghẽn 4).
/// </summary>
public sealed class NhanTinOptions
{
    public const string SectionName = "NhanTin";

    /// <summary>Số tin tối đa một tài khoản được gửi trong một cửa sổ.</summary>
    public int GioiHanTinMoiCuaSo { get; set; } = 30;

    /// <summary>Độ dài cửa sổ trượt, tính bằng giây.</summary>
    public int CuaSoGiay { get; set; } = 60;
}
