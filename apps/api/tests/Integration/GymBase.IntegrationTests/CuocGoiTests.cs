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

    /// <summary>App so các trường này với chữ (để bật nút gọi, nhận ra dòng cuộc gọi), trả số thì nút gọi bị mờ.</summary>
    [Fact]
    public async Task Hoi_thoai_va_tin_nhan_tra_ten_enum_dang_chuoi()
    {
        var id = await DungChatAsync();

        var hoiThoai = await Client(_a).GetFromJsonAsync<JsonElement>($"/api/v1/mob/tin-nhan/hoi-thoai/{id}");
        Assert.Equal("da_chap_nhan", hoiThoai.GetProperty("trang_thai_hoi_thoai").GetString());
        Assert.Equal("hoc_vien", hoiThoai.GetProperty("doi_phuong_vai_tro").GetString());

        var lichSu = await Client(_a).GetFromJsonAsync<JsonElement>($"/api/v1/mob/tin-nhan/hoi-thoai/{id}/tin-nhan");
        Assert.Equal("van_ban", Assert.Single(lichSu.EnumerateArray()).GetProperty("loai_tin_nhan").GetString());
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
        var chuong = _app.Services.GetRequiredService<FakeChuongGoi>();
        var doChuong = Assert.Single(chuong.DaDoChuong);
        Assert.Equal((_b, id, _a, "A", "video"), (doChuong.NguoiNhanId, doChuong.CuocGoiId, doChuong.NguoiGoiId, doChuong.TenNguoiGoi, doChuong.Loai));

        var nghe = await Client(_b).PostAsJsonAsync($"{CuocGoi}/{id}/nghe", new { });
        Assert.Equal(HttpStatusCode.OK, nghe.StatusCode);
        Assert.Equal("dang_goi", (await nghe.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("trang_thai").GetString());
        Assert.Equal(new TatChuongDaGui(_b, id, "dang_goi", null), Assert.Single(chuong.DaTatChuong));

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

    private static string B64(byte[] d) => Convert.ToBase64String(d).TrimEnd('=').Replace('+', '-').Replace('/', '_');

    /// <summary>Request webhook như LiveKit gửi: thân JSON, header Authorization là JWT HS256 mang băm sha256 của thân.</summary>
    private static HttpRequestMessage Webhook(string loai, Guid phong, Guid? tk = null, string bimat = TestApp.WebhookApiSecret)
    {
        var nguoi = tk is null ? string.Empty : $$""","participant":{"identity":"{{tk}}"}""";
        var than = System.Text.Encoding.UTF8.GetBytes($$"""{"event":"{{loai}}","room":{"name":"{{phong}}"}{{nguoi}}}""");
        var giay = DateTimeOffset.UtcNow.ToUnixTimeSeconds();
        var dau = B64(System.Text.Encoding.UTF8.GetBytes("""{"alg":"HS256","typ":"JWT"}"""));
        var payload = B64(System.Text.Encoding.UTF8.GetBytes(
            $$"""{"iss":"{{TestApp.WebhookApiKey}}","nbf":{{giay - 5}},"exp":{{giay + 300}},"sha256":"{{Convert.ToBase64String(System.Security.Cryptography.SHA256.HashData(than))}}"}"""));
        var ky = System.Security.Cryptography.HMACSHA256.HashData(
            System.Text.Encoding.UTF8.GetBytes(bimat), System.Text.Encoding.ASCII.GetBytes($"{dau}.{payload}"));
        var request = new HttpRequestMessage(HttpMethod.Post, "/webhooks/livekit") { Content = new ByteArrayContent(than) };
        request.Headers.TryAddWithoutValidation("Authorization", $"{dau}.{payload}.{B64(ky)}");
        return request;
    }

    [Fact]
    public async Task Webhook_ChuKySaiBi401VaRoomFinishedKetThucCuocGoi()
    {
        var hoiThoai = await DungChatAsync();
        var batDau = await (await Client(_a).PostAsJsonAsync(
                CuocGoi, new { cuoc_tro_chuyen_id = hoiThoai, ma_client = Guid.CreateVersion7(), loai = "thoai" }))
            .Content.ReadFromJsonAsync<JsonElement>();
        var id = batDau.GetProperty("id").GetGuid();
        await Client(_b).PostAsJsonAsync($"{CuocGoi}/{id}/nghe", new { });
        var khach = _app.GetTestClient();

        Assert.Equal(HttpStatusCode.Unauthorized, (await khach.PostAsync("/webhooks/livekit", new StringContent("{}"))).StatusCode);
        Assert.Equal(
            HttpStatusCode.Unauthorized,
            (await khach.SendAsync(Webhook("room_finished", id, bimat: "bi-mat-khac-bi-mat-khac-bi-mat-ba"))).StatusCode);
        Assert.Equal("dang_goi", (await Client(_a).GetFromJsonAsync<JsonElement>($"{CuocGoi}/{id}")).GetProperty("trang_thai").GetString());

        Assert.Equal(HttpStatusCode.OK, (await khach.SendAsync(Webhook("room_finished", id))).StatusCode);
        // Gửi trùng vẫn 200 và không đổi gì.
        Assert.Equal(HttpStatusCode.OK, (await khach.SendAsync(Webhook("room_finished", id))).StatusCode);
        var xong = await Client(_a).GetFromJsonAsync<JsonElement>($"{CuocGoi}/{id}");
        Assert.Equal("ket_thuc", xong.GetProperty("trang_thai").GetString());
        Assert.Equal("hoan_thanh", xong.GetProperty("ket_qua").GetString());
    }

    [Fact]
    public async Task Chan_TrongLucDangGoiThiCuocGoiKetThucVaNguoiBiChanBiDuoi()
    {
        var hoiThoai = await DungChatAsync();
        var batDau = await (await Client(_a).PostAsJsonAsync(
                CuocGoi, new { cuoc_tro_chuyen_id = hoiThoai, ma_client = Guid.CreateVersion7(), loai = "video" }))
            .Content.ReadFromJsonAsync<JsonElement>();
        var id = batDau.GetProperty("id").GetGuid();
        await Client(_b).PostAsJsonAsync($"{CuocGoi}/{id}/nghe", new { });

        var chan = await Client(_a).PostAsync($"/api/v1/mob/ket-noi/chan/{_b}", null);
        Assert.True(chan.IsSuccessStatusCode, await chan.Content.ReadAsStringAsync());

        var xong = await Client(_b).GetFromJsonAsync<JsonElement>($"{CuocGoi}/{id}");
        Assert.Equal("ket_thuc", xong.GetProperty("trang_thai").GetString());
        Assert.Contains((id, _b), _app.Services.GetRequiredService<FakePhongGoi>().DaDuoi);
    }

    [Fact]
    public async Task GoiNhom_MotCuocMotNhom_NguoiVaoSauThamGiaDuoc_NguoiNgoaiBiChan_RoiHetThiKetThuc()
    {
        var c = Guid.CreateVersion7();
        var loTrinh = new lo_trinh
        {
            Id = Guid.CreateVersion7(), pt_id = _a, nguoi_tao_id = _a, loai_lo_trinh = LoaiLoTrinh.nhom,
            ten_lo_trinh = "Nhóm A", trang_thai = TrangThaiLoTrinh.dang_hoat_dong,
        };
        _app.Services.GetRequiredService<InMemoryStore<lo_trinh>>().TryAdd(loTrinh);
        var nhom = new cuoc_tro_chuyen
        {
            Id = Guid.CreateVersion7(), loai_cuoc_tro_chuyen = LoaiCuocTroChuyen.nhom, ten_nhom = "Nhóm A",
            lo_trinh_id = loTrinh.Id, trang_thai_hoi_thoai = TrangThaiHoiThoai.da_chap_nhan,
        };
        _app.Services.GetRequiredService<InMemoryStore<cuoc_tro_chuyen>>().TryAdd(nhom);
        var thanhVien = _app.Services.GetRequiredService<InMemoryThanhVienHoiThoaiStore>();
        foreach (var id in new[] { _a, _b, c })
        {
            thanhVien.Add(new thanh_vien_cuoc_tro_chuyen { cuoc_tro_chuyen_id = nhom.Id, tai_khoan_id = id });
        }

        var batDau = await Client(_a).PostAsJsonAsync(
            CuocGoi, new { cuoc_tro_chuyen_id = nhom.Id, ma_client = Guid.CreateVersion7(), loai = "video" });
        Assert.True(batDau.IsSuccessStatusCode, await batDau.Content.ReadAsStringAsync());
        var goi = await batDau.Content.ReadFromJsonAsync<JsonElement>();
        var id1 = goi.GetProperty("id").GetGuid();
        Assert.Equal(2, _app.Services.GetRequiredService<FakeChuongGoi>().DaDoChuong.Count);

        // Người bấm gọi sau vào luôn cuộc đang diễn ra.
        var sau = await Client(_b).PostAsJsonAsync(
            CuocGoi, new { cuoc_tro_chuyen_id = nhom.Id, ma_client = Guid.CreateVersion7(), loai = "video" });
        var sauJson = await sau.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(id1, sauJson.GetProperty("id").GetGuid());
        Assert.Equal("dang_goi", sauJson.GetProperty("trang_thai").GetString());

        // C lỡ chuông nhưng thấy cuộc gọi đang diễn ra và Tham gia được; người ngoài nhóm thì không.
        var dangDienRa = await Client(c).GetFromJsonAsync<JsonElement>($"{CuocGoi}/dang-dien-ra?cuoc_tro_chuyen_id={nhom.Id}");
        Assert.Equal(id1, dangDienRa.GetProperty("id").GetGuid());
        Assert.Equal(
            HttpStatusCode.Forbidden,
            (await Client(Guid.CreateVersion7()).GetAsync($"{CuocGoi}/dang-dien-ra?cuoc_tro_chuyen_id={nhom.Id}")).StatusCode);
        var thamGia = await Client(c).PostAsJsonAsync($"{CuocGoi}/{id1}/nghe", new { });
        Assert.Equal(HttpStatusCode.OK, thamGia.StatusCode);

        foreach (var nguoi in new[] { _a, _b, c })
        {
            Assert.Equal(HttpStatusCode.OK, (await Client(nguoi).PostAsync($"{CuocGoi}/{id1}/ket-thuc", null)).StatusCode);
        }

        var xong = await Client(_a).GetFromJsonAsync<JsonElement>($"{CuocGoi}/{id1}");
        Assert.Equal(("ket_thuc", "hoan_thanh"), (xong.GetProperty("trang_thai").GetString(), xong.GetProperty("ket_qua").GetString()));
        Assert.Equal(
            HttpStatusCode.NoContent,
            (await Client(c).GetAsync($"{CuocGoi}/dang-dien-ra?cuoc_tro_chuyen_id={nhom.Id}")).StatusCode);
    }
}
