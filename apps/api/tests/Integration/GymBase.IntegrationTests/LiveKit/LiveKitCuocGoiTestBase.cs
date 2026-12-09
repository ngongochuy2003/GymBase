using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using GymBase.BLBiz.BLCuocGoi;
using GymBase.Entities.Biz;
using GymBase.IntegrationTests.MySql;
using GymBase.ModuleContracts.CuocGoi;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Options;
using Xunit.Abstractions;

namespace GymBase.IntegrationTests.LiveKit;

/// <summary>Đồ dùng chung của các bài thử với LiveKit thật: dựng cuộc gọi qua HTTP, đọc DB, gọi thẳng Twirp, giải mã token.</summary>
public abstract class LiveKitCuocGoiTestBase(LiveKitFixture f, ITestOutputHelper output)
{
    protected const string CuocGoiUrl = "/api/v1/mob/cuoc-goi";

    protected LiveKitFixture F { get; } = f;

    protected ITestOutputHelper Output { get; } = output;

    internal static string Http => LiveKitThat.Url!.Replace("wss://", "https://").Replace("ws://", "http://").TrimEnd('/');

    protected static async Task<JsonElement> DocAsync(HttpResponseMessage res) => await res.Content.ReadFromJsonAsync<JsonElement>();

    protected async Task<(Guid A, Guid B, Guid HoiThoai, HttpClient CA, HttpClient CB)> HaiBanAsync()
    {
        var a = await MySqlDuLieuMau.TaiKhoanAsync("A");
        var b = await MySqlDuLieuMau.TaiKhoanAsync("B");
        await MySqlDuLieuMau.BanBeAsync(a, b);
        return (a, b, await MySqlDuLieuMau.HoiThoaiTrucTiepAsync(a, b), await F.ClientAsync(a), await F.ClientAsync(b));
    }

    /// <summary>Bắt đầu gọi; trả id cuộc gọi và thông tin phòng (url, token) của người gọi.</summary>
    protected static async Task<(Guid Id, string Url, string Token)> BatDauAsync(HttpClient client, Guid hoiThoai)
    {
        var res = await client.PostAsJsonAsync(CuocGoiUrl, new { cuoc_tro_chuyen_id = hoiThoai, ma_client = Guid.NewGuid(), loai = "thoai" });
        Assert.Equal(System.Net.HttpStatusCode.OK, res.StatusCode);
        return Phong(await DocAsync(res));
    }

    protected static async Task<(Guid Id, string Url, string Token)> NgheAsync(HttpClient client, Guid id)
    {
        var res = await client.PostAsJsonAsync($"{CuocGoiUrl}/{id}/nghe", new { thiet_bi_id = Guid.NewGuid() });
        Assert.Equal(System.Net.HttpStatusCode.OK, res.StatusCode);
        return Phong(await DocAsync(res));
    }

    private static (Guid, string, string) Phong(JsonElement cg)
    {
        var phong = cg.GetProperty("phong");
        return (cg.GetProperty("id").GetGuid(), phong.GetProperty("url").GetString()!, phong.GetProperty("token").GetString()!);
    }

    protected static async Task<cuoc_goi> CuocGoiAsync(Guid id)
    {
        await using var db = MySqlThat.TaoDb();
        return await db.Set<cuoc_goi>().AsNoTracking().SingleAsync(c => c.Id == id);
    }

    protected static async Task<cuoc_goi_thanh_vien> ThanhVienAsync(Guid cuocGoi, Guid taiKhoan)
    {
        await using var db = MySqlThat.TaoDb();
        return await db.Set<cuoc_goi_thanh_vien>().AsNoTracking().SingleAsync(t => t.cuoc_goi_id == cuocGoi && t.tai_khoan_id == taiKhoan);
    }

    /// <summary>Chạy một lượt xử lý mất kết nối như worker.</summary>
    protected async Task<int> XuLyMatKetNoiAsync()
    {
        using var scope = F.Scope();
        return await scope.ServiceProvider.GetRequiredService<CuocGoiDoiChieuService>().BLXuLyMatKetNoiAsync(default);
    }

    protected async Task<int> DoiChieuPhongAsync()
    {
        using var scope = F.Scope();
        return await scope.ServiceProvider.GetRequiredService<CuocGoiDoiChieuService>().BLDoiChieuPhongAsync(default);
    }

    /// <summary>Gọi một hàm Twirp thẳng tới LiveKit bằng token tùy ý.</summary>
    protected static async Task<HttpResponseMessage> TwirpAsync(string token, string ham, object noiDung)
    {
        using var http = new HttpClient();
        using var req = new HttpRequestMessage(HttpMethod.Post, $"{Http}/twirp/livekit.RoomService/{ham}") { Content = JsonContent.Create(noiDung) };
        req.Headers.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return await http.SendAsync(req);
    }

    protected static string TokenQuanTri() => LiveKitToken.TaoQuanTri(LiveKitThat.Key!, LiveKitThat.Secret!, DateTime.UtcNow);

    protected static JsonElement GiaiMaToken(string jwt)
    {
        var than = jwt.Split('.')[1].Replace('-', '+').Replace('_', '/');
        than = than.PadRight(than.Length + (4 - than.Length % 4) % 4, '=');
        return JsonDocument.Parse(Encoding.UTF8.GetString(Convert.FromBase64String(than))).RootElement;
    }

    /// <summary>Phòng gọi LiveKit thật nhưng với đồng hồ và khóa riêng của test.</summary>
    protected static LiveKitPhongGoi PhongGoiRieng(TimeProvider dongHo, string? secret = null) =>
        new(
            new HttpClient(),
            Options.Create(new LiveKitOptions { Url = LiveKitThat.Url!, ApiKey = LiveKitThat.Key!, ApiSecret = secret ?? LiveKitThat.Secret! }),
            dongHo);
}
