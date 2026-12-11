using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.Realtime;
using GymBase.TestDoubles;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.IntegrationTests;

/// <summary>Thả cảm xúc vào tin nhắn qua <c>POST /tin-nhan/{id}/cam-xuc</c>.</summary>
public sealed class TinNhanCamXucTests : IAsyncLifetime
{
    private const string Mob = "/api/v1/mob";

    private readonly Guid _a = Guid.CreateVersion7();
    private readonly Guid _b = Guid.CreateVersion7();
    private readonly Guid _la = Guid.CreateVersion7();
    private readonly FakeRealtimePublisher _suKien = new();
    private WebApplication _app = null!;

    public async Task InitializeAsync()
    {
        _app = await TestApp.StartAsync(cauHinhThem: s => s.AddSingleton<IRealtimePublisher>(_suKien));
        var hoSo = _app.Services.GetRequiredService<InMemoryHoSoNguoiDungStore>();
        hoSo.Set(new ho_so_nguoi_dung { tai_khoan_id = _a, ten_hien_thi = "A", loai_nguoi_dung = LoaiNguoiDung.hoc_vien });
        hoSo.Set(new ho_so_nguoi_dung { tai_khoan_id = _b, ten_hien_thi = "B", loai_nguoi_dung = LoaiNguoiDung.hoc_vien });
        _app.Services.GetRequiredService<InMemoryStore<ket_ban>>().TryAdd(
            new ket_ban { nguoi_gui_id = _a, nguoi_nhan_id = _b, trang_thai = TrangThaiKetBan.da_chap_nhan });
    }

    public async Task DisposeAsync() => await _app.DisposeAsync();

    private HttpClient Client(Guid id) => TestApp.ClientFor(_app, id, "User");

    private async Task<JsonElement> GuiAsync()
    {
        var gui = await Client(_a).PostAsJsonAsync(
            $"{Mob}/tin-nhan/gui",
            new { nguoi_nhan_id = _b, ma_tin_nhan_client = Guid.CreateVersion7(), noi_dung = "Chào" });
        Assert.True(gui.StatusCode == HttpStatusCode.OK, await gui.Content.ReadAsStringAsync());
        return await gui.Content.ReadFromJsonAsync<JsonElement>();
    }

    private Task<HttpResponseMessage> ThaAsync(Guid nguoi, JsonElement tin, string? camXuc) =>
        Client(nguoi).PostAsJsonAsync($"{Mob}/tin-nhan/{tin.GetProperty("id").GetGuid()}/cam-xuc", new { cam_xuc = camXuc });

    private async Task<string> CamXucThayAsync(Guid nguoi, JsonElement tin)
    {
        var lichSu = await Client(nguoi).GetFromJsonAsync<JsonElement>(
            $"{Mob}/tin-nhan/hoi-thoai/{tin.GetProperty("cuoc_tro_chuyen_id").GetGuid()}/tin-nhan");
        return string.Join(' ', Assert.Single(lichSu.EnumerateArray()).GetProperty("cam_xuc").EnumerateArray().Select(c =>
            $"{c.GetProperty("cam_xuc").GetString()}{c.GetProperty("so_luong").GetInt32()}{(c.GetProperty("cua_toi").GetBoolean() ? "*" : "")}"));
    }

    [Fact]
    public async Task Moi_nguoi_mot_cam_xuc_moi_tin_doi_va_bo_duoc()
    {
        var tin = await GuiAsync();

        Assert.Equal(HttpStatusCode.OK, (await ThaAsync(_b, tin, "❤️")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await ThaAsync(_a, tin, "❤️")).StatusCode);
        Assert.Equal("❤️2*", await CamXucThayAsync(_a, tin));

        await ThaAsync(_b, tin, "👍");
        Assert.Equal("❤️1 👍1*", await CamXucThayAsync(_b, tin));

        await ThaAsync(_b, tin, null);
        Assert.Equal("❤️1", await CamXucThayAsync(_b, tin));
    }

    [Fact]
    public async Task Tha_lai_dung_cam_xuc_dang_co_thi_khong_tang_so_thu_tu()
    {
        var tin = await GuiAsync();
        var url = $"{Mob}/tin-nhan/hoi-thoai/{tin.GetProperty("cuoc_tro_chuyen_id").GetGuid()}";
        await ThaAsync(_b, tin, "❤️");
        var truoc = (await Client(_a).GetFromJsonAsync<JsonElement>(url)).GetProperty("thu_tu_cuoi").GetInt64();

        Assert.Equal(HttpStatusCode.OK, (await ThaAsync(_b, tin, "❤️")).StatusCode);

        Assert.Equal(truoc, (await Client(_a).GetFromJsonAsync<JsonElement>(url)).GetProperty("thu_tu_cuoi").GetInt64());
    }

    [Fact]
    public async Task Nguoi_kia_nhan_su_kien_va_thay_khi_tai_bu()
    {
        var tin = await GuiAsync();

        await ThaAsync(_b, tin, "😆");

        var suKien = Assert.Single(
            _suKien.DaPhat,
            s => s.TaiKhoanId == _a && s.SuKien == "CamXucThayDoi");
        var duLieu = JsonSerializer.SerializeToElement(suKien.DuLieu);
        Assert.True(duLieu.GetProperty("thu_tu_thay_doi").GetInt64() > tin.GetProperty("thu_tu_thay_doi").GetInt64());
        var taiBu = await Client(_a).GetFromJsonAsync<JsonElement>(
            $"{Mob}/tin-nhan/hoi-thoai/{tin.GetProperty("cuoc_tro_chuyen_id").GetGuid()}/thay-doi?sau={tin.GetProperty("thu_tu_thay_doi").GetInt64()}");
        var doi = Assert.Single(taiBu.GetProperty("tin_nhan").EnumerateArray());
        Assert.Equal("😆", Assert.Single(doi.GetProperty("cam_xuc").EnumerateArray()).GetProperty("cam_xuc").GetString());
    }

    [Fact]
    public async Task Khong_tha_duoc_khi_ngoai_cuoc_tro_chuyen_ngoai_bo_hoac_tin_da_thu_hoi()
    {
        var tin = await GuiAsync();

        Assert.Equal(HttpStatusCode.Forbidden, (await ThaAsync(_la, tin, "❤️")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await ThaAsync(_b, tin, "🔥")).StatusCode);
        await Client(_a).PostAsync($"{Mob}/tin-nhan/{tin.GetProperty("id").GetGuid()}/thu-hoi", null);
        Assert.Equal(HttpStatusCode.UnprocessableEntity, (await ThaAsync(_b, tin, "❤️")).StatusCode);
    }
}
