using System.Text.Json.Serialization;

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

public sealed record DanhSachBaoCaoAdminDto(
    [property: JsonPropertyName("items")] IReadOnlyList<BaoCaoDto> Items,
    [property: JsonPropertyName("total")] int Total,
    [property: JsonPropertyName("page")] int Page,
    [property: JsonPropertyName("page_size")] int PageSize);

public sealed record XuLyBaoCaoRequestDto(
    [property: JsonPropertyName("trang_thai")] string? TrangThai,
    [property: JsonPropertyName("ghi_chu_xu_ly")] string? GhiChuXuLy,
    [property: JsonPropertyName("an_khan_cap")] bool AnKhanCap = false);
