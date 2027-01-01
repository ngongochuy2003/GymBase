using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Base.Auth;
using GymBase.BLThongBao.BLDotThongBao;
using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.IntegrationTests.MySql;

/// <summary>Nhóm test so số đếm toàn bảng: xUnit chạy riêng, sau các nhóm chạy song song.</summary>
[CollectionDefinition(Ten, DisableParallelization = true)]
public sealed class MySqlDemToanBang
{
    public const string Ten = "MySqlDemToanBang";
}

/// <summary>
/// API trang quản trị trên MySQL thật: các truy vấn thống kê, danh sách và cập nhật có điều kiện chỉ có ở repository EF nên phải
/// chạy với database. Cần biến <c>GYMBASE_TEST_MYSQL</c> (xem <see cref="MySqlThat"/>).
/// </summary>
/// <remarks>Trang tổng quan đếm trên cả bảng nên lớp này không chạy song song với test khác (đang ghi cùng database).</remarks>
[Trait("Category", "MySql")]
[Collection(MySqlDemToanBang.Ten)]
public sealed class MySqlQuanTriTests : IAsyncLifetime
{
    private const string Web = "/api/v1/web";

    private WebApplication _app = null!;
    private HttpClient _admin = null!;
    private Guid _adminId;

    public async Task InitializeAsync()
    {
        if (MySqlThat.ChuoiKetNoi is null)
        {
            return;
        }

        await MySqlThat.SanSangAsync();
        _app = await TestApp.StartAsync(MySqlThat.ChuoiKetNoi);
        _adminId = await TaiKhoanAsync("Quản trị thử", AppRoles.Admin, null);
        _admin = await ClientAsync(_adminId, AppRoles.Admin);
    }

    public async Task DisposeAsync()
    {
        if (_app is not null)
        {
            await _app.DisposeAsync();
        }
    }

    private static async Task<Guid> TaiKhoanAsync(string ten, string vaiTro, LoaiNguoiDung? loai)
    {
        await using var db = MySqlThat.TaoDb();
        var taiKhoan = new tai_khoan
        {
            ten_dang_nhap = "u" + Guid.NewGuid().ToString("N"), ho_ten = ten, vai_tro = vaiTro, ngay_tao = DateTime.UtcNow,
        };
        db.Add(taiKhoan);
        if (loai is { } loaiNguoiDung)
        {
            db.Add(new ho_so_nguoi_dung
            {
                tai_khoan_id = taiKhoan.Id, ten_hien_thi = ten, loai_nguoi_dung = loaiNguoiDung, ngay_tao = DateTime.UtcNow,
            });
        }

        if (loai is LoaiNguoiDung.pt or LoaiNguoiDung.ca_hai)
        {
            db.Add(new ho_so_pt { ho_so_id = taiKhoan.Id, chuyen_mon = ["tang_co"], so_nam_kinh_nghiem = 3, ngay_tao = DateTime.UtcNow });
        }

        await db.SaveChangesAsync();
        return taiKhoan.Id;
    }

