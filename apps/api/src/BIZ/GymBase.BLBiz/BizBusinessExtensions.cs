using GymBase.Base.Auth;
using GymBase.BLBiz.BaiViet;
using GymBase.BLBiz.BLBaoCao;
using GymBase.BLBiz.BLCheckIn;
using GymBase.BLBiz.BLChiSo;
using GymBase.BLBiz.BLCuocGoi;
using GymBase.BLBiz.BLGoiDichVu;
using GymBase.BLBiz.BLXoaTaiKhoan;
using GymBase.ModuleContracts.TaiKhoan;
using GymBase.BLBiz.BLKiemDuyet;
using GymBase.BLBiz.BLLichTap;
using GymBase.BLBiz.BLLoTrinh;
using GymBase.BLBiz.BLHoSo;
using GymBase.BLBiz.BLKetBan;
using GymBase.BLBiz.BLKetNoi;
using GymBase.BLBiz.BLNguoiDung;
using GymBase.BLBiz.BLNhanTin;
using GymBase.BLBiz.BLNhatKyQuanTri;
using GymBase.BLBiz.BLPt;
using GymBase.BLBiz.BLQuyenHan;
using GymBase.BLBiz.BLTienDo;
using GymBase.BLBiz.BLTimKiem;
using GymBase.BLBiz.BLTongQuan;
using GymBase.BLBiz.BLTruyCap;
using GymBase.BLBiz.BLXacMinhPt;
using GymBase.ModuleContracts.CuocGoi;
using GymBase.ModuleContracts.KiemDuyet;
using GymBase.ModuleContracts.NhanTin;
using GymBase.ModuleContracts.QuanTri;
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
        services.AddScoped<IFileTruyCapPolicy, TinNhanFileTruyCapPolicy>();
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
        services.AddScoped<TinNhanCuocGoiService>();
        services.AddOptions<CuocGoiOptions>()
            .Bind(configuration.GetSection(CuocGoiOptions.SectionName))
            .ValidateDataAnnotations()
            .ValidateOnStart();
        services.AddScoped<CuocGoiService>();
        services.AddScoped<ICuocGoiDongKhiChan>(sp => sp.GetRequiredService<CuocGoiService>());
        services.AddSingleton<TinhTrangLiveKit>();
        services.AddScoped<CuocGoiDoiChieuService>();
        services.AddScoped<LiveKitWebhookService>();
        AddPhongGoi(services, configuration);
        services.AddScoped<HoiThoaiDoiService>();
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
        services.AddScoped<DongLoTrinhTrongService>();
        services.AddScoped<DongLoTrinhService>();
        services.AddScoped<LoTrinhNhacGioService>();
        services.AddScoped<SuaLoTrinhService>();
        services.AddScoped<LichTapService>();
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
        services.AddScoped<BaoCaoService>();
        services.AddScoped<TimKiemService>();
        services.AddScoped<IKiemDuyetHoanTatHandler, KiemDuyetHoanTatHandler>();
        services.AddScoped<IDuLieuTaiKhoan, XoaDuLieuTaiKhoanService>();
        AddQuanTri(services);
        return services;
    }

    /// <summary>Nghiệp vụ của trang quản trị.</summary>
    private static void AddQuanTri(IServiceCollection services)
    {
        services.AddScoped<NguoiDungNganService>();
        services.AddScoped<TenNguoiDungService>();
        services.AddScoped<NhatKyQuanTriService>();
        services.AddScoped<INhatKyQuanTri>(sp => sp.GetRequiredService<NhatKyQuanTriService>());
        services.AddScoped<XacMinhPtService>();
        services.AddScoped<BaiVietQuanTriService>();
        services.AddScoped<BaoCaoDoiTuongService>();
        services.AddScoped<GoiDichVuQuanTriService>();
        services.AddScoped<LoTrinhQuanTriService>();
        services.AddScoped<HoSoQuanTriService>();
        services.AddScoped<TongQuanService>();
    }

    /// <summary>Chọn cổng phòng gọi: LiveKit khi mục <c>LiveKit</c> có khóa, ngược lại bản tạm không cấp được token thật.</summary>
    private static void AddPhongGoi(IServiceCollection services, IConfiguration configuration)
    {
        services.TryAddSingleton(TimeProvider.System);
        services.Configure<LiveKitOptions>(configuration.GetSection(LiveKitOptions.SectionName));
        var livekit = configuration.GetSection(LiveKitOptions.SectionName).Get<LiveKitOptions>() ?? new LiveKitOptions();
        if (livekit.DaCauHinh)
        {
            services.AddHttpClient<IPhongGoi, LiveKitPhongGoi>(client => client.Timeout = TimeSpan.FromSeconds(10));
        }
        else
        {
            services.AddSingleton<IPhongGoi, PhongGoiTam>();
        }
    }

    /// <summary>Job nền của nhóm Biz. Tách khỏi <see cref="AddBizBusiness"/> để host test không tự chạy job.</summary>
    public static IServiceCollection AddBizWorkers(this IServiceCollection services)
    {
        services.TryAddSingleton(TimeProvider.System);
        services.AddHostedService<DongLoTrinhWorker>();
        services.AddHostedService<LoTrinhNhacGioWorker>();
        services.AddHostedService<CuocGoiWorker>();
        return services;
    }
}
