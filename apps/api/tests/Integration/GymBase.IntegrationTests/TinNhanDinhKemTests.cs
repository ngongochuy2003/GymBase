using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;
using Microsoft.AspNetCore.Builder;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.IntegrationTests;

/// <summary>Ảnh, video, ghi âm trong tin nhắn: tải lên, gửi, người kia xem qua <c>GET /files/{id}/url</c>.</summary>
public sealed class TinNhanDinhKemTests : IAsyncLifetime
{
    private const string Mob = "/api/v1/mob";
    private static readonly byte[] Jpeg = [0xFF, 0xD8, 0xFF, 0xE0, 0, 0x10, 0x4A, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1];

    private static readonly byte[] Mp4 = [0, 0, 0, 0x18, (byte)'f', (byte)'t', (byte)'y', (byte)'p', (byte)'m', (byte)'p', (byte)'4', (byte)'2', 0, 0, 0, 0];

    private readonly Guid _a = Guid.CreateVersion7();
    private readonly Guid _b = Guid.CreateVersion7();
    private readonly Guid _la = Guid.CreateVersion7();
    private WebApplication _app = null!;

    public async Task InitializeAsync()
    {
        _app = await TestApp.StartAsync();
        var hoSo = _app.Services.GetRequiredService<InMemoryHoSoNguoiDungStore>();
        hoSo.Set(new ho_so_nguoi_dung { tai_khoan_id = _a, ten_hien_thi = "A", loai_nguoi_dung = LoaiNguoiDung.hoc_vien });
        hoSo.Set(new ho_so_nguoi_dung { tai_khoan_id = _b, ten_hien_thi = "B", loai_nguoi_dung = LoaiNguoiDung.hoc_vien });
        _app.Services.GetRequiredService<InMemoryStore<ket_ban>>().TryAdd(
            new ket_ban { nguoi_gui_id = _a, nguoi_nhan_id = _b, trang_thai = TrangThaiKetBan.da_chap_nhan });
    }

    public async Task DisposeAsync() => await _app.DisposeAsync();

    private HttpClient Client(Guid id) => TestApp.ClientFor(_app, id, "User");

