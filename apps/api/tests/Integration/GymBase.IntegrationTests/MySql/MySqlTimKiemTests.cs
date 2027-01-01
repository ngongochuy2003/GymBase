using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Base.Auth;
using GymBase.DLBiz.Contract;
using GymBase.DLBiz.Contract.DLTimKiem;
using GymBase.DLBiz.MySql.DLTimKiem;
using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.IntegrationTests.MySql;

/// <summary>
/// Tìm người và bài viết qua HTTP trên MySQL thật: các dòng "ai thấy gì" ở mục 1.10 của
/// docs/architecture/tim-kiem-nguoi-va-bai-viet.md, so khớp không dấu và tải theo con trỏ.
/// Mỗi test dùng một mã riêng trong tên và nội dung để không thấy dữ liệu của test khác.
/// </summary>
[Trait("Category", "MySql")]
public sealed class MySqlTimKiemTests : IAsyncLifetime
{
    private const string Nguoi = "/api/v1/mob/tim-kiem/nguoi";
    private const string Bai = "/api/v1/mob/tim-kiem/bai-viet";

    private readonly string _ma = "z" + Guid.NewGuid().ToString("N")[..10];
    private readonly List<Guid> _admins = [];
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

        // Trang tổng quan coi Admin là không có hồ sơ: để lại hồ sơ Admin thì số "chưa có hồ sơ" của test khác bị sai.
        if (_admins.Count > 0)
        {
            await using var db = MySqlThat.TaoDb();
            await db.Set<ho_so_nguoi_dung>().Where(h => _admins.Contains(h.tai_khoan_id)).ExecuteDeleteAsync();
        }
    }

    private async Task<HttpClient> ClientAsync(Guid taiKhoanId)
    {
        var phien = await MySqlDuLieuMau.PhienAsync(taiKhoanId);
        var token = _app.Services.GetRequiredService<ITokenIssuer>()
            .CreateAccessToken(new AccessTokenRequest(taiKhoanId, "test.user", "User", phien));
        var client = _app.GetTestClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token.Token);
        return client;
    }

    private async Task<Guid> TaoNguoiAsync(
        string ten, LoaiNguoiDung loai = LoaiNguoiDung.hoc_vien, bool hoatDong = true, string vaiTro = "User")
    {
        await using var db = MySqlThat.TaoDb();
        var tk = new tai_khoan
        {
            ten_dang_nhap = "u" + Guid.NewGuid().ToString("N"),
            ho_ten = ten,
            vai_tro = vaiTro,
            dang_hoat_dong = hoatDong,
            ngay_tao = DateTime.UtcNow,
        };
        db.Add(tk);
        db.Add(new ho_so_nguoi_dung { tai_khoan_id = tk.Id, ten_hien_thi = ten, loai_nguoi_dung = loai, ngay_tao = DateTime.UtcNow });
        await db.SaveChangesAsync();
        if (vaiTro == "Admin")
        {
            _admins.Add(tk.Id);
        }

        return tk.Id;
    }

    private static async Task<Guid> TaoBaiAsync(
        Guid tacGia,
        string noiDung,
        CheDoHienThi cheDo = CheDoHienThi.cong_khai,
        TrangThaiBaiViet trangThai = TrangThaiBaiViet.da_dang,
        DateTime? ngayDang = null)
    {
        await using var db = MySqlThat.TaoDb();
        var bai = new bai_viet
        {
            tac_gia_id = tacGia,
            noi_dung = noiDung,
            loai_bai_viet = LoaiBaiViet.van_ban,
            che_do_hien_thi = cheDo,
            trang_thai = trangThai,
            ngay_dang = ngayDang ?? DateTime.UtcNow,
            ngay_tao = DateTime.UtcNow,
        };
        db.Add(bai);
        await db.SaveChangesAsync();
        return bai.Id;
    }

    private static async Task ThemAsync(object dong)
    {
        await using var db = MySqlThat.TaoDb();
        db.Add(dong);
        await db.SaveChangesAsync();
    }

    private static async Task<(List<Guid> Ids, JsonElement Body)> TimAsync(HttpClient client, string url, string tuKhoa, string them = "")
    {
        var response = await client.GetAsync($"{url}?search={Uri.EscapeDataString(tuKhoa)}{them}");
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        var khoa = url == Nguoi ? "tai_khoan_id" : "id";
        return (body.GetProperty("data").EnumerateArray().Select(x => x.GetProperty(khoa).GetGuid()).ToList(), body);
    }

    [MySqlFact]
    public async Task Tim_nguoi_bo_tai_khoan_khoa_admin_va_hai_ben_chan_nhau()
    {
        var toi = await TaoNguoiAsync($"{_ma} Tôi");
        var thuong = await TaoNguoiAsync($"{_ma} Thường");
        var khoa = await TaoNguoiAsync($"{_ma} Khóa", hoatDong: false);
        var admin = await TaoNguoiAsync($"{_ma} Quản trị", vaiTro: "Admin");
        var toiChan = await TaoNguoiAsync($"{_ma} Bị chặn");
        var chanToi = await TaoNguoiAsync($"{_ma} Chặn tôi");
        await ThemAsync(new chan_tai_khoan { nguoi_chan_id = toi, nguoi_bi_chan_id = toiChan, ngay_chan = DateTime.UtcNow });
        await ThemAsync(new chan_tai_khoan { nguoi_chan_id = chanToi, nguoi_bi_chan_id = toi, ngay_chan = DateTime.UtcNow });

        var (ids, _) = await TimAsync(await ClientAsync(toi), Nguoi, _ma);

        Assert.Equal([thuong, toi], ids);
        Assert.DoesNotContain(khoa, ids);
        Assert.DoesNotContain(admin, ids);
    }

    [MySqlFact]
    public async Task Tim_pt_trung_khoa_sap_xep_thi_cac_trang_theo_thu_tu_id()
    {
        var pts = new List<Guid>();
        for (var i = 0; i < 7; i++)
        {
            var id = await TaoNguoiAsync($"{_ma} PT", LoaiNguoiDung.pt);
            await ThemAsync(new ho_so_pt { ho_so_id = id, chuyen_mon = [_ma], so_nam_kinh_nghiem = 3, ngay_tao = DateTime.UtcNow });
            pts.Add(id);
        }

        var client = await ClientAsync(await TaoNguoiAsync("Người tìm"));
        var daTai = new List<Guid>();
        for (var trang = 1; trang <= 3; trang++)
        {
            var body = await client.GetFromJsonAsync<JsonElement>($"/api/v1/mob/pt?chuyen_mon={_ma}&page={trang}&page_size=3");
            Assert.Equal(3, body.GetProperty("meta").GetProperty("total_page").GetInt32());
            daTai.AddRange(body.GetProperty("data").EnumerateArray().Select(p => p.GetProperty("tai_khoan_id").GetGuid()));
        }

        Assert.Equal(pts.Order(), daTai);
    }

    [MySqlFact]
    public async Task Tim_nguoi_xep_ban_be_roi_dang_theo_doi_loc_pt_va_tai_tiep_bang_con_tro()
    {
        var toi = await TaoNguoiAsync("Người tìm");
        var la = await TaoNguoiAsync($"{_ma} An");
        var theoDoi = await TaoNguoiAsync($"{_ma} Bình", LoaiNguoiDung.pt);
        var ban = await TaoNguoiAsync($"{_ma} Cường", LoaiNguoiDung.ca_hai);
        await ThemAsync(new theo_doi { nguoi_theo_doi_id = toi, nguoi_duoc_theo_doi_id = theoDoi, ngay_theo_doi = DateTime.UtcNow });
        await MySqlDuLieuMau.BanBeAsync(toi, ban);
        var client = await ClientAsync(toi);

        var (trang1, body1) = await TimAsync(client, Nguoi, _ma, "&page_size=2");
        var meta = body1.GetProperty("meta");
        var (trang2, body2) = await TimAsync(client, Nguoi, _ma, $"&page_size=2&cursor={meta.GetProperty("cursor").GetString()}");

        Assert.Equal([ban, theoDoi], trang1);
        Assert.Equal([la], trang2);
        Assert.False(body2.GetProperty("meta").GetProperty("has_more").GetBoolean());
        Assert.Equal("ban_be", body1.GetProperty("data")[0].GetProperty("quan_he").GetString());
        Assert.Equal("dang_theo_doi", body1.GetProperty("data")[1].GetProperty("quan_he").GetString());

        var (pt, _) = await TimAsync(client, Nguoi, _ma, "&loai=pt");
        var (hocVien, _) = await TimAsync(client, Nguoi, _ma, "&loai=hoc_vien");
        Assert.Equal([ban, theoDoi], pt);
        Assert.Equal([ban, la], hocVien);
    }

    [MySqlFact]
    public async Task Tim_khong_phan_biet_hoa_thuong_dau_va_coi_ky_tu_dai_dien_la_chu_thuong()
    {
        var toi = await TaoNguoiAsync("Người tìm");
        var dung = await TaoBaiAsync(toi, $"{_ma} Tập Đùi 100% sức");
        await TaoBaiAsync(toi, $"{_ma} tập đùi 1000 sức");
        var client = await ClientAsync(toi);

        var (khongDau, _) = await TimAsync(client, Bai, $"{_ma} tap dui");
        var (phanTram, _) = await TimAsync(client, Bai, "100%");

        Assert.Equal(2, khongDau.Count);
        Assert.Contains(dung, phanTram);
        Assert.Single(phanTram, id => id == dung);
        Assert.DoesNotContain((await TimAsync(client, Bai, $"{_ma}_tập")).Ids, id => id == dung);
    }

    [MySqlFact]
    public async Task Tim_ten_nguoi_dung_co_a_cong_o_dau_van_ra()
    {
        var toi = await TaoNguoiAsync("Người tìm");
        var can = await TaoNguoiAsync("Khác tên");
        await using (var db = MySqlThat.TaoDb())
        {
            await db.Set<ho_so_nguoi_dung>().Where(h => h.tai_khoan_id == can)
                .ExecuteUpdateAsync(s => s.SetProperty(h => h.ten_nguoi_dung, $"{_ma}.sua"));
        }

        var client = await ClientAsync(toi);

        Assert.Equal([can], (await TimAsync(client, Nguoi, $"@{_ma}.sua")).Ids);
        Assert.Equal([can], (await TimAsync(client, Nguoi, _ma)).Ids);
        Assert.Empty((await TimAsync(client, Nguoi, $"@@{_ma}")).Ids);
    }

    [MySqlFact]
    public async Task Tim_bai_chi_ra_bai_duoc_xem()
    {
        var toi = await TaoNguoiAsync("Người tìm");
        var tacGia = await TaoNguoiAsync("Tác giả");
        var dangTheo = await TaoNguoiAsync("Được theo dõi");
        var biKhoa = await TaoNguoiAsync("Bị khóa", hoatDong: false);
        var biChan = await TaoNguoiAsync("Bị chặn");
        var admin = await TaoNguoiAsync("Quản trị", vaiTro: "Admin");
        await ThemAsync(new theo_doi { nguoi_theo_doi_id = toi, nguoi_duoc_theo_doi_id = dangTheo, ngay_theo_doi = DateTime.UtcNow });
        await ThemAsync(new chan_tai_khoan { nguoi_chan_id = biChan, nguoi_bi_chan_id = toi, ngay_chan = DateTime.UtcNow });

        var moc = DateTime.UtcNow;
        var congKhai = await TaoBaiAsync(tacGia, _ma, ngayDang: moc.AddMinutes(-5));
        var cuaAdmin = await TaoBaiAsync(admin, _ma, ngayDang: moc.AddMinutes(-4));
        var choTheoDoi = await TaoBaiAsync(dangTheo, _ma, CheDoHienThi.nguoi_theo_doi, ngayDang: moc.AddMinutes(-3));
        var riengCuaToi = await TaoBaiAsync(toi, _ma, CheDoHienThi.rieng_tu, ngayDang: moc.AddMinutes(-2));
        await TaoBaiAsync(tacGia, _ma, CheDoHienThi.nguoi_theo_doi);
        await TaoBaiAsync(tacGia, _ma, CheDoHienThi.rieng_tu);
        await TaoBaiAsync(tacGia, _ma, trangThai: TrangThaiBaiViet.nhap);
        await TaoBaiAsync(biKhoa, _ma);
        await TaoBaiAsync(biChan, _ma);
        var daBaoCao = await TaoBaiAsync(tacGia, _ma);
        await ThemAsync(new bao_cao_vi_pham
        {
            nguoi_bao_cao_id = toi,
            loai_doi_tuong = LoaiDoiTuongBaoCao.bai_viet,
            doi_tuong_id = daBaoCao,
            ly_do = LyDoBaoCao.spam,
            trang_thai = TrangThaiBaoCao.moi,
            ngay_tao = DateTime.UtcNow,
        });
        var client = await ClientAsync(toi);

        var (ids, _) = await TimAsync(client, Bai, _ma);
        Assert.Equal([riengCuaToi, choTheoDoi, cuaAdmin, congKhai], ids);

        var (trang1, body) = await TimAsync(client, Bai, _ma, "&page_size=3");
        var (trang2, _) = await TimAsync(client, Bai, _ma, $"&page_size=3&cursor={body.GetProperty("meta").GetProperty("cursor").GetString()}");
        Assert.Equal(ids, [.. trang1, .. trang2]);
    }

    /// <summary>Cửa sổ LIKE nhỏ để phần cũ đi qua chỉ mục FULLTEXT: hai đường phải khớp giống nhau.</summary>
    [MySqlFact]
    public async Task Bai_cu_ngoai_cua_so_van_ra_qua_fulltext_dung_thu_tu_va_khong_dau()
    {
        var toi = await TaoNguoiAsync("Người tìm");
        // Ngày ở tương lai để các bài này chắc chắn là mới nhất so với dữ liệu của test khác.
        var moc = DateTime.UtcNow.AddDays(1);
        var moi = await TaoBaiAsync(toi, $"{_ma} Mai tập lại", ngayDang: moc.AddMinutes(3));
        await TaoBaiAsync(toi, "bài không liên quan", ngayDang: moc.AddMinutes(2));
        var cu = await TaoBaiAsync(toi, $"{_ma} Mai tập lại buổi cũ", ngayDang: moc.AddMinutes(1));
        var cuNhat = await TaoBaiAsync(toi, $"{_ma} mai tap lai", ngayDang: moc);
        await TaoBaiAsync(toi, $"{_ma} lại tập mai", ngayDang: moc.AddMinutes(-1));

        await using var db = MySqlThat.TaoDb();
        var repo = new TimKiemRepository(db, cuaSoLike: 2);
        var tatCa = await repo.DLFindBaiVietAsync(toi, $"{_ma} mai tap lai", [], null, 10);
        var trang1 = await repo.DLFindBaiVietAsync(toi, $"{_ma} mai tap lai", [], null, 2);
        var trang2 = await repo.DLFindBaiVietAsync(toi, $"{_ma} mai tap lai", [], new ConTroBaiViet(trang1[^1].ngay_dang!.Value, trang1[^1].Id), 2);

        Assert.Equal([moi, cu, cuNhat], tatCa.Select(b => b.Id));
        Assert.Equal([moi, cu], trang1.Select(b => b.Id));
        Assert.Equal([cuNhat], trang2.Select(b => b.Id));
    }

    [MySqlFact]
    public async Task Tu_khoa_qua_ngan_loai_sai_va_con_tro_hong_bi_tu_choi()
    {
        var client = await ClientAsync(await TaoNguoiAsync("Người tìm"));

        foreach (var url in new[] { $"{Bai}?search=a", $"{Nguoi}?search=ab&loai=admin", $"{Bai}?search=ab&cursor=hong" })
        {
            Assert.Equal(HttpStatusCode.BadRequest, (await client.GetAsync(url)).StatusCode);
        }
    }
}
