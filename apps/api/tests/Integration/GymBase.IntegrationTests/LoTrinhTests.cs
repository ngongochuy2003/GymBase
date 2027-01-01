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

/// <summary>
/// Tạo và xem lộ trình trên kênh mobile: <c>/api/v1/mob/lo-trinh</c>. Mỗi quy tắc một test, dữ liệu trong bộ nhớ.
/// </summary>
public sealed partial class LoTrinhTests : IAsyncLifetime
{
    private const string LoTrinh = "/api/v1/mob/lo-trinh";

    private static readonly DateOnly HomNay = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));

    private WebApplication _app = null!;
    private readonly Guid _pt = Guid.CreateVersion7();
    private readonly Guid _hocVien = Guid.CreateVersion7();
    private readonly Guid _hocVien2 = Guid.CreateVersion7();

    public async Task InitializeAsync()
    {
        _app = await TestApp.StartAsync();
        TaoNguoi(_pt, "Trần Đức Anh", LoaiNguoiDung.pt);
        TaoNguoi(_hocVien, "Minh Quân", LoaiNguoiDung.hoc_vien);
        TaoNguoi(_hocVien2, "Mai Anh", LoaiNguoiDung.hoc_vien);
        XacMinh(_pt);
        KetBan(_pt, _hocVien);
        KetBan(_hocVien2, _pt);
    }

    public async Task DisposeAsync() => await _app.DisposeAsync();

    private T Lay<T>() where T : notnull => _app.Services.GetRequiredService<T>();

    private InMemoryStore<TEntity> Bang<TEntity>() where TEntity : Base.Entities.BaseEntity => Lay<InMemoryStore<TEntity>>();

    private void TaoNguoi(Guid id, string ten, LoaiNguoiDung loai) =>
        Lay<InMemoryHoSoNguoiDungStore>().Set(new ho_so_nguoi_dung { tai_khoan_id = id, ten_hien_thi = ten, loai_nguoi_dung = loai });

    private void XacMinh(Guid id)
    {
        TestApp.SeedSession(_app, id, "User");
        Lay<InMemoryHoSoNguoiDungStore>().SetPt(new ho_so_pt { ho_so_id = id, trang_thai_xac_minh = TrangThaiXacMinh.da_xac_minh });
    }

    private void KetBan(Guid nguoiGui, Guid nguoiNhan, TrangThaiKetBan trangThai = TrangThaiKetBan.da_chap_nhan) =>
        Bang<ket_ban>().TryAdd(new ket_ban { nguoi_gui_id = nguoiGui, nguoi_nhan_id = nguoiNhan, trang_thai = trangThai });

    private HttpClient Client(Guid id) => TestApp.ClientFor(_app, id, "User");

    private static Dictionary<string, object?> Body(params Guid[] hocVien) => new()
    {
        ["ten_lo_trinh"] = "Tăng 10 kg trong 3 tháng",
        ["muc_tieu"] = "tang_co",
        ["ngay_bat_dau"] = HomNay.ToString("yyyy-MM-dd"),
        ["so_tuan"] = 4,
        ["mo_ta"] = "Ngủ đủ giấc",
        ["hoc_vien_ids"] = hocVien,
        ["bua_an"] = new[] { new { ten = "Bữa sáng", gio = "07:00", mo_ta = "Yến mạch", kcal = 550 } },
        ["lich_tap"] = new object[]
        {
            new { tuan = 1, buoi = new[] { Buoi("Upper A") } },
            new { tuan = 2, buoi = new[] { Buoi("Upper B") } },
        },
        ["can_nang_moi_tuan"] = 2,
        ["anh_moi_may_tuan"] = 2,
    };

    private static object Buoi(string ten, int thu = 1) => new
    {
        thu,
        ten,
        gio = "17:30",
        nhom_co = "Ngực",
        thoi_luong_phut = 60,
        bai_tap = new[] { new { ten = "Đẩy ngực", so_set = 4, so_lan = "8-10 rep", link = "https://youtu.be/abc" } },
    };

    private async Task<JsonElement> Tao(Guid nguoiTao, Dictionary<string, object?> body)
    {
        var response = await Client(nguoiTao).PostAsJsonAsync(LoTrinh, body);
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private async Task<(HttpStatusCode Status, string? Code)> ThuTao(Guid nguoiTao, Dictionary<string, object?> body)
    {
        var response = await Client(nguoiTao).PostAsJsonAsync(LoTrinh, body);
        var json = await response.Content.ReadFromJsonAsync<JsonElement>();
        return (response.StatusCode, json.TryGetProperty("code", out var code) ? code.GetString() : null);
    }

    private async Task<JsonElement> Doc(Guid nguoi, string duongDan) =>
        await Client(nguoi).GetFromJsonAsync<JsonElement>(LoTrinh + duongDan);

    private static string[] Chuoi(JsonElement mang, string ten) =>
        mang.EnumerateArray().Select(e => e.GetProperty(ten).GetString()!).ToArray();

    [Fact]
    public async Task Pt_xac_minh_tao_lo_trinh_don_thi_thanh_vien_cho_chap_nhan_va_ngay_ket_thuc_tu_tinh()
    {
        var tao = await Tao(_pt, Body(_hocVien));
        var id = tao.GetProperty("id").GetGuid();

        var chiTiet = await Doc(_pt, $"/{id}");

        Assert.Equal("don", chiTiet.GetProperty("loai_lo_trinh").GetString());
        Assert.Equal("dang_hoat_dong", chiTiet.GetProperty("trang_thai").GetString());
        Assert.False(chiTiet.GetProperty("tu_tao").GetBoolean());
        Assert.Equal(HomNay.AddDays(27).ToString("yyyy-MM-dd"), chiTiet.GetProperty("ngay_ket_thuc").GetString());
        Assert.Equal(4, chiTiet.GetProperty("so_tuan").GetInt32());
        Assert.Equal(1, chiTiet.GetProperty("tuan_hien_tai").GetInt32());
        Assert.Equal(0, chiTiet.GetProperty("tien_do").GetInt32());
        Assert.Equal("tang_co", chiTiet.GetProperty("muc_tieu").GetString());
        Assert.Equal("Ngủ đủ giấc", chiTiet.GetProperty("mo_ta").GetString());
        Assert.Equal("Trần Đức Anh", chiTiet.GetProperty("pt").GetProperty("ten_hien_thi").GetString());
        var thanhVien = chiTiet.GetProperty("thanh_vien");
        Assert.Equal(["Minh Quân"], Chuoi(thanhVien, "ten_hien_thi"));
        Assert.Equal(["cho_chap_nhan"], Chuoi(thanhVien, "trang_thai"));
    }

    [Fact]
    public async Task Chon_tu_hai_nguoi_thi_la_lo_trinh_nhom()
    {
        var id = (await Tao(_pt, Body(_hocVien, _hocVien2))).GetProperty("id").GetGuid();

        var chiTiet = await Doc(_pt, $"/{id}");

        Assert.Equal("nhom", chiTiet.GetProperty("loai_lo_trinh").GetString());
        Assert.Equal(2, chiTiet.GetProperty("thanh_vien").GetArrayLength());
    }

    [Fact]
    public async Task Ai_cung_tu_tao_duoc_va_vao_thang_trang_thai_tham_gia()
    {
        var id = (await Tao(_hocVien, Body(_hocVien))).GetProperty("id").GetGuid();

        var chiTiet = await Doc(_hocVien, $"/{id}");

        Assert.True(chiTiet.GetProperty("tu_tao").GetBoolean());
        Assert.Equal(JsonValueKind.Null, chiTiet.GetProperty("pt").ValueKind);
        Assert.Equal(["tham_gia"], Chuoi(chiTiet.GetProperty("thanh_vien"), "trang_thai"));
    }

    [Fact]
    public async Task Pt_xac_minh_chon_chinh_minh_la_lo_trinh_tu_tao()
    {
        var id = (await Tao(_pt, Body(_pt))).GetProperty("id").GetGuid();

        Assert.True((await Doc(_pt, $"/{id}")).GetProperty("tu_tao").GetBoolean());
    }

    [Fact]
    public async Task Chua_phai_pt_xac_minh_thi_khong_tao_cho_nguoi_khac()
    {
        KetBan(_hocVien, _hocVien2);

        Assert.Equal((HttpStatusCode.Forbidden, "PT_NOT_VERIFIED"), await ThuTao(_hocVien, Body(_hocVien2)));
    }

    [Theory]
    [InlineData(null)]
    [InlineData(TrangThaiKetBan.cho_phan_hoi)]
    [InlineData(TrangThaiKetBan.da_huy_ket_ban)]
    public async Task Nguoi_duoc_moi_phai_la_ban_be_da_chap_nhan(TrangThaiKetBan? quanHe)
    {
        var nguoiLa = Guid.CreateVersion7();
        TaoNguoi(nguoiLa, "Người Lạ", LoaiNguoiDung.hoc_vien);
        if (quanHe is { } trangThai)
        {
            KetBan(_pt, nguoiLa, trangThai);
        }

        Assert.Equal((HttpStatusCode.UnprocessableEntity, "ROADMAP_NOT_FRIEND"), await ThuTao(_pt, Body(_hocVien, nguoiLa)));
        Assert.Empty(Bang<lo_trinh>().All());
    }

    [Fact]
    public async Task Khong_tron_ban_than_voi_nguoi_khac_khong_de_trong_va_khong_trung()
    {
        foreach (var hocVien in new[] { new[] { _pt, _hocVien }, [], [_hocVien, _hocVien] })
        {
            Assert.Equal((HttpStatusCode.BadRequest, "VALIDATION_FAILED"), await ThuTao(_pt, Body(hocVien)));
        }
    }

    [Theory]
    [InlineData("ngay_bat_dau", "hom_qua")]
    [InlineData("so_tuan", 3)]
    [InlineData("so_tuan", 25)]
    [InlineData("ten_lo_trinh", " ")]
    [InlineData("can_nang_moi_tuan", 4)]
    [InlineData("anh_moi_may_tuan", 3)]
    public async Task Du_lieu_ngoai_quy_tac_thi_400(string truong, object giaTri)
    {
        var body = Body(_hocVien);
        body[truong] = giaTri is "hom_qua" ? HomNay.AddDays(-1).ToString("yyyy-MM-dd") : giaTri;

        Assert.Equal((HttpStatusCode.BadRequest, "VALIDATION_FAILED"), await ThuTao(_pt, body));
    }

    [Fact]
    public async Task Qua_sau_bua_trung_tuan_trung_thu_hoac_tuan_ngoai_lo_trinh_thi_400()
    {
        var bua = new { ten = "Bữa", gio = "07:00" };
        var sai = new (string Truong, object GiaTri)[]
        {
            ("bua_an", Enumerable.Repeat(bua, 7).ToArray()),
            ("lich_tap", new[] { new { tuan = 5, buoi = new[] { Buoi("A") } } }),
            ("lich_tap", new[] { new { tuan = 1, buoi = new[] { Buoi("A") } }, new { tuan = 1, buoi = new[] { Buoi("B") } } }),
            ("lich_tap", new[] { new { tuan = 1, buoi = new[] { Buoi("A"), Buoi("B") } } }),
        };

        foreach (var (truong, giaTri) in sai)
        {
            var body = Body(_hocVien);
            body[truong] = giaTri;
            Assert.Equal((HttpStatusCode.BadRequest, "VALIDATION_FAILED"), await ThuTao(_pt, body));
        }
    }

    [Fact]
    public async Task Buoi_tap_thieu_thoi_luong_hoac_bai_tap_thi_400_va_bao_dung_truong()
    {
        var thieu = new object[]
        {
            new { thu = 1, ten = "A", gio = "17:30", bai_tap = new[] { new { ten = "Đẩy ngực", so_set = 4 } } },
            new { thu = 1, ten = "A", gio = "17:30", thoi_luong_phut = 60 },
            new { thu = 1, ten = "A", gio = "17:30", thoi_luong_phut = 60, bai_tap = Array.Empty<object>() },
            new { thu = 1, ten = "A", gio = "17:30", thoi_luong_phut = 0, bai_tap = new[] { new { ten = "Đẩy ngực", so_set = 4 } } },
        };

        foreach (var buoi in thieu)
        {
            var body = Body(_hocVien);
            body["lich_tap"] = new[] { new { tuan = 1, buoi = new[] { buoi } } };
            var response = await Client(_pt).PostAsJsonAsync(LoTrinh, body);
            Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
            var loi = (await response.Content.ReadAsStringAsync());
            Assert.Contains("lich_tap", loi);
        }
    }

    [Fact]
    public async Task Ma_muc_tieu_khong_co_trong_danh_muc_thi_400()
    {
        var body = Body(_hocVien);
        body["muc_tieu"] = "khong_co";

        Assert.Equal((HttpStatusCode.BadRequest, "CATEGORY_INVALID"), await ThuTao(_pt, body));
    }

    [Fact]
    public async Task Ke_hoach_tra_bua_an_lich_tap_tung_tuan_doc_lap()
    {
        var id = (await Tao(_pt, Body(_hocVien))).GetProperty("id").GetGuid();

        var keHoach = await Doc(_pt, $"/{id}/ke-hoach");

        var bua = keHoach.GetProperty("bua_an")[0];
        Assert.Equal("Bữa sáng", bua.GetProperty("ten").GetString());
        Assert.Equal("07:00", bua.GetProperty("gio").GetString());
        Assert.Equal("Yến mạch", bua.GetProperty("mo_ta").GetString());
        Assert.Equal(550, bua.GetProperty("kcal").GetInt32());

        var tuan = keHoach.GetProperty("lich_tap").EnumerateArray().ToList();
        Assert.Equal([1, 2], tuan.Select(t => t.GetProperty("tuan").GetInt32()));
        Assert.Equal(["Upper A"], Chuoi(tuan[0].GetProperty("buoi"), "ten"));
        Assert.Equal(["Upper B"], Chuoi(tuan[1].GetProperty("buoi"), "ten"));
        var buoi = tuan[0].GetProperty("buoi")[0];
        Assert.Equal(1, buoi.GetProperty("thu").GetInt32());
        Assert.Equal("17:30", buoi.GetProperty("gio").GetString());
        Assert.Equal(60, buoi.GetProperty("thoi_luong_phut").GetInt32());
        var bai = buoi.GetProperty("bai_tap")[0];
        Assert.Equal("8-10 rep", bai.GetProperty("so_lan").GetString());
        Assert.Equal("https://youtu.be/abc", bai.GetProperty("link").GetString());
        Assert.NotEqual(Guid.Empty, bai.GetProperty("id").GetGuid());
    }

    [Fact]
    public async Task Theo_doi_dinh_ky_duoc_luu_thanh_lich_voi_thu_tu_chia()
    {
        await Tao(_pt, Body(_hocVien));

        var dong = Bang<lich_nhiem_vu>().All();

        var canNang = Assert.Single(dong, d => d.loai_nhiem_vu == LoaiNhiemVu.can_nang);
        Assert.Equal([1, 4], canNang.cac_thu_trong_tuan);
        var anh = Assert.Single(dong, d => d.loai_nhiem_vu == LoaiNhiemVu.anh_co_the);
        Assert.Equal(2, anh.chu_ky_tuan);
        Assert.All(dong, d => Assert.Equal(HomNay, d.hieu_luc_tu));
    }

    [Fact]
    public async Task Khong_phai_nguoi_quan_ly_thi_403_va_khong_co_lo_trinh_thi_404()
    {
        var id = (await Tao(_pt, Body(_hocVien))).GetProperty("id").GetGuid();

        foreach (var duongDan in new[] { $"/{id}", $"/{id}/ke-hoach" })
        {
            Assert.Equal(HttpStatusCode.Forbidden, (await Client(_hocVien2).GetAsync(LoTrinh + duongDan)).StatusCode);
        }

        Assert.Equal(HttpStatusCode.NotFound, (await Client(_pt).GetAsync($"{LoTrinh}/{Guid.CreateVersion7()}")).StatusCode);
    }

    [Fact]
    public async Task Vuot_han_muc_goi_free_thi_tra_ma_loi_rieng()
    {
        Bang<goi_dich_vu>().TryAdd(new goi_dich_vu { ma = "free", so_lo_trinh_pt_toi_da = 1, so_lo_trinh_tu_tao_toi_da = 1, so_tuan_tu_tao_toi_da = 4 });
        await Tao(_pt, Body(_hocVien));
        var tuTao = (await Tao(_hocVien, Body(_hocVien))).GetProperty("id").GetGuid();
        // Lộ trình đã đóng vẫn tính vào hạn mức, nhưng không còn chặn tạo cái mới.
        DoiTrangThaiLoTrinh(tuTao, TrangThaiLoTrinh.hoan_thanh);
        var dai = Body(_hocVien2);
        dai["so_tuan"] = 8;

        Assert.Equal((HttpStatusCode.UnprocessableEntity, "ROADMAP_QUOTA_EXCEEDED"), await ThuTao(_pt, Body(_hocVien2)));
        Assert.Equal((HttpStatusCode.UnprocessableEntity, "ROADMAP_QUOTA_EXCEEDED"), await ThuTao(_hocVien, Body(_hocVien)));
        Assert.Equal((HttpStatusCode.UnprocessableEntity, "ROADMAP_QUOTA_EXCEEDED"), await ThuTao(_hocVien2, dai));
    }

    [Fact]
    public async Task Goi_con_hieu_luc_duoc_dung_thay_goi_free()
    {
        Bang<goi_dich_vu>().TryAdd(new goi_dich_vu { ma = "free", so_lo_trinh_pt_toi_da = 0 });
        var premium = new goi_dich_vu { ma = "premium" };
        Bang<goi_dich_vu>().TryAdd(premium);
        Bang<tai_khoan_goi>().TryAdd(new tai_khoan_goi { tai_khoan_id = _pt, goi_dich_vu_id = premium.Id, ngay_bat_dau = DateTime.UtcNow.AddDays(-1) });

        await Tao(_pt, Body(_hocVien));
    }

    [Fact]
    public async Task Danh_sach_quan_ly_chi_co_lo_trinh_minh_tao_loc_theo_trang_thai_va_thang()
    {
        await Tao(_pt, Body(_hocVien));
        await Tao(_hocVien, Body(_hocVien));
        var thang = HomNay.ToString("yyyy-MM");

        var trang = await Doc(_pt, $"/quan-ly?trang_thai=dang_hoat_dong&thang={thang}");

        var the = Assert.Single(trang.GetProperty("data").EnumerateArray().ToList());
        Assert.Equal("Tăng 10 kg trong 3 tháng", the.GetProperty("ten_lo_trinh").GetString());
        Assert.False(the.GetProperty("tu_tao").GetBoolean());
        Assert.Equal(["Minh Quân"], Chuoi(the.GetProperty("thanh_vien"), "ten_hien_thi"));
        Assert.Equal(0, the.GetProperty("so_check_in_cho_duyet").GetInt32());
        Assert.Equal(1, trang.GetProperty("meta").GetProperty("total").GetInt32());

        var thangXa = HomNay.AddMonths(3).ToString("yyyy-MM");
        Assert.Empty((await Doc(_pt, $"/quan-ly?thang={thangXa}")).GetProperty("data").EnumerateArray());
        Assert.Empty((await Doc(_pt, "/quan-ly?trang_thai=hoan_thanh")).GetProperty("data").EnumerateArray());
        Assert.Equal(HttpStatusCode.BadRequest, (await Client(_pt).GetAsync($"{LoTrinh}/quan-ly?thang=11-2026")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await Client(_pt).GetAsync($"{LoTrinh}/quan-ly?trang_thai=abc")).StatusCode);
    }

    [Fact]
    public async Task Ba_o_thong_ke_cua_pt_xac_minh_tinh_tren_ca_danh_sach_dang_loc()
    {
        var thu = ((int)HomNay.DayOfWeek + 6) % 7 + 1;
        var choHocVien = Body(_hocVien);
        choHocVien["lich_tap"] = new[] { new { tuan = 1, buoi = new[] { Buoi("Hôm nay", thu) } } };
        var tuTao = Body(_pt);
        tuTao["lich_tap"] = choHocVien["lich_tap"];
        var idHocVien = (await Tao(_pt, choHocVien)).GetProperty("id").GetGuid();
        var idTuTao = (await Tao(_pt, tuTao)).GetProperty("id").GetGuid();
        // Học viên đã nhận lời (API tham gia chưa có) và mỗi lộ trình có một check-in đang chờ.
        foreach (var thanhVien in Bang<lo_trinh_thanh_vien>().All())
        {
            thanhVien.trang_thai = TrangThaiThanhVien.tham_gia;
            Bang<lo_trinh_thanh_vien>().TryReplace(thanhVien);
            Bang<nhat_ky_hoat_dong>().TryAdd(new nhat_ky_hoat_dong
            {
                lo_trinh_thanh_vien_id = thanhVien.Id,
                hoc_vien_id = thanhVien.hoc_vien_id,
                trang_thai = TrangThaiNhatKy.cho_kiem_tra,
            });
        }

        var trang = await Doc(_pt, "/quan-ly?page_size=1");

        var thongKe = trang.GetProperty("thong_ke");
        Assert.Equal(1, thongKe.GetProperty("so_hoc_vien").GetInt32());
        Assert.Equal(1, thongKe.GetProperty("so_check_in_cho_duyet").GetInt32());
        Assert.Equal(2, thongKe.GetProperty("so_buoi_tap_hom_nay").GetInt32());
        Assert.Equal(2, trang.GetProperty("meta").GetProperty("total").GetInt32());
        // Mới tạo trước.
        Assert.Equal(idTuTao, trang.GetProperty("data")[0].GetProperty("id").GetGuid());
        var trang2 = await Doc(_pt, "/quan-ly?page_size=1&page=2");
        Assert.Equal(idHocVien, trang2.GetProperty("data")[0].GetProperty("id").GetGuid());
        Assert.Equal(1, trang2.GetProperty("data")[0].GetProperty("so_check_in_cho_duyet").GetInt32());
    }

    [Fact]
    public async Task Nguoi_chua_phai_pt_xac_minh_khong_co_thong_ke()
    {
        await Tao(_hocVien, Body(_hocVien));

        var trang = await Doc(_hocVien, "/quan-ly");

        Assert.Equal(JsonValueKind.Null, trang.GetProperty("thong_ke").ValueKind);
        Assert.True(trang.GetProperty("data")[0].GetProperty("tu_tao").GetBoolean());
    }

    [Fact]
    public async Task Anh_mon_va_anh_bai_tap_duoc_gan_vao_lo_trinh()
    {
        var anh = new tep_tin
        {
            nguoi_tai_len_id = _pt,
            muc_dich = "lo_trinh",
            loai_mime = "image/jpeg",
            s3_bucket = "FAKE",
            s3_key = "lo_trinh/a.jpg",
            trang_thai = TrangThaiTepTin.da_tai_len,
        };
        Bang<tep_tin>().TryAdd(anh);
        var body = Body(_hocVien);
        body["bua_an"] = new[] { new { ten = "Bữa sáng", gio = "07:00", anh_tep_tin_id = anh.Id } };

        var id = (await Tao(_pt, body)).GetProperty("id").GetGuid();

        var daGan = Bang<tep_tin>().Find(anh.Id)!;
        Assert.Equal((LoaiDoiTuongTepTin.lo_trinh, id), (daGan.loai_doi_tuong!.Value, daGan.doi_tuong_id!.Value));
        var keHoach = await Doc(_pt, $"/{id}/ke-hoach");
        Assert.StartsWith("https://fake.test/get/lo_trinh/a.jpg", keHoach.GetProperty("bua_an")[0].GetProperty("anh_url").GetString());
    }

    [Fact]
    public async Task Anh_khong_phai_cua_nguoi_tao_thi_400_va_khong_tao_lo_trinh()
    {
        var body = Body(_hocVien);
        body["bua_an"] = new[] { new { ten = "Bữa sáng", gio = "07:00", anh_tep_tin_id = Guid.CreateVersion7() } };

        Assert.Equal(HttpStatusCode.BadRequest, (await ThuTao(_pt, body)).Status);
        Assert.Empty(Bang<lo_trinh>().All());
    }

    private async Task LuuNhap(Guid nguoi, object duLieu, params Guid[] anhIds)
    {
        var response = await Client(nguoi).PutAsJsonAsync($"{LoTrinh}/nhap", new { du_lieu = duLieu, anh_tep_tin_ids = anhIds });
        Assert.True(response.StatusCode == HttpStatusCode.NoContent, await response.Content.ReadAsStringAsync());
    }

    private Task<JsonElement> DocNhap(Guid nguoi) => Doc(nguoi, "/nhap");

    private Guid TaoTep(Guid chu)
    {
        var tep = new tep_tin
        {
            nguoi_tai_len_id = chu,
            muc_dich = "lo_trinh",
            loai_mime = "image/jpeg",
            s3_bucket = "FAKE",
            s3_key = $"lo_trinh/{Guid.NewGuid()}.jpg",
            trang_thai = TrangThaiTepTin.da_tai_len,
        };
        Bang<tep_tin>().TryAdd(tep);
        return tep.Id;
    }

    [Fact]
    public async Task Nhap_luu_ghi_de_va_moi_nguoi_chi_thay_nhap_cua_minh()
    {
        Assert.Equal(JsonValueKind.Null, (await DocNhap(_pt)).GetProperty("du_lieu").ValueKind);

        await LuuNhap(_pt, new { ten = "Nháp đầu" });
        await LuuNhap(_pt, new { ten = "Nháp sau" });

        Assert.Equal("Nháp sau", (await DocNhap(_pt)).GetProperty("du_lieu").GetProperty("ten").GetString());
        Assert.Single(Bang<lo_trinh_nhap>().All());
        Assert.Equal(JsonValueKind.Null, (await DocNhap(_hocVien)).GetProperty("du_lieu").ValueKind);
    }

    [Fact]
    public async Task Xoa_nhap_chi_xoa_cua_nguoi_goi_va_goi_lai_khong_loi()
    {
        await LuuNhap(_pt, new { ten = "Của PT" });
        await LuuNhap(_hocVien, new { ten = "Của học viên" });

        Assert.Equal(HttpStatusCode.NoContent, (await Client(_pt).DeleteAsync($"{LoTrinh}/nhap")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await Client(_pt).DeleteAsync($"{LoTrinh}/nhap")).StatusCode);

        Assert.Equal(JsonValueKind.Null, (await DocNhap(_pt)).GetProperty("du_lieu").ValueKind);
        Assert.Equal("Của học viên", (await DocNhap(_hocVien)).GetProperty("du_lieu").GetProperty("ten").GetString());
    }

    [Theory]
    [InlineData("""{ "anh_tep_tin_ids": [] }""")]
    [InlineData("""{ "du_lieu": "chuỗi", "anh_tep_tin_ids": [] }""")]
    [InlineData("""{ "du_lieu": {}, "anh_tep_tin_ids": null }""")]
    public async Task Nhap_khong_phai_doi_tuong_json_thi_400(string body)
    {
        var response = await Client(_pt).PutAsync(
            $"{LoTrinh}/nhap", new StringContent(body, System.Text.Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Anh_cua_nhap_gan_vao_nhap_luu_lai_duoc_va_anh_bo_ra_thi_duoc_go()
    {
        var giu = TaoTep(_pt);
        var bo = TaoTep(_pt);
        await LuuNhap(_pt, new { ten = "1" }, giu, bo);
        var nhapId = Assert.Single(Bang<lo_trinh_nhap>().All()).Id;
        var daGan = Bang<tep_tin>().Find(giu)!;
        Assert.Equal((LoaiDoiTuongTepTin.lo_trinh_nhap, nhapId), (daGan.loai_doi_tuong!.Value, daGan.doi_tuong_id!.Value));

        await LuuNhap(_pt, new { ten = "2" }, giu);

        var anh = Assert.Single((await DocNhap(_pt)).GetProperty("anh").EnumerateArray().ToList());
        Assert.Equal(giu, anh.GetProperty("tep_tin_id").GetGuid());
        Assert.StartsWith("https://fake.test/get/", anh.GetProperty("url").GetString());
        Assert.Equal(TrangThaiTepTin.da_tai_len, Bang<tep_tin>().Find(bo)!.trang_thai);
        Assert.Null(Bang<tep_tin>().Find(bo)!.doi_tuong_id);
    }

    [Fact]
    public async Task Anh_cua_nguoi_khac_thi_400_va_giu_nguyen_nhap_cu()
    {
        await LuuNhap(_pt, new { ten = "Cũ" });

        var response = await Client(_pt).PutAsJsonAsync(
            $"{LoTrinh}/nhap", new { du_lieu = new { ten = "Mới" }, anh_tep_tin_ids = new[] { TaoTep(_hocVien) } });

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("Cũ", (await DocNhap(_pt)).GetProperty("du_lieu").GetProperty("ten").GetString());
    }

    [Fact]
    public async Task Tao_lo_trinh_thi_xoa_nhap_va_chuyen_anh_cua_nhap_sang_lo_trinh()
    {
        var dung = TaoTep(_pt);
        var thua = TaoTep(_pt);
        await LuuNhap(_pt, new { ten = "Nháp" }, dung, thua);
        await LuuNhap(_hocVien, new { ten = "Của học viên" });
        var body = Body(_hocVien);
        body["bua_an"] = new[] { new { ten = "Bữa sáng", gio = "07:00", anh_tep_tin_id = dung } };

        var id = (await Tao(_pt, body)).GetProperty("id").GetGuid();

        Assert.Equal(JsonValueKind.Null, (await DocNhap(_pt)).GetProperty("du_lieu").ValueKind);
        Assert.Equal("Của học viên", (await DocNhap(_hocVien)).GetProperty("du_lieu").GetProperty("ten").GetString());
        var daChuyen = Bang<tep_tin>().Find(dung)!;
        Assert.Equal((LoaiDoiTuongTepTin.lo_trinh, id), (daChuyen.loai_doi_tuong!.Value, daChuyen.doi_tuong_id!.Value));
        Assert.Equal(TrangThaiTepTin.da_tai_len, Bang<tep_tin>().Find(thua)!.trang_thai);
    }

    [Fact]
    public async Task Ghi_lo_trinh_loi_giua_chung_thi_anh_tro_lai_nhap_va_tao_lai_duoc()
    {
        var anh = TaoTep(_pt);
        await LuuNhap(_pt, new { ten = "Nháp" }, anh);
        var nhapId = Assert.Single(Bang<lo_trinh_nhap>().All()).Id;
        var body = Body(_hocVien);
        body["bua_an"] = new[] { new { ten = "Bữa sáng", gio = "07:00", anh_tep_tin_id = anh } };
        Lay<GiaLapSuCo>().LoiKhiTaoLoTrinh = true;

        Assert.Equal(HttpStatusCode.InternalServerError, (await Client(_pt).PostAsJsonAsync(LoTrinh, body)).StatusCode);

        var tep = Bang<tep_tin>().Find(anh)!;
        Assert.Equal((LoaiDoiTuongTepTin.lo_trinh_nhap, nhapId), (tep.loai_doi_tuong!.Value, tep.doi_tuong_id!.Value));
        Lay<GiaLapSuCo>().LoiKhiTaoLoTrinh = false;
        await Tao(_pt, body);
    }

    [Fact]
    public async Task Gui_lai_cung_ma_thi_tra_lo_trinh_da_tao_va_khong_moi_lan_nua()
    {
        var body = Body(_hocVien);
        body["ma_lo_trinh_client"] = Guid.CreateVersion7();
        var truoc = ThongBao(_hocVien).Count();

        var lanDau = await Tao(_pt, body);
        var guiLai = await Tao(_pt, body);

        Assert.Contains($"{body["ma_lo_trinh_client"]}", lanDau.ToString());
        Assert.Equal(lanDau.ToString(), guiLai.ToString());
        Assert.Single(Bang<lo_trinh>().All());
        Assert.Equal(truoc + 1, ThongBao(_hocVien).Count());

        body["ma_lo_trinh_client"] = Guid.NewGuid();
        Assert.Equal(HttpStatusCode.BadRequest, (await ThuTao(_pt, body)).Status);
    }

    [Fact]
    public async Task Tao_lo_trinh_loi_thi_nhap_con_nguyen()
    {
        await LuuNhap(_pt, new { ten = "Nháp" });
        var body = Body(_hocVien);
        body["so_tuan"] = 3;

        Assert.Equal(HttpStatusCode.BadRequest, (await ThuTao(_pt, body)).Status);

        Assert.Equal("Nháp", (await DocNhap(_pt)).GetProperty("du_lieu").GetProperty("ten").GetString());
    }

    [Fact]
    public async Task Chua_dang_nhap_thi_401()
    {
        var response = await _app.GetTestClient().GetAsync($"{LoTrinh}/quan-ly");

        Assert.Equal(HttpStatusCode.Unauthorized, response.StatusCode);
    }
}
