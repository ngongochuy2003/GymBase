using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Base.Auth;
using GymBase.Entities.Biz;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.IntegrationTests.MySql;

/// <summary>Tình huống đua của chat trên MySQL 8.4 thật: tạo hội thoại đôi, cấp số thứ tự, gửi trùng mã. Cần <c>GYMBASE_TEST_MYSQL</c>.</summary>
[Trait("Category", "MySql")]
public sealed class MySqlNhanTinDuaTests : IAsyncLifetime
{
    private const string Gui = "/api/v1/mob/tin-nhan/gui";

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

    private static Task<HttpResponseMessage> GuiAsync(HttpClient client, Guid nguoiNhan, string noiDung, Guid? ma = null) =>
        client.PostAsJsonAsync(Gui, new { nguoi_nhan_id = nguoiNhan, ma_tin_nhan_client = ma ?? Guid.NewGuid(), noi_dung = noiDung });

    [MySqlFact]
    public async Task Hai_nguoi_nhan_dau_tien_cung_luc_chi_tao_mot_hoi_thoai_va_so_thu_tu_khong_trung()
    {
        for (var vong = 0; vong < 8; vong++)
        {
            var a = await MySqlDuLieuMau.TaiKhoanAsync("A");
            var b = await MySqlDuLieuMau.TaiKhoanAsync("B");
            await MySqlDuLieuMau.BanBeAsync(a, b);
            var ca = await ClientAsync(a);
            var cb = await ClientAsync(b);

            var ketQua = await Task.WhenAll(GuiAsync(ca, b, "từ A 1"), GuiAsync(cb, a, "từ B 1"), GuiAsync(ca, b, "từ A 2"), GuiAsync(cb, a, "từ B 2"));

            Assert.All(ketQua, r => Assert.True(r.StatusCode == HttpStatusCode.OK, r.StatusCode + " " + r.Content.ReadAsStringAsync().Result));
            var hoiThoaiIds = await Task.WhenAll(ketQua.Select(async r => (await r.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("cuoc_tro_chuyen_id").GetGuid()));
            Assert.Single(hoiThoaiIds.Distinct());

            await using var db = MySqlThat.TaoDb();
            var tins = await db.Set<tin_nhan>().Where(t => t.cuoc_tro_chuyen_id == hoiThoaiIds[0]).OrderBy(t => t.thu_tu).ToListAsync();
            Assert.Equal(new long[] { 1, 2, 3, 4 }, tins.Select(t => t.thu_tu).ToArray());
            Assert.Equal(4, (await db.Set<cuoc_tro_chuyen>().SingleAsync(c => c.Id == hoiThoaiIds[0])).thu_tu_cuoi);
            Assert.Equal(2, await db.Set<thanh_vien_cuoc_tro_chuyen>().CountAsync(tv => tv.cuoc_tro_chuyen_id == hoiThoaiIds[0]));
        }
    }

    [MySqlFact]
    public async Task Gui_trung_ma_tin_nhan_client_song_song_chi_luu_mot_tin()
    {
        var a = await MySqlDuLieuMau.TaiKhoanAsync("A");
        var b = await MySqlDuLieuMau.TaiKhoanAsync("B");
        await MySqlDuLieuMau.BanBeAsync(a, b);
        var ca = await ClientAsync(a);
        var ma = Guid.NewGuid();

        var ketQua = await Task.WhenAll(Enumerable.Range(0, 4).Select(_ => GuiAsync(ca, b, "một tin", ma)));

        Assert.All(ketQua, r => Assert.True(r.StatusCode == HttpStatusCode.OK, r.StatusCode + " " + r.Content.ReadAsStringAsync().Result));
        await using var db = MySqlThat.TaoDb();
        Assert.Equal(1, await db.Set<tin_nhan>().CountAsync(t => t.ma_tin_nhan_client == ma));
    }
}
