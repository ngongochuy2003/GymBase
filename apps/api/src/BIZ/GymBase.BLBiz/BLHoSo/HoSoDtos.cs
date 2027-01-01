using GymBase.Entities.Biz;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BLHoSo;

/// <summary>Một mục chứng chỉ hoặc thành tích hiển thị trên hồ sơ PT (lưu ở bảng <c>chung_chi_pt</c>).</summary>
public sealed record ChungChiThanhTichItem(
    string id,
    string ten,
    string noi_cap,
    string? nam = null,
    Guid? tep_tin_id = null);

/// <summary>
/// Body của <c>PUT /ho-so</c> (quy tắc: <see cref="HoSoLuuValidator"/>): một request chứa cả khối học viên và khối PT, ghi trong một transaction.
/// Khối nào bắt buộc tùy <see cref="loai_nguoi_dung"/>: <c>hoc_vien</c> cần khối học viên, <c>pt</c> cần khối PT,
/// <c>ca_hai</c> cần cả hai. Khối không thuộc vai trò: học viên không được gửi thông tin PT, PT có thể bỏ khối học viên.
/// </summary>
public sealed class HoSoLuuDto
{
    /// <summary><c>hoc_vien</c>, <c>pt</c> hoặc <c>ca_hai</c>.</summary>
    public string loai_nguoi_dung { get; init; } = string.Empty;

    /// <summary>
    /// Tên hiển thị công khai. Bỏ trống thì tạo mới lấy <c>tai_khoan.ho_ten</c>, cập nhật giữ nguyên; có gửi thì ghi.
    /// </summary>
    public string? ten_hien_thi { get; init; }

    /// <summary>Ngày sinh (<c>yyyy-MM-dd</c>), tùy chọn; có gửi thì tuổi 13–100. Riêng tư, không hiện ở hồ sơ công khai.</summary>
    public DateOnly? ngay_sinh { get; init; }

    /// <summary>Tùy chọn: <c>nam</c>, <c>nu</c>, <c>khac</c> hoặc <c>khong_muon_noi</c> (cố định, không có trong danh mục). Riêng tư như <see cref="ngay_sinh"/>.</summary>
    public string? gioi_tinh { get; init; }

    /// <summary>Khối học viên: mã trong danh mục <c>trinh_do_tap</c>. Bắt buộc với <c>hoc_vien</c> và <c>ca_hai</c>.</summary>
    public string? trinh_do_tap { get; init; }

    /// <summary>Khối học viên: mã trong danh mục <c>muc_tieu_tap_luyen</c>. Bắt buộc với <c>hoc_vien</c> và <c>ca_hai</c>.</summary>
    public string? muc_tieu_tap_luyen { get; init; }

    /// <summary>Khối học viên: chiều cao (cm), 100–250. Có một trong hai số đo thì phải có cả hai.</summary>
    public decimal? chieu_cao_cm { get; init; }

    /// <summary>Khối học viên: cân nặng (kg), 20–300.</summary>
    public decimal? can_nang_kg { get; init; }

    /// <summary>Tùy chọn: mã trong danh mục <c>khu_vuc</c>.</summary>
    public string? khu_vuc_hoat_dong { get; init; }

    /// <summary>Khối PT: mã chuyên môn, 1–10 mục. Bắt buộc với <c>pt</c> và <c>ca_hai</c>; học viên không được gửi.</summary>
    public List<string>? chuyen_mon { get; init; }

    /// <summary>Khối PT: số năm kinh nghiệm, 0–60. Bắt buộc với <c>pt</c> và <c>ca_hai</c>.</summary>
    public short? so_nam_kinh_nghiem { get; init; }

    /// <summary>
    /// Giới thiệu bản thân, tùy chọn với mọi vai trò, tối đa 1000 ký tự. Không gửi (null) hoặc gửi rỗng thì xóa; riêng lần lưu có
    /// đổi vai trò mà không gửi thì giữ nguyên.
    /// </summary>
    public string? gioi_thieu { get; init; }

    /// <summary>
    /// Khối PT: <c>file_id</c> của tệp chứng chỉ PDF đã tải lên (<c>POST /files</c>, <c>purpose = chung_chi_pt</c>), tùy chọn. Không gửi (null)
    /// thì hồ sơ không có chứng chỉ: chứng chỉ đang có bị gỡ. Học viên không được gửi.
    /// </summary>
    public Guid? chung_chi_tep_tin_id { get; init; }

    /// <summary>
    /// <c>file_id</c> của ảnh đại diện đã tải lên (<c>POST /files</c>, <c>purpose = avatar</c>), tùy chọn. Không gửi (null) thì giữ
    /// ảnh đang có.
    /// </summary>
    public Guid? anh_dai_dien_tep_tin_id { get; init; }

    /// <summary>Tên người dùng công khai (<c>@username</c>), tối đa 30 ký tự.</summary>
    public string? ten_nguoi_dung { get; init; }

    /// <summary>Khối PT: <c>online</c>, <c>offline</c> hoặc <c>ca_hai</c>.</summary>
    public string? hinh_thuc_huan_luyen { get; init; }

