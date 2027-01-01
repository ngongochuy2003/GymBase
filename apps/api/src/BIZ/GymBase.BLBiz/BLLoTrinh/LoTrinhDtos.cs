using System.Text.Json;
using GymBase.Base.Paging;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>
/// Body của <c>POST /lo-trinh</c> (quy tắc: <see cref="LoTrinhTaoValidator"/>). Giờ dạng <c>HH:mm</c>, giờ Việt Nam.
/// <see cref="hoc_vien_ids"/> chỉ gồm chính người gọi là lộ trình tự tạo; loại đơn hay nhóm suy từ số người.
/// </summary>
    // TODO(ROUTE): nhận lời nhắn cho học viên khi PT-02 có ô này (spec #44, story 9).
public sealed class LoTrinhTaoDto : INoiDungLoTrinhDto
{
    /// <summary>
    /// Tùy chọn: UUID (v7) do app sinh cho một lần soạn, thành <c>id</c> của lộ trình. Mạng chậm nên app tưởng tạo hỏng rồi gửi lại
    /// cùng mã thì server trả lộ trình đã tạo, không tạo và không mời lần thứ hai.
    /// </summary>
    public Guid? ma_lo_trinh_client { get; init; }

    public string ten_lo_trinh { get; init; } = string.Empty;

    /// <summary>Mã trong danh mục <c>muc_tieu_tap_luyen</c>.</summary>
    public string muc_tieu { get; init; } = string.Empty;

    public DateOnly ngay_bat_dau { get; init; }

    public int so_tuan { get; init; }

    /// <summary>Ghi chú cho học viên.</summary>
    public string? mo_ta { get; init; }

    public Guid? anh_bia_tep_tin_id { get; init; }

    /// <summary>
    /// Chỉ số của mục tiêu tăng hoặc giảm; hiện chỉ nhận <c>can_nang</c>. Có thì phải gửi cả
    /// <see cref="gia_tri_bat_dau"/> và <see cref="gia_tri_muc_tieu"/> (kg); không có thì cả ba cùng vắng.
    /// </summary>
    public string? chi_so_muc_tieu { get; init; }

    public decimal? gia_tri_bat_dau { get; init; }

    public decimal? gia_tri_muc_tieu { get; init; }

    public List<Guid> hoc_vien_ids { get; init; } = [];

    /// <summary>Các bữa ăn lặp mỗi ngày.</summary>
    public List<BuaAnTaoDto> bua_an { get; init; } = [];

    /// <summary>Lịch tập từng tuần; tuần vắng mặt thì không có buổi tập. Lưu rồi thì các tuần độc lập.</summary>
    public List<TuanTapTaoDto> lich_tap { get; init; } = [];

    /// <summary>Số lần cân mỗi tuần (1 đến 3); null là không theo dõi.</summary>
    public int? can_nang_moi_tuan { get; init; }

    /// <summary>Chu kỳ chụp ảnh cơ thể tính bằng tuần (1, 2 hoặc 4); null là không theo dõi.</summary>
    public int? anh_moi_may_tuan { get; init; }
}

/// <summary>Phần nội dung chung của tạo và sửa lộ trình (quy tắc: <see cref="LoTrinhNoiDungRules"/>).</summary>
public interface INoiDungLoTrinhDto
{
    string ten_lo_trinh { get; }

    string muc_tieu { get; }

    string? mo_ta { get; }

    List<BuaAnTaoDto> bua_an { get; }

    List<TuanTapTaoDto> lich_tap { get; }

    int? can_nang_moi_tuan { get; }

    int? anh_moi_may_tuan { get; }
}

/// <summary>
/// Body của <c>PUT /lo-trinh/{id}</c>: cả phần sửa được, gửi gì thì kế hoạch thành đúng như vậy. <c>lich_tap</c> chỉ xét từ
/// tuần chứa ngày mai; tuần vắng mặt trong khoảng đó là không còn buổi tập. Gửi một trong các trường không được sửa
/// (<c>ngay_bat_dau</c>, <c>ngay_ket_thuc</c>, <c>so_tuan</c>, <c>loai_lo_trinh</c>, <c>hoc_vien_ids</c>) thì bị từ chối.
/// </summary>
public sealed class LoTrinhSuaDto : INoiDungLoTrinhDto
{
    public string ten_lo_trinh { get; init; } = string.Empty;

    /// <summary>Mã trong danh mục <c>muc_tieu_tap_luyen</c>.</summary>
    public string muc_tieu { get; init; } = string.Empty;

    public string? mo_ta { get; init; }

    /// <summary>null là không có ảnh bìa.</summary>
    public Guid? anh_bia_tep_tin_id { get; init; }

    public List<BuaAnTaoDto> bua_an { get; init; } = [];

    public List<TuanTapTaoDto> lich_tap { get; init; } = [];

    public int? can_nang_moi_tuan { get; init; }

    public int? anh_moi_may_tuan { get; init; }

