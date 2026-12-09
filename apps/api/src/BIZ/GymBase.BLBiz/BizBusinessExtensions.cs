using GymBase.Base.Auth;
using GymBase.BLBiz.BaiViet;
using GymBase.BLBiz.BLCheckIn;
using GymBase.BLBiz.BLChiSo;
using GymBase.BLBiz.BLGoiDichVu;
using GymBase.BLBiz.BLLoTrinh;
using GymBase.BLBiz.BLHoSo;
using GymBase.BLBiz.BLKetBan;
using GymBase.BLBiz.BLKetNoi;
using GymBase.BLBiz.BLNhanTin;
using GymBase.BLBiz.BLPt;
using GymBase.BLBiz.BLQuyenHan;
using GymBase.BLBiz.BLTienDo;
using GymBase.BLBiz.BLTruyCap;
using GymBase.ModuleContracts.NhanTin;
using GymBase.ModuleContracts.TepTin;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace GymBase.BLBiz;

/// <summary>Đăng ký các dịch vụ nghiệp vụ nhóm BIZ vào DI container.</summary>
public static class BizBusinessExtensions
{
    /// <summary>Đăng ký nghiệp vụ của nhóm Biz. Repository của DL.Biz.MySql đăng ký bằng <c>AddBizData</c>.</summary>
    public static IServiceCollection AddBizBusiness(this IServiceCollection services, IConfiguration configuration)
    {
        services.AddScoped<BaiVietService>();
        services.AddScoped<IFileTruyCapPolicy, BaiVietFileTruyCapPolicy>();
        services.AddScoped<QuyenHanService>();
        services.AddScoped<IQuyenHanProvider>(provider => provider.GetRequiredService<QuyenHanService>());
        services.AddScoped<TruyCapService>();
        services.AddScoped<HoSoService>();
        services.AddScoped<KetNoiService>();
        services.AddOptions<NhanTinOptions>()
            .Bind(configuration.GetSection(NhanTinOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();
        services.AddScoped<NhanTinService>();
        services.AddScoped<NhomChatService>();
        services.AddScoped<INhomChatLoTrinh>(provider => provider.GetRequiredService<NhomChatService>());
        services.AddScoped<NhomChatDongBoService>();
        services.AddScoped<PtService>();
        services.AddScoped<KetBanService>();
        services.AddScoped<GoiDichVuService>();
        services.AddScoped<LoTrinhService>();
        services.AddScoped<LoTrinhNhapService>();
        services.AddScoped<LoTrinhThongBaoService>();
        services.AddScoped<NguoiLoTrinhService>();
        services.AddScoped<LoiMoiService>();
        services.AddScoped<DongLoTrinhService>();
        services.AddScoped<LoTrinhNhacGioService>();
        services.AddScoped<SuaLoTrinhService>();
        services.AddScoped<LoTrinhSaoChepService>();
        services.AddScoped<HoatDongLoTrinhService>();
        services.AddScoped<NhiemVuService>();
        services.AddScoped<IFileTruyCapPolicy, LoTrinhFileTruyCapPolicy>();
        services.AddScoped<CheckInService>();
        services.AddScoped<DanhGiaCheckInService>();
        services.AddScoped<IFileTruyCapPolicy, CheckInFileTruyCapPolicy>();
        services.AddScoped<ChiSoService>();
        services.AddScoped<IFileTruyCapPolicy, ChiSoFileTruyCapPolicy>();
        services.AddScoped<TienDoService>();
        return services;
    }

    /// <summary>Job nền của nhóm Biz. Tách khỏi <see cref="AddBizBusiness"/> để host test không tự chạy job.</summary>
    public static IServiceCollection AddBizWorkers(this IServiceCollection services)
    {
        services.TryAddSingleton(TimeProvider.System);
        services.AddHostedService<DongLoTrinhWorker>();
        services.AddHostedService<LoTrinhNhacGioWorker>();
        return services;
    }
}
