using System.Text.Json.Serialization;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLNhanTin;

public sealed record GuiTinNhanDto(
    Guid? cuoc_tro_chuyen_id,
    Guid? nguoi_nhan_id,
    Guid ma_tin_nhan_client,
    string? noi_dung,
    Guid? tep_tin_id = null);

/// <summary>
/// Một tin theo góc nhìn của người đang xem. <c>ma_tin_nhan_client</c> chỉ trả cho người gửi, để app ghép tin với bong bóng "đang gửi" kể cả
/// khi mất phản hồi của lệnh gửi.
/// </summary>
public sealed record TinNhanDto(
    Guid id,
    Guid cuoc_tro_chuyen_id,
    Guid nguoi_gui_id,
    [property: JsonConverter(typeof(JsonStringEnumConverter))] LoaiTinNhan loai_tin_nhan,
    string? noi_dung,
    DateTime ngay_gui,
    bool la_cua_toi,
    long thu_tu,
    long thu_tu_thay_doi,
    bool da_xoa,
    Guid? cuoc_goi_id = null,
    Guid? tep_tin_id = null,
    [property: JsonConverter(typeof(JsonStringEnumConverter))] LoaiTepTinNhan? loai_tep = null,
    IReadOnlyList<CamXucDto>? cam_xuc = null,
    Guid? ma_tin_nhan_client = null);

/// <summary>Một loại cảm xúc trên một tin: số người thả, và người đang xem có thả loại này không.</summary>
public sealed record CamXucDto(string cam_xuc, int so_luong, bool cua_toi);

/// <summary>Thả cảm xúc; <c>cam_xuc</c> null là bỏ cảm xúc đã thả.</summary>
public sealed record ThaCamXucDto(string? cam_xuc);

/// <summary>Dữ liệu sự kiện <c>CamXucThayDoi</c>.</summary>
public sealed record CamXucThayDoiSuKien(
    Guid id, Guid cuoc_tro_chuyen_id, long thu_tu_thay_doi, IReadOnlyList<CamXucDto> cam_xuc);

/// <summary>Kết quả tải bù: các tin đổi sau mốc, tăng dần theo <c>thu_tu_thay_doi</c>; <c>con_nua</c> là còn trang sau.</summary>
public sealed record ThayDoiTinNhanDto(IReadOnlyList<TinNhanDto> tin_nhan, bool con_nua);

/// <summary>
/// Một hội thoại trong danh sách. <c>loai_cuoc_tro_chuyen</c> là <c>truc_tiep</c> hoặc <c>nhom</c> (chuỗi). Chat 1-1 điền <c>doi_phuong_*</c>; Nhóm chat
/// để các trường đó null và điền <c>ten_nhom</c>, <c>lo_trinh_id</c>, <c>so_thanh_vien</c>, <c>chi_doc</c>.
/// </summary>
public sealed record CuocTroChuyenDto(
    Guid id,
    [property: JsonConverter(typeof(JsonStringEnumConverter))] TrangThaiHoiThoai trang_thai_hoi_thoai,
    bool la_nguoi_khoi_tao,
    Guid? doi_phuong_id,
    string? doi_phuong_ten,
    string? doi_phuong_username,
    [property: JsonConverter(typeof(JsonStringEnumConverter))] LoaiNguoiDung? doi_phuong_vai_tro,
    Guid? doi_phuong_anh_id,
    string? tin_nhan_cuoi,
    DateTime ngay_cap_nhat,
    int so_chua_doc,
    bool bi_chan,
    bool la_ban_be,
    long thu_tu_cuoi,
    DateTime? doi_phuong_doc_den,
    bool tat_thong_bao,
    string loai_cuoc_tro_chuyen = nameof(LoaiCuocTroChuyen.truc_tiep),
    string? ten_nhom = null,
    Guid? lo_trinh_id = null,
    int so_thanh_vien = 0,
    bool chi_doc = false);

/// <summary>Một thành viên Nhóm chat và mốc người đó đã xem đến (để hiện "ai đã xem" tin: <c>ngay_gui</c> không lớn hơn <c>ngay_doc_den</c>).</summary>
public sealed record ThanhVienNhomDto(
    Guid tai_khoan_id,
    string ten_hien_thi,
    Guid? anh_dai_dien_tep_tin_id,
    bool la_toi,
    bool la_pt,
    DateTime? ngay_doc_den);

/// <summary>Dữ liệu sự kiện <c>TinNhanThayDoi</c>.</summary>
public sealed record TinNhanThayDoiSuKien(Guid id, Guid cuoc_tro_chuyen_id, long thu_tu_thay_doi);

/// <summary>Dữ liệu sự kiện <c>DaDoc</c>: <c>tai_khoan_id</c> đã xem đến <c>ngay_doc_den</c>.</summary>
public sealed record DaDocSuKien(Guid cuoc_tro_chuyen_id, Guid tai_khoan_id, DateTime ngay_doc_den);

/// <summary>Dữ liệu sự kiện <c>HoiThoaiThayDoi</c>: <c>loai_thay_doi</c> là <see cref="ThanhVien"/> hoặc <see cref="TrangThai"/>.</summary>
public sealed record HoiThoaiThayDoiSuKien(Guid cuoc_tro_chuyen_id, string loai_thay_doi)
{
    /// <summary>Nhóm chat có người vào, hoặc nhóm mới có.</summary>
    internal const string ThanhVien = "thanh_vien";

    /// <summary>Tin nhắn chờ được chấp nhận, bị từ chối, hoặc mở khóa vì hai người đã kết bạn.</summary>
    internal const string TrangThai = "trang_thai";
}
