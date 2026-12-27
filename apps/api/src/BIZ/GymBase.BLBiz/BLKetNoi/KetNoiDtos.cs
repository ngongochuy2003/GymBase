using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLKetNoi;

public static class TrangThaiKetNoiText
{
    public const string ChuaKetBan = "chua_ket_ban";
    public const string DaGuiLoiMoi = "da_gui_loi_moi";
    public const string NhanLoiMoi = "nhan_loi_moi";
    public const string BanBe = "ban_be";
}

public sealed record TrangThaiKetNoiDto(
    Guid tai_khoan_id,
    string trang_thai_ket_ban,
    Guid? loi_moi_id,
    bool dang_theo_doi,
    bool duoc_theo_doi,
    bool da_chan,
    bool bi_chan);

public sealed record NguoiKetNoiDto(
    Guid tai_khoan_id,
    string ten_hien_thi,
    string? ten_nguoi_dung,
    string loai_nguoi_dung,
    Guid? anh_dai_dien_tep_tin_id,
    string trang_thai_ket_ban,
    Guid? loi_moi_id,
    bool dang_theo_doi,
    bool duoc_theo_doi);

public sealed record TongQuanKetNoiDto(
    int so_ban_be,
    int so_dang_theo_doi,
    int so_nguoi_theo_doi);

public sealed record NguoiDaChanDto(
    Guid tai_khoan_id,
    string ten_hien_thi,
    Guid? anh_dai_dien_tep_tin_id);
