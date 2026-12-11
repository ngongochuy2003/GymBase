using GymBase.Base.Paging;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>
/// Một việc vừa xảy ra trong lộ trình. <c>loai</c> là <c>tham_gia</c>, <c>tu_choi</c>, <c>check_in</c>, <c>danh_gia</c> hoặc
/// <c>dong</c>; <c>luc</c> là UTC; <c>nguoi</c> là người làm việc đó (null khi lộ trình tự đóng vì hết hạn).
/// </summary>
public sealed record HoatDongLoTrinhDto(string id, string loai, DateTime luc, NguoiDto? nguoi, string noi_dung);

/// <summary>Một trang hoạt động, mới nhất trước.</summary>
public sealed record TrangHoatDongLoTrinhDto(IReadOnlyList<HoatDongLoTrinhDto> data, PagingMeta meta);
