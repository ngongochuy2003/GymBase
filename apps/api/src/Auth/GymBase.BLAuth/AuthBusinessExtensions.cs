using GymBase.ModuleContracts.TaiKhoan;
using GymBase.Base.Auth;
using GymBase.BLAuth.BLKhangCao;
using GymBase.BLAuth.BLTaiKhoan;
using GymBase.BLAuth.BLXacThuc;
using GymBase.Entities.Auth;
using Microsoft.AspNetCore.Identity;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.BLAuth;

public static class AuthBusinessExtensions
{
    /// <summary>Số vòng PBKDF2 theo khuyến nghị OWASP; mặc định của ASP.NET chỉ 100.000.</summary>
    public const int PasswordHashIterations = 600_000;

    /// <summary>Đăng ký nghiệp vụ của nhóm Auth.</summary>
    public static IServiceCollection AddAuthBusiness(this IServiceCollection services)
    {
        services.Configure<PasswordHasherOptions>(options => options.IterationCount = PasswordHashIterations);
        services.AddSingleton<IPasswordHasher<tai_khoan>, PasswordHasher<tai_khoan>>();
        services.AddSingleton<LoginThrottle>();
        services.AddSingleton<PhienHieuLucCache>();
        services.AddScoped<IPhienHieuLucProvider, PhienHieuLucService>();
        services.AddScoped<TaiKhoanService>();
        services.AddSingleton<MatKhauVerifier>();
        services.AddScoped<PhienIssuer>();
        services.AddScoped<DangNhapService>();
        services.AddScoped<PhienService>();
        services.AddScoped<MatKhauService>();
        services.AddScoped<TaiKhoanHienTaiService>();
        services.AddScoped<HaiLopService>();
        services.AddScoped<KhoaTaiKhoanService>();
        services.AddScoped<MaKhangCao>();
        services.AddScoped<KhangCaoService>();
        services.AddScoped<XoaTaiKhoanService>();
        services.AddScoped<PhienQuanTriService>();
        services.AddScoped<ITaiKhoanTraCuu, TaiKhoanTraCuuService>();
        services.AddScoped<ITaiKhoanTrangThaiProvider, TaiKhoanTrangThaiService>();
        services.AddScoped<ITaiKhoanHoTenProvider, TaiKhoanHoTenService>();
        return services;
    }
}