    /// <summary><c>phien_ban</c> của bản đã nạp vào form; lộ trình đã sang phiên bản khác thì bị từ chối.</summary>
    public int phien_ban { get; init; }

    // Chỉ để biết app có gửi hay không, nên nhận mọi kiểu giá trị.
    public JsonElement? ngay_bat_dau { get; init; }

    public JsonElement? ngay_ket_thuc { get; init; }

    public JsonElement? so_tuan { get; init; }

    public JsonElement? loai_lo_trinh { get; init; }

    public JsonElement? hoc_vien_ids { get; init; }
}

/// <summary>
/// Dữ liệu nạp form sửa: kế hoạch có hiệu lực từ <c>ap_dung_tu</c> (ngày mai). <c>lich_tap</c> chỉ gồm các tuần từ
/// <c>tu_tuan</c> (tuần chứa ngày mai) trở đi, vì tuần đã qua không sửa được.
/// </summary>
public sealed record LoTrinhBanSuaDto(
    string ten_lo_trinh,
    string? muc_tieu,
    string? mo_ta,
    Guid? anh_bia_tep_tin_id,
    string? anh_bia_url,
    string loai_lo_trinh,
    DateOnly ngay_bat_dau,
    DateOnly ngay_ket_thuc,
    int so_tuan,
    DateOnly ap_dung_tu,
    int tu_tuan,
    IReadOnlyList<BuaAnBanSuaDto> bua_an,
    IReadOnlyList<TuanTapBanSuaDto> lich_tap,
    int? can_nang_moi_tuan,
    int? anh_moi_may_tuan,
    int phien_ban);

/// <summary>Nội dung để soạn lộ trình mới từ một lộ trình đã có. Ảnh là bản chép mới, chưa gắn vào đâu.</summary>
public sealed record LoTrinhSaoChepDto(
    string ten_lo_trinh,
    string? muc_tieu,
    string? mo_ta,
    Guid? anh_bia_tep_tin_id,
    string? anh_bia_url,
    int so_tuan,
    IReadOnlyList<BuaAnBanSuaDto> bua_an,
    IReadOnlyList<TuanTapBanSuaDto> lich_tap,
    int? can_nang_moi_tuan,
    int? anh_moi_may_tuan);

public sealed record BuaAnBanSuaDto(string ten, string gio, string? mo_ta, int? kcal, Guid? anh_tep_tin_id, string? anh_url);

public sealed record TuanTapBanSuaDto(int tuan, IReadOnlyList<BuoiTapBanSuaDto> buoi);

public sealed record BuoiTapBanSuaDto(
    int thu, string ten, string gio, string? nhom_co, int? thoi_luong_phut, IReadOnlyList<BaiTapBanSuaDto> bai_tap);

public sealed record BaiTapBanSuaDto(
    string ten, int so_set, string? so_lan, string? link, Guid? anh_tep_tin_id, string? anh_url);

public sealed record BuaAnTaoDto(string ten, string gio, string? mo_ta, int? kcal, Guid? anh_tep_tin_id);

public sealed record TuanTapTaoDto(int tuan, List<BuoiTapTaoDto> buoi);

/// <summary><c>thu</c> từ 1 (Thứ Hai) đến 7 (Chủ nhật).</summary>
public sealed record BuoiTapTaoDto(
    int thu, string ten, string gio, string? nhom_co, int? thoi_luong_phut, List<BaiTapTaoDto>? bai_tap);

public sealed record BaiTapTaoDto(string ten, int so_set, string? so_lan, string? link, Guid? anh_tep_tin_id);

public sealed record LoTrinhDaTaoDto(Guid id);

/// <summary>
/// Body của <c>POST /lo-trinh/{id}/dong</c> (quy tắc: <see cref="DongLoTrinhValidator"/>). <c>ket_qua</c> là
/// <c>hoan_thanh</c> hoặc <c>that_bai</c>.
/// </summary>
public sealed class DongLoTrinhDto
{
    public string ket_qua { get; init; } = string.Empty;

    public string ly_do { get; init; } = string.Empty;
}

/// <summary>Một người trong lộ trình. <c>trang_thai</c> là trạng thái thành viên.</summary>
public sealed record ThanhVienDto(Guid tai_khoan_id, string ten_hien_thi, string? anh_dai_dien_url, string trang_thai);

public sealed record NguoiDto(Guid tai_khoan_id, string ten_hien_thi, string? anh_dai_dien_url);

/// <summary>
/// Bữa ăn hoặc buổi tập hiện trên thẻ lộ trình đang chạy. <c>qua_han</c> true là bị bỏ lỡ: nhiệm vụ đến hạn gần nhất (trong
/// 7 ngày) của một người đang tham gia không có check-in. Không thì là nhiệm vụ gần nhất (trong 7 ngày tới) còn người chưa
/// gửi. <c>ngay</c>, <c>gio</c> theo giờ Việt Nam.
/// </summary>
public sealed record NhiemVuTheDto(string loai, string tieu_de, DateOnly ngay, string gio, bool qua_han);

