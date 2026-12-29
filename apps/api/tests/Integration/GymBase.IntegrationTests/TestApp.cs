using System.Net.Http.Headers;
using GymBase.API.Webhooks;
using GymBase.API.Realtime;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using GymBase.Base.Hosting;
using GymBase.Base.Logging;
using GymBase.BLAuth;
using GymBase.BLAuth.BLTaiKhoan;
using GymBase.BLBiz;
using GymBase.BLBiz.BaiViet;
using GymBase.DLBiz.Contract;
using GymBase.BLDI;
using GymBase.BLFile.BLFiles;
using GymBase.BLFile.BLProcessing;
using GymBase.BLFile.BLStorage;
using GymBase.DLFile.Contract;
using GymBase.ModuleContracts.TepTin;
using GymBase.DLAuth.Contract.DLDangNhapNgoai;
using GymBase.DLAuth.Contract.DLPhienDangNhap;
using GymBase.DLAuth.Contract.DLTaiKhoan;
using GymBase.DLBiz.Contract.DLChanTaiKhoan;
using GymBase.DLBiz.Contract.DLCuocGoi;
using GymBase.DLBiz.Contract.DLChiSoCoThe;
using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.DLBiz.Contract.DLKetBan;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.DLBiz.Contract.DLTheoDoi;
using GymBase.DLDI.Contract.DLDanhMuc;
using GymBase.DLThongBao.Contract;
using GymBase.ModuleContracts.ThongBao;
using GymBase.BLThongBao.BLThongBao;
using GymBase.Entities.Auth;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;

namespace GymBase.IntegrationTests
{
    /// <summary>
    /// App chạy trên TestServer với cấu hình giống GymBase.API (route theo kênh, xử lý lỗi, người dùng mock)
    /// và các controller thử trong assembly test.
    /// </summary>
    internal static class TestApp
    {
        public const string AllowedOrigin = "https://admin.gymbase.test";

        /// <summary>Khóa ký chỉ dùng trong test (Base64 của 32 byte).</summary>
        public const string SigningKey = "dGVzdC1vbmx5LXNpZ25pbmcta2V5LTMyLWJ5dGVzLWxvbmc=";

        public const string WebhookApiKey = "khoa-api-test";
        public const string WebhookApiSecret = "bi-mat-bi-mat-bi-mat-bi-mat-32";

