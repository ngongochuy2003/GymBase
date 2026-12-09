namespace GymBase.BLBiz.BLCuocGoi;

/// <summary>
/// Bắt đầu gọi trong một hội thoại. <c>ma_client</c> do app sinh, bấm gọi lại cùng mã thì không tạo cuộc thứ hai;
/// <c>loai</c> là <c>thoai</c> hoặc <c>video</c> (chuỗi, như các DTO nhắn tin khác).
/// </summary>
public sealed record BatDauCuocGoiDto(Guid cuoc_tro_chuyen_id, Guid ma_client, string loai);

/// <summary>
/// Nghe máy. <c>thiet_bi_id</c> (nếu có) để bấm nghe lại từ cùng thiết bị không bị coi là máy khác. <c>ma_thiet_bi</c> (mã đã gửi
/// ở <c>PUT thiet-bi</c>) để tin tắt chuông "đã có máy nghe" không gửi lại cho chính máy vừa nghe (máy đó đang ở trong cuộc gọi).
/// </summary>
public sealed record NgheCuocGoiDto(Guid? thiet_bi_id = null, string? ma_thiet_bi = null);

/// <summary>Thông tin để app kết nối phòng gọi: <c>url</c> signaling và <c>token</c> chỉ vào được đúng phòng này.</summary>
public sealed record PhongCuocGoiDto(string url, string token, DateTime het_han_token);

/// <summary>
/// Trạng thái một cuộc gọi. <c>phong</c> chỉ có khi người gọi vừa bắt đầu hoặc người nhận vừa nghe (đã được vào phòng);
/// <c>ket_qua</c> chỉ có khi <c>trang_thai = ket_thuc</c>. Gọi tới người đang bận trả về cuộc đã kết thúc với <c>ket_qua = ban</c>.
/// <c>loai</c>, <c>trang_thai</c>, <c>ket_qua</c> là chuỗi snake_case (tên giá trị enum).
/// </summary>
public sealed record CuocGoiDto(
    Guid id,
    Guid cuoc_tro_chuyen_id,
    Guid nguoi_goi_id,
    string loai,
    string trang_thai,
    string? ket_qua,
    DateTime ngay_tao,
    DateTime ngay_het_han,
    DateTime? ngay_bat_dau,
    DateTime? ngay_ket_thuc,
    bool la_nguoi_goi,
    PhongCuocGoiDto? phong);

/// <summary>Dữ liệu sự kiện <c>CuocGoiDen</c> gửi người nhận: đủ để dựng màn gọi đến, còn trạng thái thật app hỏi <c>GET cuoc-goi/{id}</c>.</summary>
public sealed record CuocGoiDenDto(
    Guid cuoc_goi_id,
    Guid cuoc_tro_chuyen_id,
    Guid nguoi_goi_id,
    string ten_nguoi_goi,
    string loai,
    DateTime ngay_het_han);

/// <summary>Dữ liệu sự kiện <c>CuocGoiThayDoi</c> gửi cả hai bên; <c>ket_qua</c> chỉ có khi <c>trang_thai = ket_thuc</c>.</summary>
public sealed record CuocGoiThayDoiDto(Guid cuoc_goi_id, string trang_thai, string? ket_qua);
