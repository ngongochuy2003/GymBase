using GymBase.Base.Auth;

namespace GymBase.TestDoubles;

/// <summary>Họ tên lúc đăng ký của tài khoản, cho test về người chưa lập hồ sơ; tài khoản không có trong danh sách thì trả null.</summary>
public sealed class FakeTaiKhoanHoTen : ITaiKhoanHoTenProvider
{
    public Dictionary<Guid, string> HoTens { get; } = new();

    public Task<string?> BLDocHoTenAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        Task.FromResult(HoTens.GetValueOrDefault(taiKhoanId));
}