    /// <summary><c>file_id</c> của ảnh bìa đã tải lên, tùy chọn.</summary>
    public Guid? anh_bia_tep_tin_id { get; init; }

    /// <summary>
    /// Liên kết mạng xã hội / website: chuỗi JSON <c>{ instagram, tiktok, website }</c> hoặc URL website. Website mới phải là địa chỉ
    /// http/https (thiếu <c>https://</c> vẫn nhận); không gửi (null) thì giữ, gửi rỗng thì xóa.
    /// </summary>
    public string? lien_ket { get; init; }

    /// <summary>Có cho người khác xem chỉ số cơ thể hay không (mặc định ẩn).</summary>
    public bool? cong_khai_chi_so { get; init; }

    /// <summary>Quyền riêng tư hồ sơ: <c>cong_khai</c>, <c>ban_be</c>, <c>rieng_tu</c>.</summary>
    public string? che_do_hien_thi { get; init; }

    /// <summary>Cho phép nhận lời mời kết bạn.</summary>
    public bool? cho_phep_ket_ban { get; init; }

    /// <summary>Cho phép người khác theo dõi.</summary>
    public bool? cho_phep_theo_doi { get; init; }

    /// <summary>Khối PT: danh sách chứng chỉ và thành tích hiển thị trên hồ sơ. Năm cấp bỏ trống được, có thì từ 1950 đến năm hiện tại.</summary>
    public List<ChungChiThanhTichItem>? chung_chi_thanh_tich { get; init; }
}

/// <summary>Chỉ số cơ thể mới nhất.</summary>
public sealed record ChiSoCoTheDto(DateTime ngay_do, decimal? chieu_cao_cm, decimal? can_nang_kg);

/// <summary>Tóm tắt tiến độ đo chỉ số cơ thể thực tế của học viên trong DB.</summary>
public sealed record TienDoHoSoDto(
    decimal? can_nang_hien_tai_kg,
    decimal? chenh_lech_can_nang_kg,
    int so_lan_do,
    int so_tuan_theo_doi);

/// <summary>
/// Hồ sơ của <b>chính chủ</b> trả về sau khi xem hoặc lưu. Chưa có chỉ số cơ thể thì <see cref="chi_so_co_the"/> null.
/// <see cref="ngay_sinh"/> và <see cref="gioi_tinh"/> là riêng tư: không đưa vào DTO nào hiển thị người khác.
/// </summary>
public sealed record HoSoDto(
    string loai_nguoi_dung,
    string ten_hien_thi,
    DateOnly? ngay_sinh,
    string? gioi_tinh,
    string? trinh_do_tap,
    string? muc_tieu_tap_luyen,
    string? khu_vuc_hoat_dong,
    IReadOnlyList<string>? chuyen_mon,
    short? so_nam_kinh_nghiem,
    string? gioi_thieu,
    string trang_thai_xac_minh,
    ChiSoCoTheDto? chi_so_co_the,
    ChungChiPtDto? chung_chi,
    string? ten_nguoi_dung = null,
    string? hinh_thuc_huan_luyen = null,
    Guid? anh_dai_dien_tep_tin_id = null,
    Guid? anh_bia_tep_tin_id = null,
    string? lien_ket = null,
    bool cong_khai_chi_so = false,
    string che_do_hien_thi = "cong_khai",
    bool cho_phep_ket_ban = true,
    bool cho_phep_theo_doi = true,
    IReadOnlyList<ChungChiThanhTichItem>? chung_chi_thanh_tich = null,
    string? khu_vuc_cap_tren = null,
    string? ly_do_tu_choi = null);

/// <summary>
/// Hồ sơ hiển thị khi xem trang cá nhân của một tài khoản (chính chủ hoặc người khác).
/// Không bao giờ chứa <c>ngay_sinh</c>, <c>gioi_tinh</c>; <c>ly_do_tu_choi</c> (xác minh PT) chỉ trả cho chính chủ. Chỉ số cơ thể chỉ trả khi chính chủ hoặc <c>cong_khai_chi_so = true</c>.
/// </summary>
public sealed record HoSoCongKhaiDto(
    Guid tai_khoan_id,
    bool la_chinh_chu,
    string loai_nguoi_dung,
    string view_hien_thi,
    string ten_hien_thi,
    string? ten_nguoi_dung,
    string? gioi_thieu,
    string? khu_vuc_hoat_dong,
    Guid? anh_dai_dien_tep_tin_id,
    Guid? anh_bia_tep_tin_id,
    string? lien_ket,
    IReadOnlyList<string>? chuyen_mon,
    short? so_nam_kinh_nghiem,
    string? hinh_thuc_huan_luyen,
    string trang_thai_xac_minh,
    string? trinh_do_tap,
    string? muc_tieu_tap_luyen,
    bool cong_khai_chi_so,
    ChiSoCoTheDto? chi_so_co_the,
    int so_ban_be,
    int so_dang_theo_doi,
    int so_nguoi_theo_doi,
    string? ten_khu_vuc = null,
    IReadOnlyList<ChungChiThanhTichItem>? chung_chi_thanh_tich = null,
    int so_bai_viet = 0,
    TienDoHoSoDto? tien_do = null,
    string? ly_do_tu_choi = null);
