using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Base.Auth;
using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.IntegrationTests.MySql;

/// <summary>
/// Xóa tài khoản trên MySQL thật: khóa ngoại RESTRICT, ràng buộc CHECK và dữ liệu chéo giữa các người dùng chỉ lộ ra ở đây.
/// </summary>
[Trait("Category", "MySql")]
public sealed class MySqlXoaTaiKhoanTests : IAsyncLifetime
{
    private const string Mob = "/api/v1/mob";
    private const string Web = "/api/v1/web";
    private const string MatKhau = "Mk-thu-nghiem-1";

    private WebApplication _app = null!;

    public async Task InitializeAsync()
    {
        if (MySqlThat.ChuoiKetNoi is null)
        {
            return;
        }

        await MySqlThat.SanSangAsync();
        _app = await TestApp.StartAsync(MySqlThat.ChuoiKetNoi);
    }

    public async Task DisposeAsync()
    {
        if (_app is not null)
        {
            await _app.DisposeAsync();
        }
    }

    private async Task<(Guid Id, string Email, HttpClient Client)> DangKyAsync(string ten)
    {
        var email = $"u{Guid.NewGuid():N}@gymbase.test";
        var client = _app.GetTestClient();
        var res = await client.PostAsJsonAsync($"{Mob}/auth/register", new
        {
            ho_ten = ten, email, mat_khau = MatKhau, dong_y_dieu_khoan = true,
        });
        Assert.True(res.IsSuccessStatusCode, await res.Content.ReadAsStringAsync());
        var dangNhap = await DangNhapAsync(email);
        Assert.Equal(HttpStatusCode.OK, dangNhap.StatusCode);
        var body = await dangNhap.Content.ReadFromJsonAsync<JsonElement>();
        client.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", body.GetProperty("access_token").GetString());
        return (body.GetProperty("user").GetProperty("id").GetGuid(), email, client);
    }

    private Task<HttpResponseMessage> DangNhapAsync(string email) =>
        _app.GetTestClient().PostAsJsonAsync($"{Mob}/auth/login", new { email, mat_khau = MatKhau });

    private static async Task ThemAsync(params object[] entities)
    {
        // Lưu từng dòng theo thứ tự, vì model không khai navigation để EF tự xếp thứ tự chèn.
        await using var db = MySqlThat.TaoDb();
        foreach (var entity in entities)
        {
            db.Add(entity);
            await db.SaveChangesAsync();
        }
    }

    private static async Task HoSoAsync(HttpClient client, string loai, string ten)
    {
        var res = await client.PutAsJsonAsync($"{Mob}/ho-so", new
        {
            loai_nguoi_dung = loai, ten_hien_thi = ten, gioi_thieu = "Giới thiệu riêng",
            chuyen_mon = loai == "pt" ? new[] { "tang_co" } : null, so_nam_kinh_nghiem = loai == "pt" ? 3 : (int?)null,
        });
        Assert.True(res.IsSuccessStatusCode, await res.Content.ReadAsStringAsync());
    }

    private static tuong_tac_bai_viet TuongTac(Guid baiVietId, Guid nguoi, LoaiTuongTac loai, Guid? cha = null) => new()
    {
        bai_viet_id = baiVietId, tai_khoan_id = nguoi, loai_tuong_tac = loai, tuong_tac_cha_id = cha,
        noi_dung = loai == LoaiTuongTac.binh_luan ? "Bình luận" : null, ngay_tao = DateTime.UtcNow,
    };

    private static bai_viet BaiViet(Guid tacGia) => new()
    {
        tac_gia_id = tacGia, noi_dung = "Bài thử", trang_thai = TrangThaiBaiViet.da_dang,
        che_do_hien_thi = CheDoHienThi.cong_khai, ngay_dang = DateTime.UtcNow, ngay_tao = DateTime.UtcNow,
    };

    private static lo_trinh LoTrinh(Guid nguoiTao, Guid? pt) => new()
    {
        nguoi_tao_id = nguoiTao, pt_id = pt, ten_lo_trinh = "Lộ trình thử", loai_lo_trinh = LoaiLoTrinh.don,
        ngay_bat_dau = DateOnly.FromDateTime(DateTime.UtcNow), phien_ban = 1,
        trang_thai = TrangThaiLoTrinh.dang_hoat_dong, ngay_tao = DateTime.UtcNow,
    };

