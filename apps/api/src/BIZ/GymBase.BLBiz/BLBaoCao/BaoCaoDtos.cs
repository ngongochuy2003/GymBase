using System.Text.Json.Serialization;
using GymBase.BLBiz.BLNguoiDung;

namespace GymBase.BLBiz.BLBaoCao;

public sealed record TaoBaoCaoRequestDto(
    [property: JsonPropertyName("loai_doi_tuong")] string? LoaiDoiTuong,
    [property: JsonPropertyName("doi_tuong_id")] Guid DoiTuongId,
    [property: JsonPropertyName("ly_do")] string? LyDo,
    [property: JsonPropertyName("mo_ta")] string? MoTa,
    [property: JsonPropertyName("muc_do_nghiem_trong")] bool MucDoNghiemTrong = false);

public sealed record BaoCaoDto(
    [property: JsonPropertyName("id")] Guid Id,
    [property: JsonPropertyName("nguoi_bao_cao_id")] Guid NguoiBaoCaoId,
    [property: JsonPropertyName("loai_doi_tuong")] string LoaiDoiTuong,
    [property: JsonPropertyName("doi_tuong_id")] Guid DoiTuongId,
    [property: JsonPropertyName("ly_do")] string LyDo,
    [property: JsonPropertyName("mo_ta")] string? MoTa,
    [property: JsonPropertyName("trang_thai")] string TrangThai,
    [property: JsonPropertyName("muc_do_nghiem_trong")] bool MucDoNghiemTrong,
    [property: JsonPropertyName("nguoi_xu_ly_id")] Guid? NguoiXuLyId,
    [property: JsonPropertyName("ghi_chu_xu_ly")] string? GhiChuXuLy,
    [property: JsonPropertyName("ngay_tao")] DateTime NgayTao,
    [property: JsonPropertyName("ngay_xu_ly")] DateTime? NgayXuLy);

/// <summary>Nội dung hoặc tài khoản bị báo cáo, cho Admin xem trước khi quyết định.</summary>
/// <param name="ton_tai">false khi đối tượng đã bị xóa khỏi hệ thống.</param>
/// <param name="noi_dung">Chữ của bài viết, bình luận hoặc đúng tin nhắn bị báo cáo; không kèm tin nhắn khác trong cuộc trò chuyện.</param>
public sealed record DoiTuongBiBaoCaoDto(
    bool ton_tai,
    bool dang_hien,
    string? noi_dung,
    NguoiDungNganDto? chu_so_huu,
    Guid? bai_viet_id,
    IReadOnlyList<Guid> tep_tin_ids);

/// <summary>Báo cáo trong màn xử lý của Admin.</summary>
public sealed record BaoCaoQuanTriDto(
    Guid id,
    string loai_doi_tuong,
    Guid doi_tuong_id,
    string ly_do,
    string? mo_ta,
    string trang_thai,
    bool muc_do_nghiem_trong,
    string? ghi_chu_xu_ly,
    DateTime ngay_tao,
    DateTime? ngay_xu_ly,
    NguoiDungNganDto? nguoi_bao_cao,
    NguoiDungNganDto? nguoi_xu_ly,
    DoiTuongBiBaoCaoDto doi_tuong,
    BanChupNoiDungDto? ban_chup,
    string? bien_phap);

/// <summary>Nội dung tại lúc bị báo cáo, lưu dạng JSON trong <c>bao_cao_vi_pham.ban_chup</c>.</summary>
public sealed record BanChupNoiDungDto(Guid chu_so_huu_id, string? noi_dung, IReadOnlyList<Guid> tep_tin_ids);

public sealed record DanhSachBaoCaoAdminDto(
    [property: JsonPropertyName("items")] IReadOnlyList<BaoCaoQuanTriDto> Items,
    [property: JsonPropertyName("total")] int Total,
    [property: JsonPropertyName("page")] int Page,
    [property: JsonPropertyName("page_size")] int PageSize);

public sealed record XuLyBaoCaoRequestDto(
    [property: JsonPropertyName("trang_thai")] string? TrangThai,
    [property: JsonPropertyName("ghi_chu_xu_ly")] string? GhiChuXuLy,
    [property: JsonPropertyName("an_khan_cap")] bool AnKhanCap = false);
