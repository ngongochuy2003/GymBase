using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.IntegrationTests;

/// <summary>
/// Danh sách bạn của người gọi: <c>GET /api/v1/mob/ban-be</c>, dùng để chọn học viên khi tạo lộ trình. Chỉ gồm quan hệ đã
/// chấp nhận, phân trang, tìm theo tên hiển thị.
/// </summary>
public sealed class BanBeTests : IAsyncLifetime
{
    private const string BanBe = "/api/v1/mob/ban-be";

    private static readonly Guid Toi = Guid.Parse("0193f0a0-0000-7000-8000-00000000b001");

    private WebApplication _app = null!;

    public async Task InitializeAsync() => _app = await TestApp.StartAsync();

    public async Task DisposeAsync() => await _app.DisposeAsync();

    private Guid TaoNguoi(string hoTen, string tenHienThi, string? tenNguoiDung = null)
    {
        var id = Guid.CreateVersion7();
        _app.Services.GetRequiredService<InMemoryStore<tai_khoan>>()
            .TryAdd(new tai_khoan { Id = id, ho_ten = hoTen, vai_tro = "User" });
        _app.Services.GetRequiredService<InMemoryHoSoNguoiDungStore>().Set(new ho_so_nguoi_dung
        {
            tai_khoan_id = id,
            ten_hien_thi = tenHienThi,
            ten_nguoi_dung = tenNguoiDung,
        });

        return id;
    }

    private void KetBan(Guid nguoiGui, Guid nguoiNhan, TrangThaiKetBan trangThai = TrangThaiKetBan.da_chap_nhan) =>
        _app.Services.GetRequiredService<InMemoryStore<ket_ban>>().TryAdd(
            new ket_ban { nguoi_gui_id = nguoiGui, nguoi_nhan_id = nguoiNhan, trang_thai = trangThai });

    private async Task<JsonElement> Lay(string query = "") =>
        await TestApp.ClientFor(_app, Toi, "User").GetFromJsonAsync<JsonElement>(BanBe + query);

    private static string[] CacTen(JsonElement trang) =>
        trang.GetProperty("data").EnumerateArray().Select(b => b.GetProperty("ten_hien_thi").GetString()!).ToArray();

    [Fact]
    public async Task Tra_ban_ca_hai_chieu_loi_moi_kem_ten_va_ten_nguoi_dung()
    {
        var minhQuan = TaoNguoi("Lê Minh Quân", "Minh Quân", "hv_minhquan");
        var maiAnh = TaoNguoi("Nguyễn Mai Anh", "Mai Anh", "hv_maianh");
        KetBan(Toi, minhQuan);
        KetBan(maiAnh, Toi);

        var trang = await Lay();

        Assert.Equal(["Mai Anh", "Minh Quân"], CacTen(trang));
        var dau = trang.GetProperty("data")[0];
        Assert.Equal(maiAnh, dau.GetProperty("tai_khoan_id").GetGuid());
        Assert.Equal("hv_maianh", dau.GetProperty("ten_nguoi_dung").GetString());
        Assert.Equal(JsonValueKind.Null, dau.GetProperty("anh_dai_dien_url").ValueKind);
        Assert.Equal(2, trang.GetProperty("meta").GetProperty("total").GetInt32());
    }

    [Fact]
    public async Task Chua_co_ban_thi_tra_trang_rong()
    {
        var trang = await Lay();

        Assert.Empty(CacTen(trang));
        Assert.Equal(0, trang.GetProperty("meta").GetProperty("total").GetInt32());
    }

    [Theory]
    [InlineData(TrangThaiKetBan.cho_phan_hoi)]
    [InlineData(TrangThaiKetBan.tu_choi)]
    [InlineData(TrangThaiKetBan.da_huy)]
    [InlineData(TrangThaiKetBan.da_huy_ket_ban)]
    public async Task Quan_he_chua_hoac_het_hieu_luc_khong_nam_trong_danh_sach(TrangThaiKetBan trangThai)
    {
        KetBan(Toi, TaoNguoi("Người Gửi Đi", "Gửi Đi"), trangThai);
        KetBan(TaoNguoi("Người Gửi Đến", "Gửi Đến"), Toi, trangThai);
        KetBan(TaoNguoi("Người Khác A", "A"), TaoNguoi("Người Khác B", "B"));

        Assert.Empty(CacTen(await Lay()));
    }

    [Fact]
    public async Task Tim_theo_ten_hien_thi_khong_phan_biet_hoa_thuong()
    {
        KetBan(Toi, TaoNguoi("Lê Minh Quân", "Minh Quân"));
        KetBan(Toi, TaoNguoi("Nguyễn Mai Anh", "Mai Anh"));
        KetBan(Toi, TaoNguoi("Trần Bảo Ngọc", "Bảo Ngọc"));

        var trang = await Lay("?search=%20minh%20");

        Assert.Equal(["Minh Quân"], CacTen(trang));
        Assert.Equal(1, trang.GetProperty("meta").GetProperty("total").GetInt32());
    }

    [Fact]
    public async Task Phan_trang_theo_thu_tu_ten()
    {
        foreach (var ten in new[] { "Chi", "An", "Em", "Bình", "Dũng" })
        {
            KetBan(Toi, TaoNguoi(ten, ten));
        }

        var trang2 = await Lay("?page=2&page_size=2");
        var trang3 = await Lay("?page=3&page_size=2");

        Assert.Equal(["Chi", "Dũng"], CacTen(trang2));
        Assert.Equal(["Em"], CacTen(trang3));
        Assert.Equal(5, trang2.GetProperty("meta").GetProperty("total").GetInt32());
        Assert.Equal(3, trang2.GetProperty("meta").GetProperty("total_page").GetInt32());
    }

    [Fact]
    public async Task Chua_dang_nhap_thi_401()
    {
        var response = await _app.GetTestClient().GetAsync(BanBe);

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
