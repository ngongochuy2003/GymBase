using System.Text.Json.Serialization;

namespace GymBase.BLFile.BLKiemDuyet;

public sealed record TrangThaiKiemDuyetDto(
    [property: JsonPropertyName("file_id")] Guid FileId,
    [property: JsonPropertyName("trang_thai_kiem_duyet")] string TrangThaiKiemDuyet,
    [property: JsonPropertyName("ma_ly_do")] string? MaLyDo,
    [property: JsonPropertyName("thong_diep")] string ThongDiep,
    [property: JsonPropertyName("co_the_khieu_nai")] bool CoTheKhieuNai,
    [property: JsonPropertyName("da_khieu_nai")] bool DaKhieuNai,
    [property: JsonPropertyName("ngay_duyet")] DateTime? NgayDuyet);

public sealed record GuiKhieuNaiRequestDto(
    [property: JsonPropertyName("ly_do")] string? LyDo);

public sealed record KhieuNaiKetQuaDto(
    [property: JsonPropertyName("khieu_nai_id")] Guid KhieuNaiId,
    [property: JsonPropertyName("file_id")] Guid FileId,
    [property: JsonPropertyName("trang_thai")] string TrangThai,
    [property: JsonPropertyName("ngay_tao")] DateTime NgayTao);

public sealed record HangChoKiemDuyetQueryDto(
    string? LoaiMedia = null,
    string? PhamVi = null,
    string? TrangThai = null,
    int Page = 1,
    int PageSize = 20);

public sealed record MucHangChoKiemDuyetDto(
    [property: JsonPropertyName("file_id")] Guid FileId,
    [property: JsonPropertyName("nguoi_tai_len_id")] Guid NguoiTaiLenId,
    [property: JsonPropertyName("muc_dich")] string? MucDich,
    [property: JsonPropertyName("loai_mime")] string LoaiMime,
    [property: JsonPropertyName("che_do_truy_cap")] string CheDoTruyCap,
    [property: JsonPropertyName("trang_thai_kiem_duyet")] string TrangThaiKiemDuyet,
    [property: JsonPropertyName("diem_toi_da")] double? DiemToiDa,
    [property: JsonPropertyName("ma_ly_do")] string? MaLyDo,
    [property: JsonPropertyName("moc_thoi_gian_gan_co")] string? MocThoiGianGanCo,
    [property: JsonPropertyName("co_khieu_nai_mo")] bool CoKhieuNaiMo,
    [property: JsonPropertyName("muc_uu_tien")] string MucUuTien,
    [property: JsonPropertyName("ngay_tao")] DateTime NgayTao,
    [property: JsonPropertyName("nguoi_tai_len_ten")] string? NguoiTaiLenTen);

public sealed record HangChoKiemDuyetResultDto(
    [property: JsonPropertyName("items")] IReadOnlyList<MucHangChoKiemDuyetDto> Items,
    [property: JsonPropertyName("total")] int Total,
    [property: JsonPropertyName("page")] int Page,
    [property: JsonPropertyName("page_size")] int PageSize);

public sealed record LichSuKetQuaKiemDuyetDto(
    [property: JsonPropertyName("id")] Guid Id,
    [property: JsonPropertyName("model_version")] string ModelVersion,
    [property: JsonPropertyName("policy_version")] string PolicyVersion,
    [property: JsonPropertyName("diem_toi_da")] double DiemToiDa,
    [property: JsonPropertyName("ma_ly_do")] string? MaLyDo,
    [property: JsonPropertyName("moc_thoi_gian_gan_co")] string? MocThoiGianGanCo,
    [property: JsonPropertyName("quyet_dinh")] string QuyetDinh,
    [property: JsonPropertyName("nguoi_duyet_id")] Guid? NguoiDuyetId,
    [property: JsonPropertyName("ghi_chu")] string? GhiChu,
    [property: JsonPropertyName("ngay_duyet")] DateTime NgayDuyet);

public sealed record ChiTietKiemDuyetAdminDto(
    [property: JsonPropertyName("file_id")] Guid FileId,
    [property: JsonPropertyName("nguoi_tai_len_id")] Guid NguoiTaiLenId,
    [property: JsonPropertyName("loai_doi_tuong")] string? LoaiDoiTuong,
    [property: JsonPropertyName("doi_tuong_id")] Guid? DoiTuongId,
    [property: JsonPropertyName("muc_dich")] string? MucDich,
    [property: JsonPropertyName("loai_mime")] string LoaiMime,
    [property: JsonPropertyName("kich_thuoc_byte")] long KichThuocByte,
    [property: JsonPropertyName("che_do_truy_cap")] string CheDoTruyCap,
    [property: JsonPropertyName("trang_thai_kiem_duyet")] string TrangThaiKiemDuyet,
    [property: JsonPropertyName("ma_ly_do")] string? MaLyDo,
    [property: JsonPropertyName("chieu_rong")] int? ChieuRong,
    [property: JsonPropertyName("chieu_cao")] int? ChieuCao,
    [property: JsonPropertyName("thoi_luong_giay")] double? ThoiLuongGiay,
    [property: JsonPropertyName("preview_url")] string? PreviewUrl,
    [property: JsonPropertyName("preview_het_han")] DateTime? PreviewHetHan,
    [property: JsonPropertyName("khieu_nai_ly_do")] string? KhieuNaiLyDo,
    [property: JsonPropertyName("lich_su_ket_qua")] IReadOnlyList<LichSuKetQuaKiemDuyetDto> LichSuKetQua,
    [property: JsonPropertyName("nguoi_tai_len_ten")] string? NguoiTaiLenTen);

public sealed record QuyetDinhKiemDuyetRequestDto(
    [property: JsonPropertyName("hanh_dong")] string? HanhDong,
    [property: JsonPropertyName("ma_ly_do")] string? MaLyDo,
    [property: JsonPropertyName("ghi_chu")] string? GhiChu);

public sealed record ThongKeKiemDuyetDto(
    [property: JsonPropertyName("so_job_dang_cho")] int SoJobDangCho,
    [property: JsonPropertyName("cho_kiem_duyet")] int ChoKiemDuyet,
    [property: JsonPropertyName("dang_kiem_duyet")] int DangKiemDuyet,
    [property: JsonPropertyName("da_duyet")] int DaDuyet,
    [property: JsonPropertyName("can_xem_xet")] int CanXemXet,
    [property: JsonPropertyName("tu_choi")] int TuChoi,
    [property: JsonPropertyName("bi_go")] int BiGo,
    [property: JsonPropertyName("ty_le_tu_dong_phan_tram")] double TyLeTuDongPhanTram);
