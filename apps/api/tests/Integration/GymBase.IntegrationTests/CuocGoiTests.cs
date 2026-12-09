using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.IntegrationTests;

/// <summary>Cuộc gọi 1-1 qua HTTP: <c>/api/v1/mob/cuoc-goi</c>.</summary>
public sealed class CuocGoiTests : IAsyncLifetime
{
    private const string CuocGoi = "/api/v1/mob/cuoc-goi";

    private readonly Guid _a = Guid.CreateVersion7();
    private readonly Guid _b = Guid.CreateVersion7();
    private WebApplication _app = null!;

    public async Task InitializeAsync() => _app = await TestApp.StartAsync();

    public async Task DisposeAsync() => await _app.DisposeAsync();

    private HttpClient Client(Guid id) => TestApp.ClientFor(_app, id, "User");

    /// <summary>Hai bạn bè và chat giữa họ (A nhắn trước nên có hội thoại).</summary>
    private async Task<Guid> DungChatAsync()
    {
        var hoSo = _app.Services.GetRequiredService<InMemoryHoSoNguoiDungStore>();
        hoSo.Set(new ho_so_nguoi_dung { tai_khoan_id = _a, ten_hien_thi = "A", loai_nguoi_dung = LoaiNguoiDung.hoc_vien });
        hoSo.Set(new ho_so_nguoi_dung { tai_khoan_id = _b, ten_hien_thi = "B", loai_nguoi_dung = LoaiNguoiDung.hoc_vien });
        _app.Services.GetRequiredService<InMemoryStore<ket_ban>>().TryAdd(
            new ket_ban { nguoi_gui_id = _a, nguoi_nhan_id = _b, trang_thai = TrangThaiKetBan.da_chap_nhan });
        var gui = await Client(_a).PostAsJsonAsync(
            "/api/v1/mob/tin-nhan/gui",
            new { nguoi_nhan_id = _b, ma_tin_nhan_client = Guid.CreateVersion7(), noi_dung = "Chào" });
        Assert.Equal(HttpStatusCode.OK, gui.StatusCode);
        return (await gui.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("cuoc_tro_chuyen_id").GetGuid();
    }

    [Fact]
    public async Task Goi_nghe_ket_thuc_de_lai_mot_dong_trong_khung_chat()
    {
        var hoiThoai = await DungChatAsync();

        var batDau = await Client(_a).PostAsJsonAsync(
            CuocGoi, new { cuoc_tro_chuyen_id = hoiThoai, ma_client = Guid.CreateVersion7(), loai = "video" });
        Assert.True(batDau.StatusCode == HttpStatusCode.OK, await batDau.Content.ReadAsStringAsync());
        var goi = await batDau.Content.ReadFromJsonAsync<JsonElement>();
        var id = goi.GetProperty("id").GetGuid();
        Assert.Equal("do_chuong", goi.GetProperty("trang_thai").GetString());
        Assert.False(string.IsNullOrEmpty(goi.GetProperty("phong").GetProperty("token").GetString()));

        var nghe = await Client(_b).PostAsJsonAsync($"{CuocGoi}/{id}/nghe", new { });
        Assert.Equal(HttpStatusCode.OK, nghe.StatusCode);
        Assert.Equal("dang_goi", (await nghe.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("trang_thai").GetString());

        // Máy thứ hai của người nhận bấm nghe muộn: 409 với mã riêng.
        var thua = await Client(_b).PostAsJsonAsync($"{CuocGoi}/{id}/nghe", new { });
        Assert.Equal(HttpStatusCode.Conflict, thua.StatusCode);
        Assert.Equal("CALL_STATE_CONFLICT", (await thua.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("code").GetString());

        var ketThuc = await Client(_a).PostAsync($"{CuocGoi}/{id}/ket-thuc", null);
        Assert.Equal(HttpStatusCode.OK, ketThuc.StatusCode);
        Assert.Equal("hoan_thanh", (await ketThuc.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("ket_qua").GetString());

        var lichSu = await Client(_b).GetFromJsonAsync<JsonElement>($"/api/v1/mob/tin-nhan/hoi-thoai/{hoiThoai}/tin-nhan");
        var dong = lichSu.EnumerateArray().Last();
        Assert.Equal(id, dong.GetProperty("cuoc_goi_id").GetGuid());
        Assert.StartsWith("Cuộc gọi video", dong.GetProperty("noi_dung").GetString());
    }

    [Fact]
    public async Task Nguoi_ngoai_khong_xem_duoc_cuoc_goi_va_chua_dang_nhap_bi_chan()
    {
        var hoiThoai = await DungChatAsync();
        var goi = await (await Client(_a).PostAsJsonAsync(
                CuocGoi, new { cuoc_tro_chuyen_id = hoiThoai, ma_client = Guid.CreateVersion7(), loai = "thoai" }))
            .Content.ReadFromJsonAsync<JsonElement>();
        var id = goi.GetProperty("id").GetGuid();

        Assert.Equal(HttpStatusCode.Forbidden, (await Client(Guid.CreateVersion7()).GetAsync($"{CuocGoi}/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.Unauthorized, (await _app.GetTestClient().GetAsync($"{CuocGoi}/{id}")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await Client(_b).GetAsync($"{CuocGoi}/{id}")).StatusCode);
    }
}