        /// <param name="mySqlConnectionString">
        /// Khác null: thay các repository trong bộ nhớ bằng repository EF thật trên MySQL (xem <c>MySqlFactAttribute</c>);
        /// phòng gọi, chuông và bộ phát realtime vẫn là bản giả.
        /// </param>
        /// <param name="cauHinhThem">Chạy sau cùng, để test thay hoặc chỉnh dịch vụ (ví dụ phòng gọi LiveKit thật).</param>
        public static async Task<WebApplication> StartAsync(string? mySqlConnectionString = null, Action<IServiceCollection>? cauHinhThem = null)
        {
            var builder = WebApplication.CreateBuilder(new WebApplicationOptions { EnvironmentName = Environments.Production });
            builder.Logging.ClearProviders();
            builder.WebHost.UseTestServer();
            builder.Configuration[$"{AppApiExtensions.CorsOriginsSection}:0"] = AllowedOrigin;
            builder.Configuration["Jwt:SigningKey"] = SigningKey;
            builder.Services.AddAppApi(
                    builder.Configuration,
                    typeof(TaiKhoanService).Assembly,
                    typeof(BaiVietService).Assembly,
                    typeof(GymBase.BLDI.BLDanhMuc.DanhMucQuanTriService).Assembly,
                    typeof(GymBase.BLThongBao.BLDotThongBao.DotThongBaoService).Assembly)
                .AddApplicationPart(typeof(TestApp).Assembly)
                .AddApplicationPart(typeof(GymBase.API.Controllers.AuthController).Assembly);
            builder.Services.AddSingleton<IAuthorizationMiddlewareResultHandler, GymBase.API.ProfileRequiredResultHandler>();
            builder.Services.AddAuthBusiness();
            builder.Services.AddBizBusiness(builder.Configuration);
            builder.Services.Configure<PasswordHasherOptions>(options => options.IterationCount = 1_000);
            builder.Services.AddSingleton(typeof(InMemoryStore<>));
            builder.Services.AddSingleton<RecordingAuditLogWriter>();
            builder.Services.AddSingleton<IAuditLogWriter>(services => services.GetRequiredService<RecordingAuditLogWriter>());
            builder.Services.AddScoped<ITaiKhoanRepository, InMemoryTaiKhoanRepository>();
            builder.Services.AddScoped<IPhienDangNhapRepository, InMemoryPhienDangNhapRepository>();
            builder.Services.AddScoped<GymBase.DLAuth.Contract.DLKhangCao.IKhangCaoRepository, InMemoryKhangCaoRepository>();
            // Chứng chỉ PT: dùng ChungChiPtService thật trên tep_tin trong bộ nhớ và kho lưu trữ giả.
            builder.Services.AddScoped<ITepTinRepository, InMemoryTepTinRepository>();
            builder.Services.AddScoped<IKiemDuyetJobRepository, InMemoryKiemDuyetJobRepository>();
            builder.Services.AddScoped<IKetQuaKiemDuyetRepository, InMemoryKetQuaKiemDuyetRepository>();
            builder.Services.AddScoped<IKhieuNaiKiemDuyetRepository, InMemoryKhieuNaiKiemDuyetRepository>();
            builder.Services.AddSingleton<FakeFileStorage>();
            builder.Services.AddSingleton<IStorageResolver>(services => new FakeStorageResolver(services.GetRequiredService<FakeFileStorage>()));
            builder.Services.AddScoped<IChungChiPtLienKet, ChungChiPtService>();
            builder.Services.AddScoped<TepTinDonDepService>();
            builder.Services.AddScoped<ITepTaiKhoanDaXoa>(sp => sp.GetRequiredService<TepTinDonDepService>());
            builder.Services.AddScoped<IAnhDaiDienLienKet, AnhDaiDienService>();
            // Upload hai bước (docs/architecture/upload-file.md) và controller file của mobile, trên kho giả.
            builder.Services.Configure<StorageOptions>(_ => { });
            builder.Services.AddSingleton<IImageProcessor, SkiaImageProcessor>();
            builder.Services.AddSingleton<IVideoThumbnailer, FfmpegVideoThumbnailer>();
            builder.Services.AddScoped<ITepTinService, TepTinService>();
            builder.Services.AddScoped<GymBase.BLFile.BLKiemDuyet.IKiemDuyetService, GymBase.BLFile.BLKiemDuyet.KiemDuyetService>();
            builder.Services.AddScoped<IFileLienKet>(sp => sp.GetRequiredService<ITepTinService>());
            builder.Services.AddScoped<IFileUrlProvider>(sp => sp.GetRequiredService<ITepTinService>());
            builder.Services.AddScoped<IBaiVietRepository, InMemoryBaiVietRepository>();
            builder.Services.AddScoped<ITuongTacBaiVietRepository, InMemoryTuongTacBaiVietRepository>();
            builder.Services.AddScoped<GymBase.DLBiz.Contract.DLBaoCao.IBaoCaoViPhamRepository, InMemoryBaoCaoViPhamRepository>();

            builder.Services.AddScoped<IDangNhapNgoaiRepository, InMemoryDangNhapNgoaiRepository>();
            builder.Services.AddSingleton<FakeGoogleIdTokenVerifier>();
            builder.Services.AddSingleton<IGoogleIdTokenVerifier>(services => services.GetRequiredService<FakeGoogleIdTokenVerifier>());
            builder.Services.AddBizBusiness(builder.Configuration);
            builder.Services.AddAppRealtime();
            builder.Services.AddSingleton<GiaLapSuCo>();
            builder.Services.AddSingleton<DongHoThu>();
            builder.Services.AddSingleton<TimeProvider>(services => services.GetRequiredService<DongHoThu>());
            builder.Services.AddSingleton<InMemoryHoSoNguoiDungStore>();
            builder.Services.AddSingleton<InMemoryChiSoCoTheStore>();
            builder.Services.AddSingleton<InMemoryTheoDoiStore>();
            builder.Services.AddSingleton<InMemoryChanTaiKhoanStore>();
            builder.Services.AddSingleton<InMemoryThanhVienHoiThoaiStore>();
            builder.Services.AddScoped<IGiaoDich, NoOpGiaoDich>();
            builder.Services.AddScoped<IHoSoNguoiDungRepository, InMemoryHoSoNguoiDungRepository>();
            builder.Services.AddScoped<IChiSoCoTheRepository, InMemoryChiSoCoTheRepository>();
            builder.Services.AddScoped<IKetBanRepository, InMemoryKetBanRepository>();
            builder.Services.AddScoped<ITheoDoiRepository, InMemoryTheoDoiRepository>();
            builder.Services.AddScoped<IChanTaiKhoanRepository, InMemoryChanTaiKhoanRepository>();
            builder.Services.AddScoped<ILoTrinhThanhVienRepository, InMemoryLoTrinhThanhVienRepository>();
            builder.Services.AddScoped<ICuocTroChuyenRepository, InMemoryCuocTroChuyenRepository>();
            builder.Services.AddScoped<ITinNhanRepository, InMemoryTinNhanRepository>();
            builder.Services.AddSingleton<InMemoryCuocGoiThanhVienStore>();
            builder.Services.AddScoped<ICuocGoiRepository, InMemoryCuocGoiRepository>();
            builder.Services.Configure<GymBase.BLBiz.BLCuocGoi.LiveKitOptions>(o =>
            {
                o.Url = "wss://fake.livekit.test";
                o.ApiKey = WebhookApiKey;
                o.ApiSecret = WebhookApiSecret;
            });
            builder.Services.AddSingleton<FakePhongGoi>();
            builder.Services.AddSingleton<GymBase.ModuleContracts.CuocGoi.IPhongGoi>(sp => sp.GetRequiredService<FakePhongGoi>());
            builder.Services.AddSingleton<FakeChuongGoi>();
            builder.Services.AddSingleton<GymBase.ModuleContracts.CuocGoi.IChuongGoi>(sp => sp.GetRequiredService<FakeChuongGoi>());
            builder.Services.AddScoped<IThongBaoRepository, InMemoryThongBaoRepository>();
            builder.Services.AddScoped<ICaiDatThongBaoRepository, InMemoryCaiDatThongBaoRepository>();
            builder.Services.AddScoped<ThongBaoService>();
            builder.Services.AddScoped<IThongBaoTao>(sp => sp.GetRequiredService<ThongBaoService>());
            
            builder.Services.AddScoped<IKetBanRepository, InMemoryKetBanRepository>();
            builder.Services.AddScoped<DLBiz.Contract.DLNhatKyHoatDong.INhatKyHoatDongRepository, InMemoryNhatKyHoatDongRepository>();
            builder.Services.AddScoped<DLBiz.Contract.DLLoTrinh.ILoTrinhRepository, InMemoryLoTrinhRepository>();
            builder.Services.AddScoped<DLBiz.Contract.DLLoTrinh.ILoTrinhNhapRepository, InMemoryLoTrinhNhapRepository>();
            builder.Services.AddScoped<DLBiz.Contract.DLGoiDichVu.IGoiDichVuRepository, InMemoryGoiDichVuRepository>();

            builder.Services.AddScoped<DLBiz.Contract.DLLichSuChinhSua.ILichSuChinhSuaRepository, InMemoryLichSuChinhSuaRepository>();
            builder.Services.AddScoped<DLBiz.Contract.DLBaiVietQuanTri.IBaiVietQuanTriRepository, InMemoryBaiVietQuanTriRepository>();
            builder.Services.AddScoped<GymBase.BLThongBao.BLDotThongBao.DotThongBaoService>();
            builder.Services.AddScoped<GymBase.BLThongBao.BLDotThongBao.DotThongBaoGuiService>();

            builder.Services.AddDIBusiness();
            builder.Services.AddScoped<GymBase.DLThongBao.Contract.IThongBaoRepository, InMemoryThongBaoRepository>();
            builder.Services.AddScoped<GymBase.DLThongBao.Contract.ICaiDatThongBaoRepository, InMemoryCaiDatThongBaoRepository>();
            builder.Services.AddScoped<GymBase.ModuleContracts.ThongBao.IThongBaoTao, GymBase.BLThongBao.BLThongBao.ThongBaoService>();
            builder.Services.AddScoped<IDanhMucRepository, InMemoryDanhMucRepository>();
            builder.Services.AddScoped<DLBiz.Contract.DLXoaDuLieu.IXoaDuLieuRepository, InMemoryXoaDuLieuRepository>();

            if (mySqlConnectionString is not null)
            {
                DungMySqlThat(builder.Services, mySqlConnectionString);
            }

            cauHinhThem?.Invoke(builder.Services);
            var app = builder.Build();
            app.UseAppApi();
            app.MapAppRealtime();
            app.MapLiveKitWebhook();
            await app.StartAsync();
            return app;
        }

