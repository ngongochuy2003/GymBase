namespace GymBase.BLAuth.BLXacThuc;

/// <summary>Một phiên đăng nhập còn hiệu lực, cho Admin xem.</summary>
/// <param name="lan_dung_cuoi">Lần làm mới token gần nhất; phiên chưa làm mới lần nào thì là lúc đăng nhập.</param>
/// <param name="la_phien_nay">Là phiên của chính Admin đang xem.</param>
public sealed record PhienQuanTriDto(
    Guid id, string? ten_thiet_bi, DateTime ngay_tao, DateTime lan_dung_cuoi, DateTime ngay_het_han, bool la_phien_nay);
