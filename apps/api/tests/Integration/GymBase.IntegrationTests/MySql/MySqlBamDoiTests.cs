using System.Net;
using System.Net.Http.Headers;
using GymBase.Base.Auth;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.IntegrationTests.MySql;

/// <summary>
/// Bấm một nút nhiều lần, hoặc hai người bấm cùng lúc, trên MySQL 8.4 thật: dữ liệu chỉ ghi một lần và không request nào 500.
/// Cần <c>GYMBASE_TEST_MYSQL</c>.
/// </summary>
[Trait("Category", "MySql")]
public sealed partial class MySqlBamDoiTests : IAsyncLifetime
{
    private const string Goc = "/api/v1/mob";

    // Mỗi tình huống đua lặp vài vòng với dữ liệu mới, vì một vòng có thể may mắn chạy tuần tự.
    private const int SoVong = 5;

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

    private static Task<HttpResponseMessage[]> CungLucAsync(int soLan, Func<Task<HttpResponseMessage>> gui) =>
        Task.WhenAll(Enumerable.Range(0, soLan).Select(_ => gui()));

    /// <summary>Mã trạng thái theo thứ tự tăng dần, để so mà không phụ thuộc request nào tới trước.</summary>
    private static int[] MaTrangThai(IEnumerable<HttpResponseMessage> ketQua) =>
        ketQua.Select(r => (int)r.StatusCode).Order().ToArray();

    private static async Task TatCaThanhCongAsync(IEnumerable<HttpResponseMessage> ketQua)
    {
        foreach (var r in ketQua)
        {
            Assert.True(r.IsSuccessStatusCode, $"{(int)r.StatusCode} {await r.Content.ReadAsStringAsync()}");
        }
    }

    private static async Task ChuaMaLoiAsync(IEnumerable<HttpResponseMessage> ketQua, HttpStatusCode trangThai, string ma)
    {
        foreach (var r in ketQua.Where(r => !r.IsSuccessStatusCode))
        {
            var noiDung = await r.Content.ReadAsStringAsync();
            Assert.True(r.StatusCode == trangThai && noiDung.Contains(ma), $"{(int)r.StatusCode} {noiDung}");
        }
    }
}
