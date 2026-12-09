using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Base.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.IntegrationTests.MySql;

/// <summary>
/// Các tình huống đua của cuộc gọi qua HTTP, trên repository EF và MySQL 8.4 thật (khóa dòng hội thoại, UPDATE có điều kiện, unique
/// index trên cột sinh). Các request bắn song song thật nên mỗi tình huống lặp vài vòng, mỗi vòng dùng tài khoản và hội thoại mới.
/// Cần biến <c>GYMBASE_TEST_MYSQL</c> (xem <see cref="MySqlThat"/>).
/// </summary>
[Trait("Category", "MySql")]
public sealed class MySqlCuocGoiDuaTests : IAsyncLifetime
{
    private const string CuocGoi = "/api/v1/mob/cuoc-goi";
    private const int SoVong = 8;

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

    private async Task<HttpClient> ClientAsync(Guid taiKhoanId)
    {
        var phien = await MySqlDuLieuMau.PhienAsync(taiKhoanId);
        var token = _app.Services.GetRequiredService<ITokenIssuer>()
            .CreateAccessToken(new AccessTokenRequest(taiKhoanId, "test.user", "User", phien));
        var client = _app.GetTestClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token.Token);
        return client;
    }

    private static Task<HttpResponseMessage> GoiAsync(HttpClient client, Guid hoiThoai, Guid? maClient = null, string loai = "thoai") =>
        client.PostAsJsonAsync(CuocGoi, new { cuoc_tro_chuyen_id = hoiThoai, ma_client = maClient ?? Guid.NewGuid(), loai });

    private static async Task<JsonElement> DocAsync(HttpResponseMessage res) => await res.Content.ReadFromJsonAsync<JsonElement>();

    private static async Task<string> MaLoiAsync(HttpResponseMessage res) => (await DocAsync(res)).GetProperty("code").GetString()!;

    /// <summary>Hai tài khoản kết bạn, có hội thoại trực tiếp, và client của từng người.</summary>
    private async Task<(Guid A, Guid B, Guid HoiThoai, HttpClient CA, HttpClient CB)> HaiBanAsync()
    {
        var a = await MySqlDuLieuMau.TaiKhoanAsync("A");
        var b = await MySqlDuLieuMau.TaiKhoanAsync("B");
        await MySqlDuLieuMau.BanBeAsync(a, b);
        return (a, b, await MySqlDuLieuMau.HoiThoaiTrucTiepAsync(a, b), await ClientAsync(a), await ClientAsync(b));
    }

    private static async Task<List<cuoc_goi>> CacCuocGoiAsync(Guid hoiThoai)
    {
        await using var db = MySqlThat.TaoDb();
        return await db.Set<cuoc_goi>().Where(c => c.cuoc_tro_chuyen_id == hoiThoai).ToListAsync();
    }

    private static async Task<List<cuoc_goi_thanh_vien>> ThanhViensAsync(Guid cuocGoi)
    {
        await using var db = MySqlThat.TaoDb();
        return await db.Set<cuoc_goi_thanh_vien>().Where(tv => tv.cuoc_goi_id == cuocGoi).ToListAsync();
    }

    [MySqlFact]
    public async Task Hai_may_cung_bam_nghe_mot_ben_thang_ben_kia_409_CALL_STATE_CONFLICT()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var (_, b, hoiThoai, ca, cb) = await HaiBanAsync();
            var goi = await GoiAsync(ca, hoiThoai);
            Assert.Equal(HttpStatusCode.OK, goi.StatusCode);
            var id = (await DocAsync(goi)).GetProperty("id").GetGuid();

            var maySau = await ClientAsync(b); // cùng tài khoản, phiên (máy) khác
            var ketQua = await Task.WhenAll(
                cb.PostAsJsonAsync($"{CuocGoi}/{id}/nghe", new { thiet_bi_id = Guid.NewGuid() }),
                maySau.PostAsJsonAsync($"{CuocGoi}/{id}/nghe", new { thiet_bi_id = Guid.NewGuid() }));

            Assert.Equal(1, ketQua.Count(r => r.StatusCode == HttpStatusCode.OK));
            var thua = Assert.Single(ketQua, r => r.StatusCode == HttpStatusCode.Conflict);
            Assert.Equal("CALL_STATE_CONFLICT", await MaLoiAsync(thua));

            var cg = Assert.Single(await CacCuocGoiAsync(hoiThoai));
            Assert.Equal(TrangThaiCuocGoi.dang_goi, cg.trang_thai);
            var tvB = (await ThanhViensAsync(id)).Single(tv => tv.tai_khoan_id == b);
            Assert.Equal(TrangThaiThanhVienCuocGoi.da_vao, tvB.trang_thai);
        }
    }

    [MySqlFact]
    public async Task Nghe_va_tu_choi_cung_luc_chi_mot_ben_thang_va_du_lieu_khop_nhau()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var (a, b, hoiThoai, ca, cb) = await HaiBanAsync();
            var id = (await DocAsync(await GoiAsync(ca, hoiThoai))).GetProperty("id").GetGuid();

            var maySau = await ClientAsync(b);
            var nghe = cb.PostAsJsonAsync($"{CuocGoi}/{id}/nghe", new { });
            var tuChoi = maySau.PostAsync($"{CuocGoi}/{id}/tu-choi", null);
            await Task.WhenAll(nghe, tuChoi);

            var cg = Assert.Single(await CacCuocGoiAsync(hoiThoai));
            var tvs = await ThanhViensAsync(id);
            if (cg.trang_thai == TrangThaiCuocGoi.dang_goi)
            {
                Assert.Equal(HttpStatusCode.OK, (await nghe).StatusCode);
                Assert.Equal(TrangThaiThanhVienCuocGoi.da_vao, tvs.Single(tv => tv.tai_khoan_id == b).trang_thai);
            }
            else
            {
                Assert.Equal((TrangThaiCuocGoi.ket_thuc, KetQuaCuocGoi.tu_choi), (cg.trang_thai, cg.ket_qua));
                Assert.Equal(HttpStatusCode.Conflict, (await nghe).StatusCode);
                Assert.DoesNotContain(tvs, tv => tv.trang_thai == TrangThaiThanhVienCuocGoi.dang_do_chuong);
            }

            Assert.Equal(a, cg.nguoi_goi_id);
        }
    }

    [MySqlFact]
    public async Task Hai_nguoi_goi_nhau_cung_luc_thanh_mot_cuoc_duy_nhat()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var (a, b, hoiThoai, ca, cb) = await HaiBanAsync();

            var ketQua = await Task.WhenAll(GoiAsync(ca, hoiThoai), GoiAsync(cb, hoiThoai));

            Assert.All(ketQua, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
            var cgs = await CacCuocGoiAsync(hoiThoai);
            var cg = Assert.Single(cgs);
            Assert.Equal(TrangThaiCuocGoi.dang_goi, cg.trang_thai); // bên đến sau gộp vào và nghe luôn
            var tvs = await ThanhViensAsync(cg.Id);
            Assert.Equal(2, tvs.Count);
            Assert.All(tvs, tv => Assert.Equal(TrangThaiThanhVienCuocGoi.da_vao, tv.trang_thai));
            Assert.Contains(tvs, tv => tv.tai_khoan_id == a);
            Assert.Contains(tvs, tv => tv.tai_khoan_id == b);
            // Mỗi người được trả đúng cuộc đó, một dòng cuộc gọi duy nhất trong khung chat nếu có.
            var ids = await Task.WhenAll(ketQua.Select(async r => (await DocAsync(r)).GetProperty("id").GetGuid()));
            Assert.All(ids, id => Assert.Equal(cg.Id, id));
        }
    }

    [MySqlFact]
    public async Task Cung_ma_client_gui_song_song_chi_tao_mot_cuoc()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var (_, _, hoiThoai, ca, _) = await HaiBanAsync();
            var ma = Guid.NewGuid();

            var ketQua = await Task.WhenAll(GoiAsync(ca, hoiThoai, ma), GoiAsync(ca, hoiThoai, ma), GoiAsync(ca, hoiThoai, ma));

            Assert.All(ketQua, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
            var cg = Assert.Single(await CacCuocGoiAsync(hoiThoai));
            var ids = await Task.WhenAll(ketQua.Select(async r => (await DocAsync(r)).GetProperty("id").GetGuid()));
            Assert.All(ids, id => Assert.Equal(cg.Id, id));
        }
    }

    [MySqlFact]
    public async Task Hai_cuoc_goi_song_song_cua_cung_mot_nguoi_chi_mot_cuoc_thanh_cong_cuoc_kia_CALL_BUSY()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var a = await MySqlDuLieuMau.TaiKhoanAsync("A");
            var b = await MySqlDuLieuMau.TaiKhoanAsync("B");
            var c = await MySqlDuLieuMau.TaiKhoanAsync("C");
            await MySqlDuLieuMau.BanBeAsync(a, b);
            await MySqlDuLieuMau.BanBeAsync(a, c);
            var htB = await MySqlDuLieuMau.HoiThoaiTrucTiepAsync(a, b);
            var htC = await MySqlDuLieuMau.HoiThoaiTrucTiepAsync(a, c);
            var ca = await ClientAsync(a);
            var maySau = await ClientAsync(a);

            var ketQua = await Task.WhenAll(GoiAsync(ca, htB), GoiAsync(maySau, htC));

            Assert.Equal(1, ketQua.Count(r => r.StatusCode == HttpStatusCode.OK));
            var thua = Assert.Single(ketQua, r => r.StatusCode == HttpStatusCode.Conflict);
            Assert.Equal("CALL_BUSY", await MaLoiAsync(thua));
            var tongSo = (await CacCuocGoiAsync(htB)).Count + (await CacCuocGoiAsync(htC)).Count;
            Assert.Equal(1, tongSo); // giao dịch của bên thua đã rollback, không để lại cuộc gọi mồ côi
            await using var db = MySqlThat.TaoDb();
            Assert.Equal(1, await db.Set<cuoc_goi_thanh_vien>().CountAsync(tv => tv.tai_khoan_id == a));
        }
    }

    [MySqlFact]
    public async Task Nghe_khi_da_o_cuoc_goi_khac_rollback_ca_buoc_chuyen_sang_dang_goi()
    {
        var (a, b, hoiThoai, ca, cb) = await HaiBanAsync();
        var id = (await DocAsync(await GoiAsync(ca, hoiThoai))).GetProperty("id").GetGuid();

        // Máy khác của B đã vào một cuộc gọi khác sau khi cuộc này bắt đầu đổ chuông (dữ liệu dựng thẳng, đúng điều mà unique index chặn).
        var c = await MySqlDuLieuMau.TaiKhoanAsync("C");
        var htBc = await MySqlDuLieuMau.HoiThoaiTrucTiepAsync(b, c);
        var khac = new cuoc_goi
        {
            cuoc_tro_chuyen_id = htBc,
            nguoi_goi_id = c,
            ma_client = Guid.NewGuid(),
            loai = LoaiCuocGoi.thoai,
            trang_thai = TrangThaiCuocGoi.dang_goi,
            ngay_tao = DateTime.UtcNow,
            ngay_het_han = DateTime.UtcNow.AddSeconds(30),
        };
        await using (var db = MySqlThat.TaoDb())
        {
            db.Add(khac);
            db.Add(new cuoc_goi_thanh_vien { cuoc_goi_id = khac.Id, tai_khoan_id = c, trang_thai = TrangThaiThanhVienCuocGoi.da_vao });
            db.Add(new cuoc_goi_thanh_vien { cuoc_goi_id = khac.Id, tai_khoan_id = b, trang_thai = TrangThaiThanhVienCuocGoi.da_vao });
            await db.SaveChangesAsync();
        }

        var nghe = await cb.PostAsJsonAsync($"{CuocGoi}/{id}/nghe", new { thiet_bi_id = Guid.NewGuid() });

        Assert.Equal(HttpStatusCode.Conflict, nghe.StatusCode);
        Assert.Equal("CALL_BUSY", await MaLoiAsync(nghe));
        var cg = Assert.Single(await CacCuocGoiAsync(hoiThoai));
        Assert.Equal(TrangThaiCuocGoi.do_chuong, cg.trang_thai); // UPDATE sang dang_goi đã rollback
        Assert.Null(cg.ngay_bat_dau);
        Assert.Equal(TrangThaiThanhVienCuocGoi.dang_do_chuong, (await ThanhViensAsync(id)).Single(tv => tv.tai_khoan_id == b).trang_thai);
    }

    [MySqlFact]
    public async Task Goi_nhom_cung_luc_chi_mot_cuoc_mot_nhom_va_moi_nguoi_vao_cung_cuoc()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var pt = await MySqlDuLieuMau.TaiKhoanAsync("PT");
            var x = await MySqlDuLieuMau.TaiKhoanAsync("X");
            var y = await MySqlDuLieuMau.TaiKhoanAsync("Y");
            var nhom = await MySqlDuLieuMau.NhomChatAsync(pt, x, y);
            var clients = await Task.WhenAll(new[] { pt, x, y }.Select(ClientAsync));

            var ketQua = await Task.WhenAll(clients.Select(c => GoiAsync(c, nhom)));

            Assert.All(ketQua, r => Assert.True(r.StatusCode == HttpStatusCode.OK, r.StatusCode + " " + r.Content.ReadAsStringAsync().Result));
            var cg = Assert.Single(await CacCuocGoiAsync(nhom));
            Assert.Equal(TrangThaiCuocGoi.dang_goi, cg.trang_thai);
            var ids = await Task.WhenAll(ketQua.Select(async r => (await DocAsync(r)).GetProperty("id").GetGuid()));
            Assert.All(ids, id => Assert.Equal(cg.Id, id));
            var tvs = await ThanhViensAsync(cg.Id);
            Assert.Equal(3, tvs.Select(tv => tv.tai_khoan_id).Distinct().Count());
            Assert.All(tvs, tv => Assert.Equal(TrangThaiThanhVienCuocGoi.da_vao, tv.trang_thai));
        }
    }

    [MySqlFact]
    public async Task Goi_nhom_tham_gia_va_roi_cung_luc_khong_lam_hong_so_nguoi_trong_phong()
    {
        var pt = await MySqlDuLieuMau.TaiKhoanAsync("PT");
        var thanhViens = new List<Guid>();
        for (var i = 0; i < 6; i++)
        {
            thanhViens.Add(await MySqlDuLieuMau.TaiKhoanAsync("M" + i));
        }

        var nhom = await MySqlDuLieuMau.NhomChatAsync(pt, thanhViens.ToArray());
        var cPt = await ClientAsync(pt);
        var id = (await DocAsync(await GoiAsync(cPt, nhom))).GetProperty("id").GetGuid();
        var clients = await Task.WhenAll(thanhViens.Select(ClientAsync));

        // Tất cả bấm Tham gia (nghe) cùng lúc, rồi tất cả (kể cả PT) tắt cùng lúc.
        var nghe = await Task.WhenAll(clients.Select(c => c.PostAsJsonAsync($"{CuocGoi}/{id}/nghe", new { thiet_bi_id = Guid.NewGuid() })));
        Assert.All(nghe, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        Assert.Equal(7, (await ThanhViensAsync(id)).Count(tv => tv.trang_thai == TrangThaiThanhVienCuocGoi.da_vao));

        var tat = await Task.WhenAll(clients.Append(cPt).Select(c => c.PostAsync($"{CuocGoi}/{id}/ket-thuc", null)));
        Assert.All(tat, r => Assert.Equal(HttpStatusCode.OK, r.StatusCode));
        var cg = Assert.Single(await CacCuocGoiAsync(nhom));
        Assert.Equal(TrangThaiCuocGoi.ket_thuc, cg.trang_thai); // người cuối rời thì kết thúc, không treo
        Assert.DoesNotContain(await ThanhViensAsync(id), tv => tv.trang_thai == TrangThaiThanhVienCuocGoi.da_vao);

        // Đúng một dòng cuộc gọi trong khung chat nhóm.
        await using var db = MySqlThat.TaoDb();
        Assert.Equal(1, await db.Set<tin_nhan>().CountAsync(t => t.cuoc_goi_id == id));
    }
}