        /// <summary>Đăng ký sau cùng nên thắng các bản trong bộ nhớ ở trên.</summary>
        private static void DungMySqlThat(IServiceCollection services, string connectionString)
        {
            services.AddDbContext<GymBase.Persistence.AppDbContext>(
                options => GymBase.Persistence.PersistenceServiceCollectionExtensions.ConfigureMySql(options, connectionString));
            services.AddScoped<IGiaoDich, GymBase.Persistence.EfGiaoDich>();
            GymBase.DLAuth.MySql.AuthDataExtensions.AddAuthData(services);
            GymBase.DLBiz.MySql.BizDataExtensions.AddBizData(services);
            GymBase.DLThongBao.MySql.ThongBaoDataExtensions.AddThongBaoData(services);
            GymBase.DLDI.MySql.DiDataExtensions.AddDIData(services);
            services.AddScoped<ITepTinRepository, GymBase.DLFile.MySql.TepTinRepository>();
        }

        /// <summary>Client như trình duyệt mở trang web được phép: mọi request có header <c>Origin</c> (kênh web bắt buộc khi ghi).</summary>
        public static HttpClient WebClient(WebApplication app, string origin = AllowedOrigin)
        {
            var client = app.GetTestClient();
            client.DefaultRequestHeaders.Add("Origin", origin);
            return client;
        }