    private async Task<HttpClient> ClientAsync(Guid taiKhoanId, string vaiTro = AppRoles.User)
    {
        var phien = await MySqlDuLieuMau.PhienAsync(taiKhoanId);
        var token = _app.Services.GetRequiredService<ITokenIssuer>()
            .CreateAccessToken(new AccessTokenRequest(taiKhoanId, "test.user", vaiTro, phien));
        var client = _app.GetTestClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token.Token);
        return client;
    }

    private static async Task<T> ThemAsync<T>(T entity) where T : class
    {
        await using var db = MySqlThat.TaoDb();
        db.Add(entity);
        await db.SaveChangesAsync();
        return entity;
    }

    private async Task<JsonElement> DocAsync(string duong)
    {
        var res = await _admin.GetAsync($"{Web}/{duong}");
        Assert.True(res.IsSuccessStatusCode, $"{duong}: {(int)res.StatusCode} {await res.Content.ReadAsStringAsync()}");
        return await res.Content.ReadFromJsonAsync<JsonElement>();
    }

    private async Task<HttpResponseMessage> GuiAsync(string duong, object? body = null) =>
        await _admin.PostAsJsonAsync($"{Web}/{duong}", body ?? new { });

    private async Task<int> SoNhatKyAsync(Guid doiTuongId, string hanhDong) =>
        (await DocAsync($"nhat-ky?doi_tuong_id={doiTuongId}&hanh_dong={hanhDong}")).GetProperty("meta").GetProperty("total").GetInt32();

    [MySqlFact]
    public async Task Pt_bi_tu_choi_co_ly_do_roi_gui_lai_va_duoc_duyet()
    {
        var ten = "PT " + Guid.NewGuid().ToString("N")[..8];
        var pt = await TaiKhoanAsync(ten, AppRoles.User, LoaiNguoiDung.pt);

        var hangCho = await DocAsync($"xac-minh-pt?search={Uri.EscapeDataString(ten)}");
        Assert.Equal(pt, Assert.Single(hangCho.GetProperty("data").EnumerateArray()).GetProperty("tai_khoan_id").GetGuid());
        var chiTiet = await DocAsync($"xac-minh-pt/{pt}");
        Assert.Equal("Tăng cơ", chiTiet.GetProperty("chuyen_mon")[0].GetString());
        Assert.Equal(0, chiTiet.GetProperty("chung_chi").GetArrayLength());

        Assert.Equal(HttpStatusCode.BadRequest, (await GuiAsync($"xac-minh-pt/{pt}/tu-choi", new { ly_do = " " })).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await GuiAsync($"xac-minh-pt/{pt}/tu-choi", new { ly_do = "Thiếu chứng chỉ" })).StatusCode);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await GuiAsync($"xac-minh-pt/{pt}/tu-choi", new { ly_do = "Lần hai" })).StatusCode);

        var ptClient = await ClientAsync(pt);
        var hoSo = await ptClient.GetFromJsonAsync<JsonElement>("/api/v1/mob/ho-so");
        Assert.Equal("Thiếu chứng chỉ", hoSo.GetProperty("ly_do_tu_choi").GetString());
        var luu = await ptClient.PutAsJsonAsync("/api/v1/mob/ho-so", new
        {
            loai_nguoi_dung = "pt", chuyen_mon = new[] { "tang_co" }, so_nam_kinh_nghiem = 4,
        });
        Assert.True(luu.IsSuccessStatusCode, await luu.Content.ReadAsStringAsync());
        var sauLuu = await luu.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal("dang_xem_xet", sauLuu.GetProperty("trang_thai_xac_minh").GetString());
        Assert.Equal(JsonValueKind.Null, sauLuu.GetProperty("ly_do_tu_choi").ValueKind);

        Assert.Equal(HttpStatusCode.OK, (await GuiAsync($"xac-minh-pt/{pt}/duyet")).StatusCode);
        Assert.Equal("da_xac_minh", (await DocAsync($"xac-minh-pt/{pt}")).GetProperty("trang_thai_xac_minh").GetString());
        Assert.Equal(HttpStatusCode.OK, (await GuiAsync($"xac-minh-pt/{pt}/thu-hoi", new { ly_do = "Bị tố cáo" })).StatusCode);

        await using var db = MySqlThat.TaoDb();
        Assert.Equal(3, await db.Set<thong_bao>().CountAsync(t => t.tai_khoan_id == pt && t.loai_thong_bao == LoaiThongBao.xac_minh_pt));
        Assert.Equal(1, await SoNhatKyAsync(pt, "duyet"));
        Assert.Equal(1, await SoNhatKyAsync(pt, "thu_hoi_xac_minh"));
    }

    [MySqlFact]
    public async Task Hai_admin_cung_quyet_dinh_thi_duyet_khong_bi_ghi_de()
    {
        for (var vong = 0; vong < 5; vong++)
        {
            var pt = await TaiKhoanAsync("PT đua", AppRoles.User, LoaiNguoiDung.pt);
            var ketQua = await Task.WhenAll(
                GuiAsync($"xac-minh-pt/{pt}/duyet"), GuiAsync($"xac-minh-pt/{pt}/tu-choi", new { ly_do = "Đua" }));

            // Từ chối xong rồi duyệt là hợp lệ (sửa quyết định), nên chỉ cấm trường hợp duyệt xong mà từ chối vẫn thắng.
            var duyetThang = ketQua[0].StatusCode == HttpStatusCode.OK;
            Assert.True(duyetThang);
            Assert.Equal("da_xac_minh", (await DocAsync($"xac-minh-pt/{pt}")).GetProperty("trang_thai_xac_minh").GetString());
        }
    }

    [MySqlFact]
    public async Task Tong_quan_dem_dung_nguoi_dung_pt_goi_va_noi_dung()
    {
        var truoc = await DocAsync("tong-quan?so_ngay=30");
        var hocVien = await TaiKhoanAsync("Học viên", AppRoles.User, LoaiNguoiDung.hoc_vien);
        var caHai = await TaiKhoanAsync("Cả hai", AppRoles.User, LoaiNguoiDung.ca_hai);
        await TaiKhoanAsync("Chưa có hồ sơ", AppRoles.User, null);
        await TaiKhoanAsync("Quản trị không tính là người dùng", AppRoles.Admin, null);
        await ThemAsync(new bai_viet { tac_gia_id = hocVien, noi_dung = "Bài", trang_thai = TrangThaiBaiViet.da_dang, ngay_tao = DateTime.UtcNow });
        var goi = await ThemAsync(new goi_dich_vu { ma = "g" + Guid.NewGuid().ToString("N")[..12], ten = "Gói thử", ngay_tao = DateTime.UtcNow });
        Assert.Equal(
            HttpStatusCode.NoContent,
            (await GuiAsync($"goi-dich-vu/{goi.Id}/gan", new
            {
                tai_khoan_id = caHai, den_ngay = DateOnly.FromDateTime(DateTime.UtcNow.AddDays(3)).ToString("yyyy-MM-dd"),
            })).StatusCode);
        var sau = await DocAsync("tong-quan?so_ngay=30");

        int Tang(string nhom, string cot) =>
            sau.GetProperty(nhom).GetProperty(cot).GetInt32() - truoc.GetProperty(nhom).GetProperty(cot).GetInt32();
        Assert.Equal(3, Tang("nguoi_dung", "tong"));
        Assert.Equal(1, Tang("nguoi_dung", "hoc_vien"));
        Assert.Equal(1, Tang("nguoi_dung", "ca_hai"));
        Assert.Equal(1, Tang("nguoi_dung", "chua_co_ho_so"));
        Assert.Equal(3, Tang("nguoi_dung", "moi"));
        Assert.Equal(1, Tang("pt", "cho_duyet"));
        Assert.Equal(1, Tang("viec_cho", "pt_cho_duyet"));
        Assert.Equal(1, Tang("noi_dung", "bai_viet_moi"));

        var goiDangDung = sau.GetProperty("goi_dich_vu").EnumerateArray().Single(g => g.GetProperty("id").GetGuid() == goi.Id);
        Assert.Equal(1, goiDangDung.GetProperty("so_nguoi_dung").GetInt32());
        Assert.Equal(1, goiDangDung.GetProperty("sap_het_han").GetInt32());
        Assert.Equal(
            sau.GetProperty("nguoi_dung").GetProperty("tong").GetInt32(),
            sau.GetProperty("goi_dich_vu").EnumerateArray().Sum(g => g.GetProperty("so_nguoi_dung").GetInt32()));

        var theoNgay = sau.GetProperty("theo_ngay").EnumerateArray().ToList();
        Assert.Equal(30, theoNgay.Count);
        Assert.Equal(
            sau.GetProperty("nguoi_dung").GetProperty("moi").GetInt32(), theoNgay.Sum(n => n.GetProperty("tai_khoan_moi").GetInt32()));
        Assert.Equal(HttpStatusCode.BadRequest, (await _admin.GetAsync($"{Web}/tong-quan?so_ngay=5000")).StatusCode);
    }

    [MySqlFact]
    public async Task Goi_dich_vu_gan_doi_va_tro_ve_mac_dinh()
    {
        var hocVien = await TaiKhoanAsync("Đổi gói", AppRoles.User, LoaiNguoiDung.hoc_vien);
        var ma = "g" + Guid.NewGuid().ToString("N")[..12];
        var tao = await GuiAsync("goi-dich-vu", new { ma, ten = "Gói A", so_lo_trinh_pt_toi_da = 5 });
        Assert.Equal(HttpStatusCode.Created, tao.StatusCode);
        var goiId = (await tao.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        Assert.Equal(HttpStatusCode.Conflict, (await GuiAsync("goi-dich-vu", new { ma, ten = "Trùng" })).StatusCode);

        var sua = await _admin.PutAsJsonAsync($"{Web}/goi-dich-vu/{goiId}", new { ten = "Gói B", so_lo_trinh_pt_toi_da = (int?)null });
        Assert.Equal(HttpStatusCode.OK, sua.StatusCode);
        Assert.Equal(
            HttpStatusCode.BadRequest,
            (await GuiAsync($"goi-dich-vu/{goiId}/gan", new { tai_khoan_id = hocVien, den_ngay = "2020-01-01" })).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await GuiAsync($"goi-dich-vu/{goiId}/gan", new { tai_khoan_id = hocVien })).StatusCode);

        Assert.Equal(1, (await DocAsync($"goi-dich-vu/{goiId}/tai-khoan")).GetProperty("meta").GetProperty("total").GetInt32());
        var hoSo = await DocAsync($"users/{hocVien}/ho-so");
        Assert.Equal(ma, hoSo.GetProperty("goi")[0].GetProperty("ma").GetString());
        Assert.DoesNotContain("can_nang", hoSo.GetRawText());
        Assert.DoesNotContain("ngay_sinh", hoSo.GetRawText());

        var macDinh = (await DocAsync("goi-dich-vu")).EnumerateArray().Single(g => g.GetProperty("mac_dinh").GetBoolean());
        await GuiAsync($"goi-dich-vu/{macDinh.GetProperty("id").GetGuid()}/gan", new { tai_khoan_id = hocVien });
        Assert.Equal(0, (await DocAsync($"goi-dich-vu/{goiId}/tai-khoan")).GetProperty("meta").GetProperty("total").GetInt32());
        Assert.Equal(2, await SoNhatKyAsync(hocVien, "gan_goi"));
    }

    [MySqlFact]
    public async Task An_hien_bai_viet_binh_luan_va_xu_ly_bao_cao()
    {
        var tacGia = await TaiKhoanAsync("Tác giả", AppRoles.User, LoaiNguoiDung.hoc_vien);
        var nguoiKhac = await TaiKhoanAsync("Người báo cáo", AppRoles.User, LoaiNguoiDung.hoc_vien);
        var bai = await ThemAsync(new bai_viet
        {
            tac_gia_id = tacGia, noi_dung = "Bài vi phạm", trang_thai = TrangThaiBaiViet.da_dang, ngay_tao = DateTime.UtcNow, ngay_dang = DateTime.UtcNow,
        });
        var binhLuan = await ThemAsync(new tuong_tac_bai_viet
        {
            bai_viet_id = bai.Id, tai_khoan_id = tacGia, loai_tuong_tac = LoaiTuongTac.binh_luan, noi_dung = "Bình luận xấu", ngay_tao = DateTime.UtcNow,
        });

        var khach = await ClientAsync(nguoiKhac);
        foreach (var (loai, id) in new[] { ("bai_viet", bai.Id), ("tuong_tac_bai_viet", binhLuan.Id), ("tai_khoan", tacGia) })
        {
            var gui = await khach.PostAsJsonAsync("/api/v1/mob/bao-cao", new { loai_doi_tuong = loai, doi_tuong_id = id, ly_do = "spam" });
            Assert.Equal(HttpStatusCode.Created, gui.StatusCode);
        }

        var danhSach = (await DocAsync("bao-cao?trang_thai=moi&page_size=100")).GetProperty("items").EnumerateArray()
            .Where(b => b.GetProperty("nguoi_bao_cao").GetProperty("id").GetGuid() == nguoiKhac)
            .ToDictionary(b => b.GetProperty("loai_doi_tuong").GetString()!);
        Assert.Equal(3, danhSach.Count);
        Assert.Equal("Bài vi phạm", danhSach["bai_viet"].GetProperty("doi_tuong").GetProperty("noi_dung").GetString());
        Assert.Equal("Tác giả", danhSach["tuong_tac_bai_viet"].GetProperty("doi_tuong").GetProperty("chu_so_huu").GetProperty("ten").GetString());
        Assert.Equal("Tác giả", danhSach["tai_khoan"].GetProperty("doi_tuong").GetProperty("chu_so_huu").GetProperty("ten").GetString());
        Assert.Equal(1, (await DocAsync($"quan-ly-bai-viet?tac_gia_id={tacGia}")).GetProperty("data")[0].GetProperty("so_bao_cao_mo").GetInt32());

        foreach (var loai in new[] { "tuong_tac_bai_viet", "bai_viet" })
        {
            var xuLy = await GuiAsync(
                $"bao-cao/{danhSach[loai].GetProperty("id").GetGuid()}/xu-ly", new { trang_thai = "da_giai_quyet", an_khan_cap = true });
            Assert.Equal(HttpStatusCode.OK, xuLy.StatusCode);
        }

        Assert.Equal(HttpStatusCode.NotFound, (await khach.GetAsync($"/api/v1/mob/baiviet/{bai.Id}")).StatusCode);
        Assert.Equal(1, (await DocAsync($"quan-ly-bai-viet/binh-luan?bai_viet_id={bai.Id}&dang_hien=false")).GetProperty("meta").GetProperty("total").GetInt32());
        Assert.Equal(HttpStatusCode.NoContent, (await GuiAsync($"quan-ly-bai-viet/{bai.Id}/hien")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await GuiAsync($"quan-ly-bai-viet/binh-luan/{binhLuan.Id}/hien")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await khach.GetAsync($"/api/v1/mob/baiviet/{bai.Id}")).StatusCode);
        Assert.Equal(1, await SoNhatKyAsync(bai.Id, "an"));
    }

    [MySqlFact]
    public async Task Danh_muc_them_doi_ten_ngung_dung()
    {
        var ma = "m" + Guid.NewGuid().ToString("N")[..12];
        var tao = await GuiAsync("danh-muc", new { ma_dinh_danh = "khu_vuc", ma, ten = "Tỉnh thử" });
        Assert.Equal(HttpStatusCode.Created, tao.StatusCode);
        var chaId = (await tao.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        var con = await GuiAsync("danh-muc", new { ma_dinh_danh = "khu_vuc", ma = ma + "_1", ten = "Phường thử", danh_muc_cap_tren_id = chaId });
        var conId = (await con.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
        Assert.Equal(HttpStatusCode.Conflict, (await GuiAsync("danh-muc", new { ma_dinh_danh = "khu_vuc", ma, ten = "Trùng" })).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await GuiAsync("danh-muc", new { ma_dinh_danh = "loai_la", ma, ten = "Lạ" })).StatusCode);

        var sua = await _admin.PutAsJsonAsync($"{Web}/danh-muc/{chaId}", new { ten = "Tỉnh mới", dang_dung = false });
        Assert.Equal(HttpStatusCode.OK, sua.StatusCode);

        await using var db = MySqlThat.TaoDb();
        Assert.Equal("Tỉnh mới/Phường thử", (await db.Set<GymBase.Entities.DI.danh_muc>().SingleAsync(d => d.Id == conId)).muc_luc);
        var loc = await DocAsync($"danh-muc?filter=ma_dinh_danh:eq:khu_vuc,dang_dung:eq:false&search={ma}".Replace("dang_dung", "tinh_trang"));
        Assert.Equal(1, loc.GetProperty("meta").GetProperty("total").GetInt32());
        Assert.Contains((await DocAsync("danh-muc/loai")).EnumerateArray(), l => l.GetProperty("ma_dinh_danh").GetString() == "khu_vuc");
        Assert.Equal(HttpStatusCode.MethodNotAllowed, (await _admin.DeleteAsync($"{Web}/danh-muc/{chaId}")).StatusCode);
    }

    [MySqlFact]
    public async Task Thong_bao_hang_loat_dung_nhom_va_khong_ai_nhan_hai_lan()
    {
        var hocVien = await TaiKhoanAsync("HV nhận", AppRoles.User, LoaiNguoiDung.hoc_vien);
        var pt = await TaiKhoanAsync("PT nhận", AppRoles.User, LoaiNguoiDung.pt);
        var tat = await TaiKhoanAsync("PT tắt", AppRoles.User, LoaiNguoiDung.pt);
        await ThemAsync(new cai_dat_thong_bao { tai_khoan_id = tat, loai_thong_bao = LoaiThongBao.he_thong, bat = false, ngay_tao = DateTime.UtcNow });
        var tao = await GuiAsync("thong-bao-he-thong", new { tieu_de = "Bảo trì", noi_dung = "Tối nay", nhom_nhan = "pt" });
        Assert.Equal(HttpStatusCode.Accepted, tao.StatusCode);
        var id = (await tao.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();

        // Hai tiến trình cùng phát: lượt thua có thể ném lỗi, nhưng dữ liệu cuối cùng phải đúng.
        await Task.WhenAll(Enumerable.Range(0, 2).Select(_ => PhatHetAsync()));
        await PhatHetAsync();

        await using var db = MySqlThat.TaoDb();
        var dongs = await db.Set<thong_bao>().Where(t => t.doi_tuong_id == id).ToListAsync();
        Assert.DoesNotContain(dongs, d => d.tai_khoan_id == hocVien);
        Assert.Equal(KenhThongBao.push, Assert.Single(dongs, d => d.tai_khoan_id == pt).kenh);
        Assert.Equal(KenhThongBao.chi_hop_thu, Assert.Single(dongs, d => d.tai_khoan_id == tat).kenh);
        var dot = await db.Set<dot_thong_bao>().SingleAsync(d => d.Id == id);
        Assert.Equal(TrangThaiDotThongBao.hoan_tat, dot.trang_thai);
        Assert.Equal(dongs.Count, dot.so_nguoi_nhan);
        Assert.Contains((await DocAsync("thong-bao-he-thong")).GetProperty("data").EnumerateArray(), d => d.GetProperty("id").GetGuid() == id);
    }

    private async Task PhatHetAsync()
    {
        for (var con = true; con;)
        {
            await using var scope = _app.Services.CreateAsyncScope();
            try
            {
                con = await scope.ServiceProvider.GetRequiredService<DotThongBaoGuiService>().BLPhatLoTiepAsync(CancellationToken.None);
            }
            catch (Exception ex) when (ex is InvalidOperationException or DbUpdateException)
            {
                con = true;
            }
        }
    }

    [MySqlFact]
    public async Task Lo_trinh_khong_lo_du_lieu_suc_khoe_va_nhat_ky_co_ten()
    {
        var pt = await TaiKhoanAsync("PT lộ trình", AppRoles.User, LoaiNguoiDung.pt);
        await ThemAsync(new lo_trinh
        {
            pt_id = pt, nguoi_tao_id = pt, loai_lo_trinh = LoaiLoTrinh.nhom, ten_lo_trinh = "Lộ trình quản trị",
            ngay_bat_dau = DateOnly.FromDateTime(DateTime.UtcNow), phien_ban = 1, trang_thai = TrangThaiLoTrinh.dang_hoat_dong, ngay_tao = DateTime.UtcNow,
        });
        var ds = await DocAsync("lo-trinh?trang_thai=dang_hoat_dong&co_pt=true&loai_lo_trinh=nhom&page_size=100");
        var dong = ds.GetProperty("data").EnumerateArray().Single(l => l.GetProperty("pt").GetProperty("id").GetGuid() == pt);
        Assert.False(dong.TryGetProperty("muc_tieu", out _));
        Assert.Equal(HttpStatusCode.BadRequest, (await _admin.GetAsync($"{Web}/lo-trinh?trang_thai=la")).StatusCode);

        await GuiAsync($"users/{pt}/khoa", new { ly_do = "Thử" });
        var nhatKy = (await DocAsync($"nhat-ky?doi_tuong_id={pt}&loai_doi_tuong=tai_khoan")).GetProperty("data")[0];
        Assert.Equal("khoa", nhatKy.GetProperty("hanh_dong").GetString());
        Assert.Equal("PT lộ trình", nhatKy.GetProperty("ten_doi_tuong").GetString());
        Assert.Equal("Quản trị thử", nhatKy.GetProperty("nguoi_thuc_hien").GetProperty("ten").GetString());
        Assert.Equal("Thử", nhatKy.GetProperty("du_lieu_sau").GetProperty("ly_do").GetString());
        await DocAsync("tong-quan/viec-cho");
    }
}