    private static lo_trinh_thanh_vien ThanhVien(Guid loTrinhId, Guid hocVien) => new()
    {
        lo_trinh_id = loTrinhId, hoc_vien_id = hocVien, trang_thai = TrangThaiThanhVien.tham_gia,
        ngay_moi = DateTime.UtcNow, ngay_bat_dau = DateTime.UtcNow, ngay_tao = DateTime.UtcNow, loi_nhan = "Lời nhắn",
    };

    [MySqlFact]
    public async Task Tu_xoa_tai_khoan_xoa_du_lieu_ca_nhan_va_giu_du_lieu_cua_nguoi_khac()
    {
        var a = await DangKyAsync("Người Xóa");
        var b = await DangKyAsync("Người Ở Lại");
        await HoSoAsync(a.Client, "pt", "PT Xóa");
        await ThemAsync(new ho_so_nguoi_dung
        {
            tai_khoan_id = b.Id, ten_hien_thi = "Bạn Ở Lại", loai_nguoi_dung = LoaiNguoiDung.hoc_vien, ngay_tao = DateTime.UtcNow,
        });

        var baiA = BaiViet(a.Id);
        var baiB = BaiViet(b.Id);
        await ThemAsync(baiA, baiB);
        var binhLuanCuaB = TuongTac(baiA.Id, b.Id, LoaiTuongTac.binh_luan);
        var binhLuanCuaA = TuongTac(baiB.Id, a.Id, LoaiTuongTac.binh_luan);
        await ThemAsync(binhLuanCuaB, binhLuanCuaA);
        await ThemAsync(
            TuongTac(baiA.Id, b.Id, LoaiTuongTac.thich),
            TuongTac(baiA.Id, a.Id, LoaiTuongTac.binh_luan, binhLuanCuaB.Id),
            TuongTac(baiB.Id, a.Id, LoaiTuongTac.thich),
            TuongTac(baiB.Id, b.Id, LoaiTuongTac.binh_luan, binhLuanCuaA.Id),
            new bai_viet_luu { bai_viet_id = baiA.Id, tai_khoan_id = b.Id, ngay_luu = DateTime.UtcNow },
            new ket_ban { nguoi_gui_id = a.Id, nguoi_nhan_id = b.Id, trang_thai = TrangThaiKetBan.da_chap_nhan, ngay_gui = DateTime.UtcNow },
            new theo_doi { nguoi_theo_doi_id = b.Id, nguoi_duoc_theo_doi_id = a.Id, ngay_theo_doi = DateTime.UtcNow });

        var cuaA = LoTrinh(a.Id, a.Id);
        var cuaB = LoTrinh(b.Id, null);
        await ThemAsync(cuaA, cuaB);
        await ThemAsync(ThanhVien(cuaA.Id, b.Id), ThanhVien(cuaB.Id, a.Id));
        await ThemAsync(
            new chi_so_co_the { hoc_vien_id = a.Id, can_nang_kg = 70, ngay_do = DateTime.UtcNow, nguoi_nhap_id = a.Id, ngay_tao = DateTime.UtcNow },
            new thiet_bi { tai_khoan_id = a.Id, ma_thiet_bi = Guid.NewGuid().ToString("N"), nen_tang = NenTang.android, push_token = "token-a", dang_hoat_dong = true, ngay_hoat_dong_cuoi = DateTime.UtcNow, ngay_tao = DateTime.UtcNow });
        var anh = new tep_tin
        {
            nguoi_tai_len_id = a.Id, s3_bucket = "S3", s3_key = $"thu/{Guid.NewGuid():N}.jpg", ten_tep_goc = "anh-cua-toi.jpg",
            loai_mime = "image/jpeg", kich_thuoc_byte = 10, trang_thai = TrangThaiTepTin.da_lien_ket, ngay_tao = DateTime.UtcNow,
        };
        await ThemAsync(anh);

        var moChat = await b.Client.PostAsync($"{Mob}/tin-nhan/hoi-thoai/mo/{a.Id}", null);
        Assert.True(moChat.IsSuccessStatusCode, await moChat.Content.ReadAsStringAsync());

        var cach = await a.Client.GetFromJsonAsync<JsonElement>($"{Mob}/auth/xoa-tai-khoan");
        Assert.True(cach.GetProperty("can_mat_khau").GetBoolean());

        // Sai mật khẩu thì không xóa gì.
        var sai = await a.Client.PostAsJsonAsync($"{Mob}/auth/xoa-tai-khoan", new { mat_khau = "sai" });
        Assert.Equal(HttpStatusCode.BadRequest, sai.StatusCode);

        var xoa = await a.Client.PostAsJsonAsync($"{Mob}/auth/xoa-tai-khoan", new { mat_khau = MatKhau });
        Assert.True(xoa.StatusCode == HttpStatusCode.NoContent, $"{(int)xoa.StatusCode} {await xoa.Content.ReadAsStringAsync()}");

        // Phiên chết ngay, không đăng nhập lại được, email được giải phóng.
        Assert.Equal(HttpStatusCode.Unauthorized, (await a.Client.GetAsync($"{Mob}/auth/me")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await DangNhapAsync(a.Email)).StatusCode);
        var dangKyLai = await _app.GetTestClient().PostAsJsonAsync($"{Mob}/auth/register", new
        {
            ho_ten = "Đăng ký lại", email = a.Email, mat_khau = MatKhau, dong_y_dieu_khoan = true,
        });
        Assert.True(dangKyLai.IsSuccessStatusCode, await dangKyLai.Content.ReadAsStringAsync());

        await using var db = MySqlThat.TaoDb();
        var tk = await db.Set<tai_khoan>().SingleAsync(t => t.Id == a.Id);
        Assert.NotNull(tk.ngay_xoa);
        Assert.Null(tk.email);
        Assert.Null(tk.mat_khau_hash);
        var hoSo = await db.Set<ho_so_nguoi_dung>().SingleAsync(h => h.tai_khoan_id == a.Id);
        Assert.Equal("Người dùng đã xóa", hoSo.ten_hien_thi);
        Assert.Null(hoSo.gioi_thieu);
        Assert.False(await db.Set<ho_so_pt>().AnyAsync(p => p.ho_so_id == a.Id));

        Assert.False(await db.Set<bai_viet>().AnyAsync(x => x.tac_gia_id == a.Id));
        Assert.False(await db.Set<tuong_tac_bai_viet>().AnyAsync(x => x.bai_viet_id == baiA.Id));
        var conLai = await db.Set<tuong_tac_bai_viet>().SingleAsync(x => x.Id == binhLuanCuaA.Id);
        Assert.NotNull(conLai.ngay_xoa);
        Assert.Equal(string.Empty, conLai.noi_dung);
        Assert.False(await db.Set<tuong_tac_bai_viet>().AnyAsync(x => x.tai_khoan_id == a.Id && x.loai_tuong_tac == LoaiTuongTac.thich));
        Assert.True(await db.Set<bai_viet>().AnyAsync(x => x.Id == baiB.Id));

        Assert.False(await db.Set<ket_ban>().AnyAsync(k => k.nguoi_gui_id == a.Id || k.nguoi_nhan_id == a.Id));
        Assert.False(await db.Set<chi_so_co_the>().AnyAsync(c => c.hoc_vien_id == a.Id));
        Assert.False(await db.Set<phien_dang_nhap>().AnyAsync(p => p.tai_khoan_id == a.Id));
        Assert.Null((await db.Set<thiet_bi>().SingleAsync(t => t.tai_khoan_id == a.Id)).push_token);
        var tep = await db.Set<tep_tin>().SingleAsync(t => t.Id == anh.Id);
        Assert.Equal(TrangThaiTepTin.da_xoa, tep.trang_thai);
        Assert.Equal(string.Empty, tep.ten_tep_goc);

        // Lộ trình A quản lý thì đóng; lộ trình B mà A là học viên duy nhất cũng đóng vì không còn ai.
        Assert.Equal(TrangThaiLoTrinh.that_bai, (await db.Set<lo_trinh>().SingleAsync(l => l.Id == cuaA.Id)).trang_thai);
        Assert.Equal(TrangThaiLoTrinh.that_bai, (await db.Set<lo_trinh>().SingleAsync(l => l.Id == cuaB.Id)).trang_thai);
        Assert.Equal(
            TrangThaiThanhVien.cham_dut,
            (await db.Set<lo_trinh_thanh_vien>().SingleAsync(t => t.lo_trinh_id == cuaB.Id)).trang_thai);

        // Người ở lại vẫn mở được hội thoại cũ, thấy tên ẩn danh, nhưng không nhắn tiếp được.
        var moLai = await (await b.Client.PostAsync($"{Mob}/tin-nhan/hoi-thoai/mo/{a.Id}", null)).Content.ReadFromJsonAsync<JsonElement>();
        Assert.True(moLai.GetProperty("bi_chan").GetBoolean());
        Assert.Equal("Người dùng đã xóa", moLai.GetProperty("doi_phuong_ten").GetString());
        var gui = await b.Client.PostAsJsonAsync($"{Mob}/tin-nhan/gui", new
        {
            cuoc_tro_chuyen_id = moLai.GetProperty("id").GetGuid(), noi_dung = "Còn đó không",
            ma_tin_nhan_client = Guid.NewGuid().ToString(),
        });
        Assert.False(gui.IsSuccessStatusCode, await gui.Content.ReadAsStringAsync());
        Assert.DoesNotContain("NOT_FOUND", await gui.Content.ReadAsStringAsync());
        var hoiThoai = await b.Client.GetAsync($"{Mob}/tin-nhan/hoi-thoai");
        Assert.True(hoiThoai.IsSuccessStatusCode, await hoiThoai.Content.ReadAsStringAsync());
        var feed = await b.Client.GetAsync($"{Mob}/baiviet/feed");
        Assert.True(feed.IsSuccessStatusCode, await feed.Content.ReadAsStringAsync());
        Assert.DoesNotContain("Người Xóa", await feed.Content.ReadAsStringAsync());
    }

