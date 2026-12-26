using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Base.Auth;
using GymBase.Base.Hosting.Auth;
using GymBase.BLAuth.BLXacThuc;
using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.IntegrationTests;

/// <summary>Admin khóa tài khoản, quản lý phiên và đăng nhập hai lớp, đi qua HTTP thật.</summary>
public sealed class QuanTriTaiKhoanTests : IAsyncLifetime
{
    private const string Auth = "/api/v1/web/auth";
    private const string Users = "/api/v1/web/users";
    private const string MatKhau = "Mk-thu-nghiem-1";

    private WebApplication _app = null!;
    private HttpClient _admin = null!;

    public async Task InitializeAsync()
    {
        _app = await TestApp.StartAsync();
        _app.Services.GetRequiredService<DongHoThu>().CoDinh = DateTimeOffset.UtcNow;
        _admin = TestApp.ClientWithRole(_app, AppRoles.Admin);
        _admin.DefaultRequestHeaders.Add("Origin", TestApp.AllowedOrigin);
    }

    public async Task DisposeAsync() => await _app.DisposeAsync();

    private DateTimeOffset Gio => _app.Services.GetRequiredService<DongHoThu>().GetUtcNow();

    private async Task<(Guid Id, string Email)> TaoTaiKhoanAsync(string vaiTro)
    {
        var email = $"u{Guid.NewGuid():N}@gymbase.test";
        var res = await _admin.PostAsJsonAsync(Users, new { email, mat_khau = MatKhau, ho_ten = "Thử", vai_tro = vaiTro });
        Assert.Equal(HttpStatusCode.Created, res.StatusCode);
        return ((await res.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid(), email);
    }

    private Task<HttpResponseMessage> DangNhapAsync(string email, string? ma = null) =>
        TestApp.WebClient(_app).PostAsJsonAsync($"{Auth}/login", new { email, mat_khau = MatKhau, ma_hai_lop = ma });

    private async Task<HttpClient> ClientDaDangNhapAsync(string email, string? ma = null)
    {
        var res = await DangNhapAsync(email, ma);
        Assert.Equal(HttpStatusCode.OK, res.StatusCode);
        var client = TestApp.WebClient(_app);
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue(
            "Bearer", (await res.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("access_token").GetString());
        return client;
    }

    private static async Task<string?> MaLoiAsync(HttpResponseMessage res) =>
        (await res.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString();

    private IEnumerable<HanhDongLichSu> NhatKyCua(Guid id) =>
        _app.Services.GetRequiredService<InMemoryStore<lich_su_chinh_sua>>().All()
            .Where(e => e.doi_tuong_id == id)
            .OrderBy(e => e.ngay_thuc_hien)
            .Select(e => e.hanh_dong);

    [Fact]
    public async Task Khong_con_duong_xoa_han_tai_khoan()
    {
        var (id, _) = await TaoTaiKhoanAsync(AppRoles.User);

        Assert.Equal(HttpStatusCode.MethodNotAllowed, (await _admin.DeleteAsync($"{Users}/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.MethodNotAllowed, (await _admin.DeleteAsync($"/api/v1/mob/users/{id}")).StatusCode);
    }

    [Fact]
    public async Task Khoa_dua_nguoi_dung_ra_ngay_va_mo_khoa_thi_dang_nhap_lai_duoc()
    {
        var (id, email) = await TaoTaiKhoanAsync(AppRoles.User);
        var nguoiDung = await ClientDaDangNhapAsync(email);

        Assert.Equal(HttpStatusCode.BadRequest, (await _admin.PostAsJsonAsync($"{Users}/{id}/khoa", new { ly_do = "" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await _admin.PostAsJsonAsync($"{Users}/{id}/khoa", new { ly_do = "Spam" })).StatusCode);

        Assert.Equal(HttpStatusCode.Unauthorized, (await nguoiDung.GetAsync($"{Auth}/me")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await DangNhapAsync(email)).StatusCode);
        var chiTiet = await _admin.GetFromJsonAsync<JsonElement>($"{Users}/{id}");
        Assert.Equal("Spam", chiTiet.GetProperty("ly_do_khoa").GetString());

        Assert.Equal(HttpStatusCode.NoContent, (await _admin.PostAsync($"{Users}/{id}/mo-khoa", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await DangNhapAsync(email)).StatusCode);
        Assert.Contains(HanhDongLichSu.khoa, NhatKyCua(id));
        Assert.Contains(HanhDongLichSu.mo_khoa, NhatKyCua(id));
    }

    [Fact]
    public async Task Me_khong_lo_bi_mat_hai_lop()
    {
        var (_, email) = await TaoTaiKhoanAsync(AppRoles.User);
        var me = await (await ClientDaDangNhapAsync(email)).GetStringAsync($"{Auth}/me");

        Assert.DoesNotContain("hai_lop_bi_mat", me);
    }

    [Fact]
    public async Task Thu_hoi_mot_phien_va_thu_hoi_tat_ca()
    {
        var (id, email) = await TaoTaiKhoanAsync(AppRoles.User);
        var may1 = await ClientDaDangNhapAsync(email);
        var may2 = await ClientDaDangNhapAsync(email);

        var phiens = await _admin.GetFromJsonAsync<JsonElement>($"{Users}/{id}/phien");
        Assert.Equal(2, phiens.GetArrayLength());
        Assert.DoesNotContain("token", phiens.GetRawText());
        await _admin.PostAsync($"{Users}/{id}/phien/{phiens[0].GetProperty("id").GetGuid()}/thu-hoi", null);
        var conDung = new[] { (await may1.GetAsync($"{Auth}/me")).StatusCode, (await may2.GetAsync($"{Auth}/me")).StatusCode };
        Assert.Equal(1, conDung.Count(s => s == HttpStatusCode.OK));

        await _admin.PostAsync($"{Users}/{id}/thu-hoi-phien", null);
        Assert.Equal(HttpStatusCode.Unauthorized, (await may1.GetAsync($"{Auth}/me")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await may2.GetAsync($"{Auth}/me")).StatusCode);
    }

    [Fact]
    public async Task Bat_hai_lop_thi_dang_nhap_can_ma_va_ma_chi_dung_mot_lan()
    {
        var (id, email) = await TaoTaiKhoanAsync(AppRoles.Admin);
        var client = await ClientDaDangNhapAsync(email);
        var khoiTao = await client.PostAsJsonAsync($"{Auth}/hai-lop/khoi-tao", new { mat_khau = MatKhau });
        Assert.Equal(HttpStatusCode.OK, khoiTao.StatusCode);
        var khoa = (await khoiTao.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("khoa").GetString()!;

        // Chưa xác nhận bằng mã thì chưa có hiệu lực.
        Assert.Equal(HttpStatusCode.OK, (await DangNhapAsync(email)).StatusCode);
        Assert.Equal(
            HttpStatusCode.NoContent,
            (await client.PostAsJsonAsync($"{Auth}/hai-lop/bat", new { ma = MaTotp.TinhMa(khoa, Gio) })).StatusCode);

        var luu = _app.Services.GetRequiredService<InMemoryStore<tai_khoan>>().Find(id)!;
        Assert.DoesNotContain(khoa, luu.hai_lop_bi_mat);
        Assert.Equal("AUTH_TOTP_REQUIRED", await MaLoiAsync(await DangNhapAsync(email)));
        Assert.Equal("AUTH_TOTP_INVALID", await MaLoiAsync(await DangNhapAsync(email, "000000")));

        _app.Services.GetRequiredService<DongHoThu>().CoDinh = Gio.AddSeconds(60);
        var ma = MaTotp.TinhMa(khoa, Gio);
        Assert.Equal(HttpStatusCode.OK, (await DangNhapAsync(email, ma)).StatusCode);
        Assert.Equal("AUTH_TOTP_INVALID", await MaLoiAsync(await DangNhapAsync(email, ma)));

        // Mất điện thoại: Admin khác gỡ giúp.
        Assert.Equal(HttpStatusCode.NoContent, (await _admin.PostAsync($"{Users}/{id}/tat-hai-lop", null)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await DangNhapAsync(email)).StatusCode);
    }

    [Fact]
    public async Task Sai_mat_khau_thi_khong_lo_la_tai_khoan_co_hai_lop()
    {
        var (id, email) = await TaoTaiKhoanAsync(AppRoles.Admin);
        var store = _app.Services.GetRequiredService<InMemoryStore<tai_khoan>>();
        var user = store.Find(id)!;
        user.hai_lop_bat = true;
        user.hai_lop_bi_mat = _app.Services.GetRequiredService<IBaoMatBiMat>().MaHoa(MaTotp.TaoKhoa());
        store.TryReplace(user);

        var res = await TestApp.WebClient(_app).PostAsJsonAsync($"{Auth}/login", new { email, mat_khau = "sai-mat-khau" });

        Assert.Equal("AUTH_INVALID_CREDENTIALS", await MaLoiAsync(res));
    }

    [Fact]
    public async Task Nguoi_dung_thuong_khong_vao_duoc_api_quan_tri()
    {
        var user = TestApp.ClientWithRole(_app, AppRoles.User);
        user.DefaultRequestHeaders.Add("Origin", TestApp.AllowedOrigin);
        string[] duongDan =
        [
            "tong-quan", "tong-quan/viec-cho", "xac-minh-pt", "nhat-ky", "quan-ly-bai-viet", "quan-ly-bai-viet/binh-luan",
            "danh-muc", "danh-muc/loai", "goi-dich-vu", "lo-trinh", "thong-bao-he-thong", "users", $"users/{Guid.NewGuid()}/ho-so",
        ];

        foreach (var duong in duongDan)
        {
            Assert.Equal(HttpStatusCode.Forbidden, (await user.GetAsync($"/api/v1/web/{duong}")).StatusCode);
        }

        Assert.Equal(
            HttpStatusCode.Forbidden,
            (await user.PostAsJsonAsync($"{Auth}/hai-lop/khoi-tao", new { mat_khau = MatKhau })).StatusCode);
    }

    [Fact]
    public void Aes_ma_hoa_roi_giai_ma_duoc_va_sai_khoa_thi_null()
    {
        var jwt = _app.Services.GetRequiredService<JwtSettings>();
        var macDinh = new AesBaoMatBiMat(new ConfigurationBuilder().Build(), jwt);
        var khoaKhac = new AesBaoMatBiMat(
            new ConfigurationBuilder()
                .AddInMemoryCollection([new(AesBaoMatBiMat.ConfigKey, Convert.ToBase64String(new byte[32]))])
                .Build(),
            jwt);
        var daMaHoa = macDinh.MaHoa("BI-MAT");

        Assert.Equal("BI-MAT", macDinh.GiaiMa(daMaHoa));
        Assert.NotEqual(daMaHoa, macDinh.MaHoa("BI-MAT"));
        Assert.Null(khoaKhac.GiaiMa(daMaHoa));
        Assert.Null(macDinh.GiaiMa("hỏng"));
    }
}