/// <summary>Mời thêm một học viên vào lộ trình đang hoạt động.</summary>
public sealed record MoiHocVienLoTrinhDto(Guid hoc_vien_id);

/// <summary>Thẻ lộ trình ở "Lộ trình tôi quản lý". <c>tien_do</c> từ 0 đến 100 theo thời gian.</summary>
public sealed record LoTrinhQuanLyDto(
    Guid id,
    string ten_lo_trinh,
    string loai_lo_trinh,
    string trang_thai,
    bool tu_tao,
    DateOnly ngay_bat_dau,
    DateOnly ngay_ket_thuc,
    int so_tuan,
    int tien_do,
    string? ly_do_dong,
    IReadOnlyList<ThanhVienDto> thanh_vien,
    int so_check_in_cho_duyet,
    NhiemVuTheDto? nhiem_vu_tiep_theo);

/// <summary>Ba ô thống kê, tính trên cả danh sách đang lọc chứ không chỉ trang đang trả.</summary>
public sealed record ThongKeQuanLyDto(int so_hoc_vien, int so_check_in_cho_duyet, int so_buoi_tap_hom_nay);

/// <summary><c>thong_ke</c> null với người chưa phải PT đã xác minh.</summary>
public sealed record TrangLoTrinhQuanLyDto(
    IReadOnlyList<LoTrinhQuanLyDto> data, PagingMeta meta, ThongKeQuanLyDto? thong_ke);

/// <summary>Thẻ lộ trình ở "Lộ trình của tôi". <c>pt</c> null là lộ trình tự tạo.</summary>
public sealed record LoTrinhCuaToiDto(
    Guid id,
    string ten_lo_trinh,
    string loai_lo_trinh,
    string trang_thai,
    bool tu_tao,
    DateOnly ngay_bat_dau,
    DateOnly ngay_ket_thuc,
    int so_tuan,
    int tuan_hien_tai,
    int tien_do,
    string? ly_do_dong,
    string? anh_bia_url,
    NguoiDto? pt);

public sealed record LoTrinhCuaToiDanhSachDto(
    IReadOnlyList<LoTrinhCuaToiDto> loi_moi,
    IReadOnlyList<LoTrinhCuaToiDto> dang_thuc_hien,
    IReadOnlyList<LoTrinhCuaToiDto> da_ket_thuc);

/// <summary>
/// Đầu màn chi tiết lộ trình. <c>pt</c> null là lộ trình tự tạo; <c>loi_nhan</c> là lời nhắn PT gửi cho người gọi.
/// </summary>
public sealed record LoTrinhChiTietDto(
    Guid id,
    string ten_lo_trinh,
    string loai_lo_trinh,
    string trang_thai,
    bool tu_tao,
    DateOnly ngay_bat_dau,
    DateOnly ngay_ket_thuc,
    int so_tuan,
    int tuan_hien_tai,
    int tien_do,
    string? muc_tieu,
    string? mo_ta,
    string? ly_do_dong,
    string? anh_bia_url,
    NguoiDto? pt,
    IReadOnlyList<ThanhVienDto> thanh_vien,
    string? loi_nhan);

/// <summary>
/// Kế hoạch đang hiệu lực: bữa ăn xếp theo giờ, lịch tập theo tuần, số lần cân mỗi tuần và chu kỳ ảnh cơ thể tính bằng
/// tuần (null là không theo dõi).
/// </summary>
public sealed record KeHoachDto(
    IReadOnlyList<BuaAnDto> bua_an,
    IReadOnlyList<TuanTapDto> lich_tap,
    int? can_nang_moi_tuan,
    int? anh_moi_may_tuan);

public sealed record BuaAnDto(Guid id, string ten, string gio, string? mo_ta, int? kcal, string? anh_url);

public sealed record TuanTapDto(int tuan, IReadOnlyList<BuoiTapDto> buoi);

public sealed record BuoiTapDto(
    Guid id, int thu, string ten, string gio, string? nhom_co, int? thoi_luong_phut, IReadOnlyList<BaiTapDto> bai_tap);

public sealed record BaiTapDto(Guid id, string ten, int so_set, string? so_lan, string? link, string? anh_url);

/// <summary>Nội dung <c>lich_nhiem_vu.chi_tiet</c> của bữa ăn.</summary>
internal sealed record ChiTietBuaAn(string? mo_ta, int? kcal, Guid? anh_tep_tin_id);

/// <summary>Nội dung <c>lich_nhiem_vu.chi_tiet</c> của buổi tập.</summary>
internal sealed record ChiTietBuoiTap(string? nhom_co, int? thoi_luong_phut, List<ChiTietBaiTap> bai_tap);

internal sealed record ChiTietBaiTap(Guid id, string ten, int so_set, string? so_lan, string? link, Guid? anh_tep_tin_id);