        /// <summary>Phần <c>tên=giá trị</c> của cookie refresh token vừa được đặt, để gửi lại ở header <c>Cookie</c>.</summary>
        public static string RefreshCookieOf(HttpResponseMessage response) =>
            response.Headers.GetValues("Set-Cookie").Single(value => value.StartsWith("gymbase_rt_", StringComparison.Ordinal)).Split(';')[0];

        /// <summary>
        /// Access token chỉ dùng được khi phiên của nó còn hiệu lực và tài khoản còn hoạt động, nên token dựng tay phải có
        /// phiên và tài khoản trong store. Tài khoản đã có (tạo qua API hoặc dữ liệu mẫu) thì giữ nguyên.
        /// </summary>
        public static Guid SeedSession(WebApplication app, Guid userId, string role)
        {
            var users = app.Services.GetRequiredService<InMemoryStore<tai_khoan>>();
            if (users.Find(userId) is null)
            {
                users.TryAdd(new tai_khoan { Id = userId, ten_dang_nhap = "test.user", ho_ten = "Test", vai_tro = role });
            }

            var session = new phien_dang_nhap
            {
                tai_khoan_id = userId,
                // Xa hơn mốc giờ cố định mà test đặt cho đồng hồ.
                ngay_het_han = DateTime.UtcNow.AddDays(60),
                ngay_het_han_toi_da = DateTime.UtcNow.AddDays(60),
            };
            app.Services.GetRequiredService<InMemoryStore<phien_dang_nhap>>().TryAdd(session);
            return session.Id;
        }