    private async Task<Guid> TaiLenAsync(Guid nguoi, string mucDich, string mime, byte[] noiDung)
    {
        var xin = await Client(nguoi).PostAsJsonAsync(
            $"{Mob}/files/upload-url",
            new { muc_dich = mucDich, loai_mime = mime, kich_thuoc_byte = noiDung.Length, ten_tep = "tep" });
        Assert.True(xin.StatusCode == HttpStatusCode.OK, await xin.Content.ReadAsStringAsync());
        var id = (await xin.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("file_id").GetGuid();
        _app.Services.GetRequiredService<FakeFileStorage>().Objects[$"tmp/{id}"] = (noiDung, mime);
        var xacNhan = await Client(nguoi).PostAsync($"{Mob}/files/{id}/confirm", null);
        Assert.True(xacNhan.StatusCode == HttpStatusCode.OK, await xacNhan.Content.ReadAsStringAsync());
        return id;
    }

    private async Task<JsonElement> GuiAsync(Guid nguoiGui, Guid nguoiNhan, Guid tepId)
    {
        var gui = await Client(nguoiGui).PostAsJsonAsync(
            $"{Mob}/tin-nhan/gui",
            new { nguoi_nhan_id = nguoiNhan, ma_tin_nhan_client = Guid.CreateVersion7(), tep_tin_id = tepId });
        Assert.True(gui.StatusCode == HttpStatusCode.OK, await gui.Content.ReadAsStringAsync());
        return await gui.Content.ReadFromJsonAsync<JsonElement>();
    }

    private async Task<HttpStatusCode> XemAsync(Guid nguoi, Guid tepId) =>
        (await Client(nguoi).GetAsync($"{Mob}/files/{tepId}/url")).StatusCode;

    [Fact]
    public async Task Gui_anh_thi_nguoi_nhan_thay_va_xem_duoc_nguoi_ngoai_thi_khong()
    {
        var anh = await TaiLenAsync(_a, "tin_nhan_anh", "image/jpeg", Jpeg);

        var tin = await GuiAsync(_a, _b, anh);

        var hoiThoai = tin.GetProperty("cuoc_tro_chuyen_id").GetGuid();
        var lichSu = await Client(_b).GetFromJsonAsync<JsonElement>($"{Mob}/tin-nhan/hoi-thoai/{hoiThoai}/tin-nhan");
        var nhan = Assert.Single(lichSu.EnumerateArray());
        Assert.Equal(anh, nhan.GetProperty("tep_tin_id").GetGuid());
        Assert.Equal("anh", nhan.GetProperty("loai_tep").GetString());
        Assert.Equal("tep_tin", nhan.GetProperty("loai_tin_nhan").GetString());
        Assert.Equal(HttpStatusCode.OK, await XemAsync(_b, anh));
        Assert.Equal(HttpStatusCode.NotFound, await XemAsync(_la, anh));
        var xemTruoc = await Client(_b).GetFromJsonAsync<JsonElement>($"{Mob}/tin-nhan/hoi-thoai/{hoiThoai}");
        Assert.Equal("Ảnh", xemTruoc.GetProperty("tin_nhan_cuoi").GetString());
    }

    [Fact]
    public async Task Gui_video_thi_nguoi_nhan_biet_la_video_va_xem_duoc()
    {
        var video = await TaiLenAsync(_a, "tin_nhan_video", "video/mp4", Mp4);

        var tin = await GuiAsync(_a, _b, video);

        Assert.Equal(video, tin.GetProperty("tep_tin_id").GetGuid());
        Assert.Equal("video", tin.GetProperty("loai_tep").GetString());
        Assert.Equal(HttpStatusCode.OK, await XemAsync(_b, video));
        var hoiThoai = tin.GetProperty("cuoc_tro_chuyen_id").GetGuid();
        var xemTruoc = await Client(_b).GetFromJsonAsync<JsonElement>($"{Mob}/tin-nhan/hoi-thoai/{hoiThoai}");
        Assert.Equal("Video", xemTruoc.GetProperty("tin_nhan_cuoi").GetString());
    }

    [Fact]
    public async Task Gui_ghi_am_thi_nguoi_nhan_nghe_duoc()
    {
        var ghiAm = await TaiLenAsync(_a, "tin_nhan_ghi_am", "audio/mp4", Mp4);

        var tin = await GuiAsync(_a, _b, ghiAm);

        Assert.Equal("ghi_am", tin.GetProperty("loai_tep").GetString());
        Assert.Equal(HttpStatusCode.OK, await XemAsync(_b, ghiAm));
        var hoiThoai = tin.GetProperty("cuoc_tro_chuyen_id").GetGuid();
        var xemTruoc = await Client(_b).GetFromJsonAsync<JsonElement>($"{Mob}/tin-nhan/hoi-thoai/{hoiThoai}");
        Assert.Equal("Tin nhắn thoại", xemTruoc.GetProperty("tin_nhan_cuoi").GetString());
    }

    [Fact]
    public async Task Thu_hoi_thi_nguoi_nhan_khong_con_xem_duoc_anh()
    {
        var anh = await TaiLenAsync(_a, "tin_nhan_anh", "image/jpeg", Jpeg);
        var tin = await GuiAsync(_a, _b, anh);

        var thuHoi = await Client(_a).PostAsync($"{Mob}/tin-nhan/{tin.GetProperty("id").GetGuid()}/thu-hoi", null);
        Assert.True(thuHoi.StatusCode == HttpStatusCode.OK, await thuHoi.Content.ReadAsStringAsync());
        var sauThuHoi = await thuHoi.Content.ReadFromJsonAsync<JsonElement>();

        Assert.Equal(JsonValueKind.Null, sauThuHoi.GetProperty("tep_tin_id").ValueKind);
        Assert.Equal(HttpStatusCode.NotFound, await XemAsync(_b, anh));
    }

    [Fact]
    public async Task Lay_tep_tin_chi_tra_anh_video_chua_thu_hoi_moi_nhat_truoc_va_phan_trang()
    {
        var anh1 = await TaiLenAsync(_a, "tin_nhan_anh", "image/jpeg", Jpeg);
        var ghiAm = await TaiLenAsync(_a, "tin_nhan_ghi_am", "audio/mp4", Mp4);
        var video = await TaiLenAsync(_a, "tin_nhan_video", "video/mp4", Mp4);
        var anhThuHoi = await TaiLenAsync(_a, "tin_nhan_anh", "image/jpeg", Jpeg);
        var anh2 = await TaiLenAsync(_a, "tin_nhan_anh", "image/jpeg", Jpeg);
        await GuiAsync(_a, _b, anh1);
        await GuiAsync(_a, _b, ghiAm);
        await GuiAsync(_a, _b, video);
        var tinThuHoi = await GuiAsync(_a, _b, anhThuHoi);
        var cuoi = await GuiAsync(_a, _b, anh2);
        await Client(_a).PostAsync($"{Mob}/tin-nhan/{tinThuHoi.GetProperty("id").GetGuid()}/thu-hoi", null);
        var hoiThoai = cuoi.GetProperty("cuoc_tro_chuyen_id").GetGuid();

        var tatCa = await Client(_b).GetFromJsonAsync<JsonElement>($"{Mob}/tin-nhan/hoi-thoai/{hoiThoai}/tep-tin");
        Assert.Equal(
            [anh2, video, anh1],
            tatCa.EnumerateArray().Select(t => t.GetProperty("tep_tin_id").GetGuid()).ToArray());

        var trang1 = await Client(_b).GetFromJsonAsync<JsonElement>($"{Mob}/tin-nhan/hoi-thoai/{hoiThoai}/tep-tin?limit=1");
        var dau = Assert.Single(trang1.EnumerateArray());
        Assert.Equal(anh2, dau.GetProperty("tep_tin_id").GetGuid());
        var trang2 = await Client(_b).GetFromJsonAsync<JsonElement>(
            $"{Mob}/tin-nhan/hoi-thoai/{hoiThoai}/tep-tin?limit=5&truoc_thu_tu={dau.GetProperty("thu_tu").GetInt64()}");
        Assert.Equal(
            [video, anh1],
            trang2.EnumerateArray().Select(t => t.GetProperty("tep_tin_id").GetGuid()).ToArray());
    }

    [Fact]
    public async Task Lay_tep_tin_cua_nguoi_ngoai_cuoc_tro_chuyen_bi_cam()
    {
        var anh = await TaiLenAsync(_a, "tin_nhan_anh", "image/jpeg", Jpeg);
        var tin = await GuiAsync(_a, _b, anh);
        var hoiThoai = tin.GetProperty("cuoc_tro_chuyen_id").GetGuid();

        var res = await Client(_la).GetAsync($"{Mob}/tin-nhan/hoi-thoai/{hoiThoai}/tep-tin");

        Assert.Equal(HttpStatusCode.Forbidden, res.StatusCode);
    }
}
