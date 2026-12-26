using System.Text.Json;
using GymBase.BLBiz.BLNguoiDung;

namespace GymBase.BLBiz.BLNhatKyQuanTri;

/// <summary>Query của màn nhật ký quản trị; ô trống là không lọc.</summary>
public sealed class NhatKyQuanTriQuery
{
    public string? loai_doi_tuong { get; set; }

    public string? hanh_dong { get; set; }

    public Guid? doi_tuong_id { get; set; }

    public Guid? nguoi_thuc_hien_id { get; set; }

    /// <summary>Từ ngày (giờ Việt Nam), tính cả ngày này.</summary>
    public DateOnly? tu_ngay { get; set; }

    /// <summary>Đến ngày (giờ Việt Nam), tính cả ngày này.</summary>
    public DateOnly? den_ngay { get; set; }

    public int page { get; set; } = 1;

    public int page_size { get; set; } = 20;
}

/// <summary>Một dòng nhật ký.</summary>
/// <param name="ten_doi_tuong">Tên người khi đối tượng là tài khoản hoặc hồ sơ PT; loại khác thì null.</param>
public sealed record NhatKyQuanTriDto(
    Guid id,
    string loai_doi_tuong,
    Guid doi_tuong_id,
    string? ten_doi_tuong,
    string hanh_dong,
    NguoiDungNganDto? nguoi_thuc_hien,
    JsonElement? du_lieu_truoc,
    JsonElement? du_lieu_sau,
    DateTime ngay_thuc_hien);