        /// <summary>Client mang access token thật của đúng tài khoản <paramref name="userId"/>, để thử quyền theo dữ liệu trong DB.</summary>
        public static HttpClient ClientFor(WebApplication app, Guid userId, string role)
        {
            var token = app.Services.GetRequiredService<ITokenIssuer>()
                .CreateAccessToken(new AccessTokenRequest(userId, "test.user", role, SeedSession(app, userId, role)));
            var client = app.GetTestClient();
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token.Token);
            return client;
        }

        /// <summary>Client mang access token thật do app cấp, với vai trò cho trước.</summary>
        public static HttpClient ClientWithRole(WebApplication app, string role)
        {
            var userId = Guid.CreateVersion7();
            var token = app.Services.GetRequiredService<ITokenIssuer>()
                .CreateAccessToken(new AccessTokenRequest(userId, "test.user", role, SeedSession(app, userId, role)));
            var client = app.GetTestClient();
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token.Token);
            return client;
        }
    }
}

namespace GymBase.IntegrationTests.Controllers
{
    /// <summary>CRUD người dùng cho web, không cần đăng nhập: /api/v1/web/testusers.</summary>
    [AllowAnonymous]
    public sealed class TestUsersController(TaiKhoanService service)
        : BaseCrudController<TaiKhoanDto, TaiKhoanCreateDto, TaiKhoanUpdateDto>(service);

    /// <summary>Action ném lỗi có chủ đích: /api/v1/web/errortest/...</summary>
    [AllowAnonymous]
    public sealed class ErrorTestController : BaseApiController
    {
        [HttpGet("rule")]
        public IActionResult Rule() => throw new BusinessRuleException("Gói tập đã hết hạn.", "MEMBERSHIP_EXPIRED");

        [HttpGet("limit")]
        public IActionResult Limit() => throw new TooManyRequestsException("Gửi quá nhanh.", "MESSAGE_RATE_LIMITED", 60);

        [HttpGet("boom")]
        public IActionResult Boom() => throw new InvalidOperationException("Chuỗi kết nối bí mật");
    }

    /// <summary>Route tường minh có gạch nối, thay cho route lấy theo tên controller: /api/v1/web/buoi-tap/{id}/xac-nhan.</summary>
    [AllowAnonymous]
    [Route("buoi-tap")]
    public abstract class TestBuoiTapControllerBase : BaseApiController
    {
        [HttpPost("{id:guid}/xac-nhan")]
        public IActionResult XacNhan(Guid id) => Ok(new { id });
    }

    /// <summary>Mỗi endpoint dùng một policy phân quyền: /api/v1/web/phan-quyen/...</summary>
    [Route("phan-quyen")]
    public sealed class PhanQuyenTestController : BaseApiController
    {
        [HttpGet("admin")]
        [Authorize(Policy = AppPolicies.RequireAdmin)]
        public IActionResult Admin() => Ok();

        [HttpGet("ho-so")]
        [Authorize(Policy = AppPolicies.RequireProfile)]
        public IActionResult HoSo() => Ok();

        [HttpGet("pt")]
        [Authorize(Policy = AppPolicies.RequirePtProfile)]
        public IActionResult Pt() => Ok();

        [HttpGet("pt-xac-minh")]
        [Authorize(Policy = AppPolicies.RequireVerifiedPt)]
        public IActionResult PtXacMinh() => Ok();
    }

    /// <summary>Lớp con rỗng như <c>AuthController</c>: route lấy từ lớp gốc trung gian, không phải từ tên controller.</summary>
    public sealed class TestBuoiTapController : TestBuoiTapControllerBase;
}

namespace GymBase.IntegrationTests.Mob.Controllers
{
    /// <summary>Cùng tên với controller web nhưng ở Mob/Controllers: /api/v1/mob/testusers.</summary>
    [AllowAnonymous]
    public sealed class TestUsersController(TaiKhoanService service)
        : BaseCrudController<TaiKhoanDto, TaiKhoanCreateDto, TaiKhoanUpdateDto>(service);
}