    [MySqlFact]
    public async Task Admin_xoa_theo_yeu_cau_va_tai_khoan_da_xoa_khong_mo_lai_duoc()
    {
        var nguoi = await DangKyAsync("Gửi email xin xóa");
        var admin = await DangKyAsync("Quản trị");
        await using (var db = MySqlThat.TaoDb())
        {
            await db.Set<tai_khoan>().Where(t => t.Id == admin.Id)
                .ExecuteUpdateAsync(s => s.SetProperty(t => t.vai_tro, AppRoles.Admin));
        }

        var dangNhap = await (await DangNhapAsync(admin.Email)).Content.ReadFromJsonAsync<JsonElement>();
        var web = _app.GetTestClient();
        web.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", dangNhap.GetProperty("access_token").GetString());
        web.DefaultRequestHeaders.Add("Origin", TestApp.AllowedOrigin);

        // Tài khoản quản trị không xóa được.
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await web.PostAsync($"{Web}/users/{admin.Id}/xoa", null)).StatusCode);

        var xoa = await web.PostAsync($"{Web}/users/{nguoi.Id}/xoa", null);
        Assert.True(xoa.StatusCode == HttpStatusCode.NoContent, $"{(int)xoa.StatusCode} {await xoa.Content.ReadAsStringAsync()}");
        Assert.Equal(HttpStatusCode.Unauthorized, (await nguoi.Client.GetAsync($"{Mob}/auth/me")).StatusCode);

        // Người này chưa từng tạo hồ sơ: vẫn phải có dòng ẩn danh để không ai nhắn được.
        await using (var db = MySqlThat.TaoDb())
        {
            Assert.NotNull((await db.Set<ho_so_nguoi_dung>().SingleAsync(h => h.tai_khoan_id == nguoi.Id)).ngay_xoa);
        }

        var chiTiet = await web.GetFromJsonAsync<JsonElement>($"{Web}/users/{nguoi.Id}");
        Assert.NotEqual(JsonValueKind.Null, chiTiet.GetProperty("ngay_xoa").ValueKind);
        Assert.Equal(HttpStatusCode.NotFound, (await web.PostAsync($"{Web}/users/{nguoi.Id}/mo-khoa", null)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await web.PostAsync($"{Web}/users/{nguoi.Id}/xoa", null)).StatusCode);
        var goi = await (await web.PostAsJsonAsync($"{Web}/goi-dich-vu", new
        {
            ma = $"t_{Guid.NewGuid().ToString("N")[..8]}", ten = "Gói thử", so_lo_trinh_pt_toi_da = 1,
            so_lo_trinh_tu_tao_toi_da = 1, so_tuan_tu_tao_toi_da = 4,
        })).Content.ReadFromJsonAsync<JsonElement>();
        var ganThat = await web.PostAsJsonAsync($"{Web}/goi-dich-vu/{goi.GetProperty("id").GetGuid()}/gan", new { tai_khoan_id = nguoi.Id });
        Assert.Equal(HttpStatusCode.NotFound, ganThat.StatusCode);
        var nhatKy = await web.GetFromJsonAsync<JsonElement>($"{Web}/nhat-ky?doi_tuong_id={nguoi.Id}&hanh_dong=xoa");
        Assert.Equal(1, nhatKy.GetProperty("meta").GetProperty("total").GetInt32());
    }
    [MySqlFact]
    public async Task Bi_khoa_thi_gui_khang_cao_va_admin_duyet_hoac_tu_choi()
    {
        var nguoi = await DangKyAsync("Người bị khóa");
        var admin = await DangKyAsync("Quản trị");
        await using (var db = MySqlThat.TaoDb())
        {
            await db.Set<tai_khoan>().Where(t => t.Id == admin.Id)
                .ExecuteUpdateAsync(s => s.SetProperty(t => t.vai_tro, AppRoles.Admin));
        }

        var dangNhapAdmin = await (await DangNhapAsync(admin.Email)).Content.ReadFromJsonAsync<JsonElement>();
        var web = _app.GetTestClient();
        web.DefaultRequestHeaders.Authorization =
            new AuthenticationHeaderValue("Bearer", dangNhapAdmin.GetProperty("access_token").GetString());
        web.DefaultRequestHeaders.Add("Origin", TestApp.AllowedOrigin);
        var khoa = await web.PostAsJsonAsync($"{Web}/users/{nguoi.Id}/khoa", new { ly_do = "Đăng tin rác" });
        Assert.Equal(HttpStatusCode.NoContent, khoa.StatusCode);

        // Sai mật khẩu không được biết là tài khoản bị khóa.
        var khach = _app.GetTestClient();
        var sai = await khach.PostAsJsonAsync($"{Mob}/auth/login", new { email = nguoi.Email, mat_khau = "sai-mat-khau-1" });
        Assert.DoesNotContain("AUTH_ACCOUNT_LOCKED", await sai.Content.ReadAsStringAsync());

        var tuChoiDangNhap = await DangNhapAsync(nguoi.Email);
        Assert.Equal(HttpStatusCode.Unauthorized, tuChoiDangNhap.StatusCode);
        var loi = await tuChoiDangNhap.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("AUTH_ACCOUNT_LOCKED", loi.GetProperty("code").GetString());
        var ma = loi.GetProperty("errors").GetProperty("ma_khang_cao")[0].GetString();

        async Task<JsonElement> TinhTrangAsync() => await (await khach.PostAsJsonAsync(
            $"{Mob}/khang-cao/tinh-trang", new { ma_khang_cao = ma })).Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal("Đăng tin rác", (await TinhTrangAsync()).GetProperty("ly_do_khoa").GetString());
        var gui = await khach.PostAsJsonAsync($"{Mob}/khang-cao", new { ma_khang_cao = ma, noi_dung = "Xin xem lại" });
        Assert.True(gui.StatusCode == HttpStatusCode.NoContent, await gui.Content.ReadAsStringAsync());
        var guiNua = await khach.PostAsJsonAsync($"{Mob}/khang-cao", new { ma_khang_cao = ma, noi_dung = "Lần hai" });
        Assert.Equal(HttpStatusCode.UnprocessableEntity, guiNua.StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized,
            (await khach.PostAsJsonAsync($"{Mob}/khang-cao/tinh-trang", new { ma_khang_cao = "gia" })).StatusCode);

        async Task<Guid> DonChoDuyetAsync() => (await web.GetFromJsonAsync<JsonElement>($"{Web}/khang-cao?trang_thai=cho_duyet"))
            .GetProperty("data").EnumerateArray()
            .Single(d => d.GetProperty("tai_khoan_id").GetGuid() == nguoi.Id).GetProperty("id").GetGuid();

        var tuChoi = await web.PostAsJsonAsync($"{Web}/khang-cao/{await DonChoDuyetAsync()}/tu-choi", new { phan_hoi = "Vi phạm lặp lại" });
        Assert.True(tuChoi.StatusCode == HttpStatusCode.NoContent, await tuChoi.Content.ReadAsStringAsync());
        Assert.Equal("Vi phạm lặp lại", (await TinhTrangAsync()).GetProperty("khang_cao").GetProperty("phan_hoi").GetString());

        await khach.PostAsJsonAsync($"{Mob}/khang-cao", new { ma_khang_cao = ma, noi_dung = "Xin một cơ hội" });
        var id = await DonChoDuyetAsync();
        var duyet = await web.PostAsync($"{Web}/khang-cao/{id}/duyet", null);
        Assert.True(duyet.StatusCode == HttpStatusCode.NoContent, await duyet.Content.ReadAsStringAsync());
        Assert.False((await TinhTrangAsync()).GetProperty("bi_khoa").GetBoolean());
        Assert.Equal(HttpStatusCode.OK, (await DangNhapAsync(nguoi.Email)).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await web.PostAsync($"{Web}/khang-cao/{id}/duyet", null)).StatusCode);
    }

}
