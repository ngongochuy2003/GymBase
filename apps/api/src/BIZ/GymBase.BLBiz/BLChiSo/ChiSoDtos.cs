using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLChiSo;

/// <summary>
/// Số đo học viên ghi cho một nhiệm vụ của hôm nay; mỗi lần gửi thay toàn bộ bản đã ghi. Cân nặng cần <c>can_nang_kg</c>, ảnh
/// tùy chọn. Ảnh cơ thể cần <c>anh_tep_tin_id</c>. <c>che_do_xem_anh</c> áp cho ảnh của cả hai loại: <c>rieng_tu</c> (mặc định) hoặc <c>cho_pt</c>.
/// Ảnh là file đã upload với mục đích <c>progress</c>.
/// </summary>
public sealed record ChiSoGhiDto(
    decimal? can_nang_kg = null,
    Guid? anh_tep_tin_id = null,
    string? ghi_chu = null,
    string? che_do_xem_anh = null);

public sealed record ChiSoDaLuuDto(Guid id);

public sealed record ChiSoCheDoXemDto(string che_do_xem_anh);

public sealed record ChiSoAnhDto(Guid tep_tin_id, string url);

/// <summary>Một lần ghi. <c>ghi_luc</c> là UTC, <c>tuan</c> là tuần của lộ trình lúc ghi.</summary>
public sealed record ChiSoDto(
    Guid id,
    DateTime ghi_luc,
    int tuan,
    decimal? can_nang_kg,
    string? ghi_chu,
    ChiSoAnhDto? anh,
    string che_do_xem_anh);

/// <summary>Cân nặng đầu và đích của thành viên; chỉ có khi mục tiêu của họ là cân nặng và đủ hai số.</summary>
public sealed record CanNangMucTieuDto(decimal bat_dau, decimal muc_tieu)
{
    internal static CanNangMucTieuDto? Tu(lo_trinh_thanh_vien thanhVien) => thanhVien is
    {
        chi_so_muc_tieu: ChiSoMucTieu.can_nang, gia_tri_bat_dau: { } batDau, gia_tri_muc_tieu: { } dich,
    }
        ? new CanNangMucTieuDto(batDau, dich)
        : null;
}

/// <summary>
/// Thứ màn ghi cần cho một nhiệm vụ cân nặng hoặc ảnh cơ thể của hôm nay: bản đã ghi hôm nay (để sửa) và lần ghi cùng loại
/// gần nhất trước hôm nay (để so sánh). <c>tu_tao</c>: lộ trình không có PT.
/// </summary>
public sealed record NhiemVuChiSoDto(
    Guid lich_nhiem_vu_id,
    string loai,
    string tieu_de,
    string ten_lo_trinh,
    int tuan,
    ChiSoDto? hom_nay,
    ChiSoDto? lan_truoc,
    CanNangMucTieuDto? can_nang_muc_tieu,
    bool tu_tao);
