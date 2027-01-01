using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;

namespace GymBase.IntegrationTests;

/// <summary>Người quản lý sửa kế hoạch lộ trình đang chạy (PT-06): thay đổi lịch có hiệu lực từ ngày mai.</summary>
public sealed partial class LoTrinhTests
{
    // Lộ trình mẫu bắt đầu Thứ Hai tới; sửa vào 08:00 Thứ Ba của tuần 1.
    private static DateTimeOffset SangThuBa => GioVietNam(ThuHai.AddDays(1), 8);

    private static Dictionary<string, object?> BodySua(string gioBuaSang = "07:00")
    {
        var body = Body();
        body.Remove("hoc_vien_ids");
        body.Remove("ngay_bat_dau");
        body.Remove("so_tuan");
        body["bua_an"] = new[] { new { ten = "Bữa sáng", gio = gioBuaSang, mo_ta = "Yến mạch", kcal = 550 } };
        return body;
    }

    // Body không nói phiên bản thì gửi phiên bản đang có, như form vừa nạp.
    private object KemPhienBan(Guid id, object body) =>
        body is Dictionary<string, object?> truong && !truong.ContainsKey("phien_ban")
            ? new Dictionary<string, object?>(truong) { ["phien_ban"] = Bang<lo_trinh>().Find(id)?.phien_ban ?? 1 }
            : body;

    private Task<HttpResponseMessage> SuaLoTrinh(Guid nguoi, Guid id, object body, DateTimeOffset? bayGio = null) =>
        GuiLuc(nguoi, bayGio ?? SangThuBa, c => c.PutAsJsonAsync($"{LoTrinh}/{id}", KemPhienBan(id, body)));

    private async Task SuaDuoc(Guid nguoi, Guid id, object body, DateTimeOffset? bayGio = null)
    {
        var response = await SuaLoTrinh(nguoi, id, body, bayGio);
        Assert.True(response.StatusCode == HttpStatusCode.NoContent, await response.Content.ReadAsStringAsync());
    }

    private async Task<JsonElement> BanSua(Guid nguoi, Guid id, DateTimeOffset? bayGio = null)
    {
        var response = await GuiLuc(nguoi, bayGio ?? SangThuBa, c => c.GetAsync($"{LoTrinh}/{id}/ban-sua"));
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private List<lich_nhiem_vu> CacDong(Guid id) =>
        Bang<lich_nhiem_vu>().All().Where(d => d.lo_trinh_id == id).ToList();

    private async Task<JsonElement> BuaAnNgay(Guid nguoi, Guid id, DateOnly ngay) =>
        (await CacNgay(nguoi, id, SangThuBa, $"?tu_ngay={ngay:yyyy-MM-dd}")).Single().GetProperty("nhiem_vu")
            .EnumerateArray().Single(n => Chu(n, "loai") == "bua_an");

    [Fact]
    public async Task Sua_lich_thi_hom_nay_giu_nguyen_va_tu_ngay_mai_theo_lich_moi()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var dongCu = Dong(id, LoaiNhiemVu.bua_an);

        await SuaDuoc(_pt, id, BodySua("09:00"));

        var homNay = await BuaAnNgay(_hocVien, id, ThuHai.AddDays(1));
        Assert.Equal((dongCu, "07:00"), (homNay.GetProperty("id").GetGuid(), Chu(homNay, "gio")));
        var ngayMai = await BuaAnNgay(_hocVien, id, ThuHai.AddDays(2));
        Assert.NotEqual(dongCu, ngayMai.GetProperty("id").GetGuid());
        Assert.Equal("09:00", Chu(ngayMai, "gio"));
        var cu = CacDong(id).Single(d => d.Id == dongCu);
        Assert.Equal((ThuHai.AddDays(1), TrangThaiNhiemVu.ngung), (cu.hieu_luc_den!.Value, cu.trang_thai));
        var moi = CacDong(id).Single(d => d.Id == ngayMai.GetProperty("id").GetGuid());
        Assert.Equal(ThuHai.AddDays(2), moi.hieu_luc_tu);
        Assert.Equal(2, Bang<lo_trinh>().Find(id)!.phien_ban);
    }

    private static Dictionary<string, object?> BodySuaRong()
    {
        var body = BodySua();
        body["bua_an"] = Array.Empty<object>();
        body["lich_tap"] = Array.Empty<object>();
        body["can_nang_moi_tuan"] = null;
        body["anh_moi_may_tuan"] = null;
        return body;
    }

    [Fact]
    public async Task Sua_bo_het_noi_dung_thi_400_va_giu_ke_hoach_cu()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        Assert.Equal(HttpStatusCode.BadRequest, (await SuaLoTrinh(_pt, id, BodySuaRong())).StatusCode);

        Assert.Equal(1, Bang<lo_trinh>().Find(id)!.phien_ban);
    }

    [Fact]
    public async Task Lo_trinh_khong_con_noi_dung_tu_ngay_mai_van_sua_duoc_ten()
    {
        var taoBody = Body(_hocVien);
        taoBody["ngay_bat_dau"] = ThuHai.ToString("yyyy-MM-dd");
        taoBody["bua_an"] = Array.Empty<object>();
        taoBody["can_nang_moi_tuan"] = null;
        taoBody["anh_moi_may_tuan"] = null;
        var id = (await Tao(_pt, taoBody)).GetProperty("id").GetGuid();
        var body = BodySuaRong();
        body["ten_lo_trinh"] = "Tên mới";

        // Lịch mẫu chỉ có buổi ở tuần 1 và 2; tuần 3 trở đi không còn gì.
        await SuaDuoc(_pt, id, body, GioVietNam(ThuHai.AddDays(15), 8));

        Assert.Equal("Tên mới", Bang<lo_trinh>().Find(id)!.ten_lo_trinh);
    }

    [Fact]
    public async Task Check_in_va_so_do_cua_hom_nay_van_theo_dong_cu_sau_khi_sua()
    {
        var body = Body(_hocVien);
        body["ngay_bat_dau"] = ThuHai.ToString("yyyy-MM-dd");
        body["bua_an"] = new[] { new { ten = "Bữa sáng", gio = "07:00", mo_ta = "Yến mạch", kcal = 550 },
            new { ten = "Bữa tối", gio = "19:00", mo_ta = "Cơm", kcal = 600 } };
        body["can_nang_moi_tuan"] = 3;
        var id = (await Tao(_pt, body)).GetProperty("id").GetGuid();
        await TraLoi(_hocVien, id, "tham-gia");
        var cacBua = CacDong(id).Where(d => d.loai_nhiem_vu == LoaiNhiemVu.bua_an).OrderBy(d => d.gio_du_kien).ToList();
        var canNang = Dong(id, LoaiNhiemVu.can_nang);
        // 3 lần mỗi tuần rơi vào Thứ Hai, Thứ Tư, Thứ Sáu nên ghi và sửa trong ngày Thứ Tư.
        var thuTu = ThuHai.AddDays(2);
        var checkInId = await GuiDuoc(_hocVien, id, NoiDung(cacBua[0].Id, "da_an"), GioVietNam(thuTu, 7));
        var ghi = await GuiLuc(_hocVien, GioVietNam(thuTu, 7, 30),
            c => c.PutAsJsonAsync($"{LoTrinh}/{id}/chi-so/{canNang}", new { can_nang_kg = 63 }));
        Assert.Equal(HttpStatusCode.OK, ghi.StatusCode);

        var moi = BodySua("08:00");
        moi["can_nang_moi_tuan"] = 1;
        await SuaDuoc(_pt, id, moi, GioVietNam(thuTu, 8));

        var nhiemVu = (await CacNgay(_hocVien, id, GioVietNam(thuTu, 19))).Single().GetProperty("nhiem_vu")
            .EnumerateArray().ToList();
        var sang = nhiemVu.Single(n => n.GetProperty("id").GetGuid() == cacBua[0].Id);
        Assert.Equal(checkInId, sang.GetProperty("check_in_id").GetGuid());
        Assert.Equal("da_ghi", Chu(nhiemVu.Single(n => n.GetProperty("id").GetGuid() == canNang), "trang_thai"));
        Assert.Equal("07:00", (await XemCheckIn(_hocVien, checkInId)).GetProperty("ke_hoach").GetProperty("gio").GetString());
        // Bữa tối bị bỏ khỏi kế hoạch vẫn gửi được trong hôm nay.
        await GuiDuoc(_hocVien, id, NoiDung(cacBua[1].Id, "da_an"), GioVietNam(thuTu, 19));
    }

    [Fact]
    public async Task Lo_trinh_cu_thieu_bai_tap_hoac_thoi_luong_van_mo_nhung_khong_luu_duoc_den_khi_bo_sung()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        // Lộ trình tạo trước khi có luật: buổi tập không có bài tập và không có thời lượng.
        foreach (var dong in CacDong(id).Where(d => d.loai_nhiem_vu == LoaiNhiemVu.buoi_tap))
        {
            dong.chi_tiet = JsonSerializer.Serialize(new { nhom_co = "Ngực", bai_tap = Array.Empty<object>() });
            Bang<lich_nhiem_vu>().TryReplace(dong);
        }

        var banSua = await BanSua(_pt, id);
        var buoi = banSua.GetProperty("lich_tap")[0].GetProperty("buoi")[0];
        Assert.Equal(0, buoi.GetProperty("bai_tap").GetArrayLength());

        var sai = BodySua();
        sai["lich_tap"] = JsonSerializer.Deserialize<JsonElement>(banSua.GetProperty("lich_tap").GetRawText());
        var choi = await SuaLoTrinh(_pt, id, sai);
        Assert.Equal(HttpStatusCode.BadRequest, choi.StatusCode);
        Assert.Contains("bai_tap", await choi.Content.ReadAsStringAsync());

        var dung = BodySua();
        dung["lich_tap"] = new[] { new { tuan = 1, buoi = new[] { Buoi("Đã bổ sung") } } };
        await SuaDuoc(_pt, id, dung);
    }

    [Fact]
    public async Task Luu_lai_dung_ban_dang_co_thi_khong_doi_gi_va_khong_bao()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var truoc = CacDong(id).Select(d => d.Id).Order().ToList();
        var soThongBao = ThongBao(_hocVien).Length;

        var banSua = await BanSua(_pt, id);
        // Bản sửa mang cả trường chỉ đọc nên chỉ gửi lại phần sửa được.
        string[] suaDuoc =
        [
            "ten_lo_trinh", "muc_tieu", "mo_ta", "anh_bia_tep_tin_id", "bua_an", "lich_tap", "can_nang_moi_tuan",
            "anh_moi_may_tuan", "phien_ban",
        ];
        await SuaDuoc(_pt, id, suaDuoc.ToDictionary(t => t, t => banSua.GetProperty(t)));

        Assert.Equal(truoc, CacDong(id).Select(d => d.Id).Order().ToList());
        Assert.All(CacDong(id), d => Assert.Null(d.hieu_luc_den));
        Assert.Equal(1, Bang<lo_trinh>().Find(id)!.phien_ban);
        Assert.Equal(soThongBao, ThongBao(_hocVien).Length);
    }

    [Theory]
    [InlineData("ngay_bat_dau", "2030-01-07")]
    [InlineData("ngay_ket_thuc", "2030-03-03")]
    [InlineData("so_tuan", 8)]
    [InlineData("loai_lo_trinh", "nhom")]
    [InlineData("hoc_vien_ids", new string[0])]
    public async Task Gui_truong_khong_duoc_sua_thi_tra_ma_loi_rieng_va_khong_doi_gi(string truong, object giaTri)
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var body = BodySua("09:00");
        body[truong] = giaTri;

        var response = await SuaLoTrinh(_pt, id, body);

        Assert.Equal((HttpStatusCode.UnprocessableEntity, "ROADMAP_FIELD_LOCKED"), await Loi(response));
        Assert.All(CacDong(id), d => Assert.Null(d.hieu_luc_den));
    }

    [Fact]
    public async Task Chi_nguoi_quan_ly_sua_duoc_va_lo_trinh_khong_co_thi_404()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        foreach (var nguoi in new[] { _hocVien, _hocVien2 })
        {
            Assert.Equal(HttpStatusCode.Forbidden, (await SuaLoTrinh(nguoi, id, BodySua("09:00"))).StatusCode);
            Assert.Equal(
                HttpStatusCode.Forbidden,
                (await GuiLuc(nguoi, SangThuBa, c => c.GetAsync($"{LoTrinh}/{id}/ban-sua"))).StatusCode);
        }

        Assert.Equal(HttpStatusCode.NotFound, (await SuaLoTrinh(_pt, Guid.CreateVersion7(), BodySua())).StatusCode);
    }

    [Fact]
    public async Task Lo_trinh_da_dong_thi_khong_nap_va_khong_sua_duoc()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        await Dong(_pt, id);

        Assert.Equal((HttpStatusCode.UnprocessableEntity, "ROADMAP_CLOSED"), await Loi(await SuaLoTrinh(_pt, id, BodySua("09:00"))));
        var banSua = await GuiLuc(_pt, SangThuBa, c => c.GetAsync($"{LoTrinh}/{id}/ban-sua"));
        Assert.Equal((HttpStatusCode.UnprocessableEntity, "ROADMAP_CLOSED"), await Loi(banSua));
    }

    [Theory]
    [InlineData("ten_lo_trinh", " ", "VALIDATION_FAILED")]
    [InlineData("muc_tieu", "khong_co", "CATEGORY_INVALID")]
    [InlineData("can_nang_moi_tuan", 4, "VALIDATION_FAILED")]
    [InlineData("anh_moi_may_tuan", 3, "VALIDATION_FAILED")]
    public async Task Du_lieu_sua_ngoai_quy_tac_thi_400(string truong, object giaTri, string ma)
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var body = BodySua();
        body[truong] = giaTri;

        Assert.Equal((HttpStatusCode.BadRequest, ma), await Loi(await SuaLoTrinh(_pt, id, body)));
    }

    [Fact]
    public async Task Tuan_ngoai_lo_trinh_hoac_qua_sau_bua_thi_400()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var ngoai = BodySua();
        ngoai["lich_tap"] = new[] { new { tuan = 5, buoi = new[] { Buoi("A") } } };
        var nhieuBua = BodySua();
        nhieuBua["bua_an"] = Enumerable.Repeat(new { ten = "Bữa", gio = "07:00" }, 7).ToArray();

        foreach (var body in new[] { ngoai, nhieuBua })
        {
            Assert.Equal((HttpStatusCode.BadRequest, "VALIDATION_FAILED"), await Loi(await SuaLoTrinh(_pt, id, body)));
        }
    }

    [Fact]
    public async Task Ten_ghi_chu_muc_tieu_doi_ngay_va_khong_dung_toi_lich()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var body = BodySua();
        body["ten_lo_trinh"] = "  Giảm mỡ 8 tuần ";
        body["mo_ta"] = "";
        body["muc_tieu"] = "giam_mo";

        await SuaDuoc(_pt, id, body);

        Lay<DongHoThu>().CoDinh = null;
        var chiTiet = await Doc(_pt, $"/{id}");
        Assert.Equal("Giảm mỡ 8 tuần", chiTiet.GetProperty("ten_lo_trinh").GetString());
        Assert.Equal(JsonValueKind.Null, chiTiet.GetProperty("mo_ta").ValueKind);
        Assert.Equal("giam_mo", chiTiet.GetProperty("muc_tieu").GetString());
        Assert.All(CacDong(id), d => Assert.Null(d.hieu_luc_den));
    }

    private async Task<DateTimeOffset> SangNgayCuoi(Guid id) =>
        GioVietNam(DateOnly.Parse((await BanSua(_pt, id)).GetProperty("ngay_ket_thuc").GetString()!), 8);

    [Fact]
    public async Task Doi_lich_vao_ngay_cuoi_thi_422_vi_ngay_mai_da_het_lo_trinh_va_khong_doi_gi()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var ngayCuoi = await SangNgayCuoi(id);

        var response = await SuaLoTrinh(_pt, id, BodySua("09:00"), ngayCuoi);

        Assert.Equal((HttpStatusCode.UnprocessableEntity, "ROADMAP_FIELD_LOCKED"), await Loi(response));
        Assert.All(CacDong(id), d => Assert.Null(d.hieu_luc_den));
        Assert.Equal(1, Bang<lo_trinh>().Find(id)!.phien_ban);
    }

    [Fact]
    public async Task Doi_ten_vao_ngay_cuoi_van_duoc_vi_khong_dung_toi_lich()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var ngayCuoi = await SangNgayCuoi(id);
        var body = BodySua();
        body["ten_lo_trinh"] = "Tên mới ngày cuối";

        await SuaDuoc(_pt, id, body, ngayCuoi);

        Assert.Equal("Tên mới ngày cuối", Bang<lo_trinh>().Find(id)!.ten_lo_trinh);
    }

    [Fact]
    public async Task Ban_sua_chi_co_cac_tuan_tu_ngay_mai_va_tuan_da_qua_giu_nguyen()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var thuHaiTuanHai = GioVietNam(ThuHai.AddDays(7), 8);
        var tuanMot = CacDong(id).Single(d => d.tuan == 1);

        var banSua = await BanSua(_pt, id, thuHaiTuanHai);
        var body = BodySua();
        body["lich_tap"] = new[] { new { tuan = 1, buoi = new[] { Buoi("Sửa muộn") } } };
        await SuaDuoc(_pt, id, body, thuHaiTuanHai);

        Assert.Equal(2, banSua.GetProperty("tu_tuan").GetInt32());
        Assert.Equal($"{ThuHai.AddDays(8):yyyy-MM-dd}", banSua.GetProperty("ap_dung_tu").GetString());
        Assert.Equal([2], banSua.GetProperty("lich_tap").EnumerateArray().Select(t => t.GetProperty("tuan").GetInt32()));
        var sau = CacDong(id).Where(d => d.loai_nhiem_vu == LoaiNhiemVu.buoi_tap).OrderBy(d => d.tuan).ToList();
        Assert.Equal([tuanMot.Id], sau.Where(d => d.tuan == 1).Select(d => d.Id));
        Assert.Null(sau[0].hieu_luc_den);
        // Tuần 2 vắng mặt trong bản gửi nên không còn buổi tập từ ngày mai.
        Assert.Equal(ThuHai.AddDays(7), Assert.Single(sau, d => d.tuan == 2).hieu_luc_den);
    }

    [Fact]
    public async Task Sua_mot_tuan_khong_doi_dong_cua_tuan_khac_va_bo_theo_doi_thi_dong_dong()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var truoc = CacDong(id);
        var body = BodySua();
        body["lich_tap"] = new object[]
        {
            new { tuan = 1, buoi = new[] { Buoi("Upper A") } },
            new { tuan = 2, buoi = new[] { Buoi("Upper B mới") } },
        };
        body["can_nang_moi_tuan"] = null;
        body["anh_moi_may_tuan"] = 4;

        await SuaDuoc(_pt, id, body);

        var daDong = truoc.Where(d => CacDong(id).Single(s => s.Id == d.Id).hieu_luc_den != null)
            .Select(d => (d.loai_nhiem_vu, d.tuan)).Order().ToList();
        Assert.Equal(
            [(LoaiNhiemVu.buoi_tap, 2), (LoaiNhiemVu.can_nang, null), (LoaiNhiemVu.anh_co_the, null)],
            daDong.OrderBy(d => d.loai_nhiem_vu == LoaiNhiemVu.buoi_tap ? 0 : d.loai_nhiem_vu == LoaiNhiemVu.can_nang ? 1 : 2));
        var banSua = await BanSua(_pt, id);
        Assert.Equal(JsonValueKind.Null, banSua.GetProperty("can_nang_moi_tuan").ValueKind);
        Assert.Equal(4, banSua.GetProperty("anh_moi_may_tuan").GetInt32());
        Assert.Equal("Upper B mới", banSua.GetProperty("lich_tap")[1].GetProperty("buoi")[0].GetProperty("ten").GetString());
    }

    [Fact]
    public async Task Sua_hai_lan_trong_ngay_thi_ngay_mai_theo_lan_sau()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        await SuaDuoc(_pt, id, BodySua("09:00"));
        await SuaDuoc(_pt, id, BodySua("10:00"), GioVietNam(ThuHai.AddDays(1), 9));

        Assert.Equal("07:00", Chu(await BuaAnNgay(_hocVien, id, ThuHai.AddDays(1)), "gio"));
        Assert.Equal("10:00", Chu(await BuaAnNgay(_hocVien, id, ThuHai.AddDays(2)), "gio"));
        Assert.Equal("10:00", (await BanSua(_pt, id)).GetProperty("bua_an")[0].GetProperty("gio").GetString());
    }

    private thong_bao[] ThongBaoSua(Guid nguoiNhan) =>
        ThongBao(nguoiNhan).Where(t => t.tieu_de!.EndsWith("vừa được cập nhật")).ToArray();

    [Fact]
    public async Task Bao_nguoi_dang_tham_gia_mot_lan_moi_ngay_khong_bao_nguoi_chua_nhan_loi()
    {
        var body = Body(_hocVien, _hocVien2);
        body["ngay_bat_dau"] = ThuHai.ToString("yyyy-MM-dd");
        var id = (await Tao(_pt, body)).GetProperty("id").GetGuid();
        await TraLoi(_hocVien, id, "tham-gia");

        await SuaDuoc(_pt, id, BodySua("09:00"));
        await SuaDuoc(_pt, id, BodySua("10:00"), GioVietNam(ThuHai.AddDays(1), 23));

        var thongBao = Assert.Single(ThongBaoSua(_hocVien));
        Assert.Equal(LoaiThongBao.cap_nhat_lo_trinh, thongBao.loai_thong_bao);
        Assert.Equal(id, thongBao.doi_tuong_id);
        Assert.Empty(ThongBaoSua(_hocVien2));
        Assert.Empty(ThongBaoSua(_pt));

        await SuaDuoc(_pt, id, BodySua("11:00"), GioVietNam(ThuHai.AddDays(2), 0, 30));
        Assert.Equal(2, ThongBaoSua(_hocVien).Length);
    }

    [Fact]
    public async Task Chi_doi_ten_thi_bao_lich_giu_nguyen_va_khong_nuot_thong_bao_doi_lich()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        await SuaDuoc(_pt, id, BodySua("09:00"));
        var chiTen = BodySua("09:00");
        chiTen["ten_lo_trinh"] = "Tên khác hẳn";

        await SuaDuoc(_pt, id, chiTen, GioVietNam(ThuHai.AddDays(1), 9));

        Assert.Equal(2, ThongBaoSua(_hocVien).Length);
        Assert.Contains(ThongBaoSua(_hocVien), t => t.noi_dung == "Thông tin lộ trình đã thay đổi, lịch giữ nguyên.");
        Assert.Contains(ThongBaoSua(_hocVien), t => t.noi_dung == "Lịch mới áp dụng từ ngày mai.");
    }

    [Fact]
    public async Task Nguoi_tu_tao_sua_duoc_va_khong_tu_nhan_thong_bao()
    {
        var id = await TaoTuThuHai(_hocVien, _hocVien);

        await SuaDuoc(_hocVien, id, BodySua("09:00"));

        Assert.Equal("09:00", Chu(await BuaAnNgay(_hocVien, id, ThuHai.AddDays(2)), "gio"));
        Assert.Empty(ThongBaoSua(_hocVien));
    }

    private static Dictionary<string, object?> BodySuaCoAnh(Guid? anhMon, Guid? anhBia)
    {
        var body = BodySua();
        body["bua_an"] = new[] { new { ten = "Bữa sáng", gio = "07:00", anh_tep_tin_id = anhMon } };
        body["anh_bia_tep_tin_id"] = anhBia;
        return body;
    }

    [Fact]
    public async Task Anh_moi_va_anh_bia_duoc_gan_vao_lo_trinh_anh_cu_van_con()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var anhCu = TaoTep(_pt);
        var anhMoi = TaoTep(_pt);
        var anhBia = TaoTep(_pt);
        await SuaDuoc(_pt, id, BodySuaCoAnh(anhCu, null));

        await SuaDuoc(_pt, id, BodySuaCoAnh(anhMoi, anhBia));
        await SuaDuoc(_pt, id, BodySuaCoAnh(anhMoi, anhBia));

        foreach (var anh in new[] { anhCu, anhMoi, anhBia })
        {
            var tep = Bang<tep_tin>().Find(anh)!;
            Assert.Equal((LoaiDoiTuongTepTin.lo_trinh, id), (tep.loai_doi_tuong!.Value, tep.doi_tuong_id!.Value));
        }

        var banSua = await BanSua(_pt, id);
        Assert.Equal(anhBia, banSua.GetProperty("anh_bia_tep_tin_id").GetGuid());
        Assert.StartsWith("https://fake.test/get/", banSua.GetProperty("anh_bia_url").GetString());
        Assert.Equal(anhMoi, banSua.GetProperty("bua_an")[0].GetProperty("anh_tep_tin_id").GetGuid());

        await SuaDuoc(_pt, id, BodySuaCoAnh(anhMoi, null));
        Assert.Equal(JsonValueKind.Null, (await BanSua(_pt, id)).GetProperty("anh_bia_tep_tin_id").ValueKind);
    }

    [Fact]
    public async Task Anh_bia_hien_o_the_va_chi_tiet_cho_thanh_vien_nguoi_duoc_moi_va_nguoi_quan_ly()
    {
        var body = Body(_hocVien, _hocVien2);
        body["ngay_bat_dau"] = ThuHai.ToString("yyyy-MM-dd");
        var id = (await Tao(_pt, body)).GetProperty("id").GetGuid();
        await TraLoi(_hocVien, id, "tham-gia");
        var anhBia = TaoTep(_pt);
        await SuaDuoc(_pt, id, BodySuaCoAnh(null, anhBia));

        Lay<DongHoThu>().CoDinh = null;
        var theThanhVien = (await Doc(_hocVien, "/cua-toi")).GetProperty("dang_thuc_hien")[0];
        Assert.StartsWith("https://fake.test/get/", theThanhVien.GetProperty("anh_bia_url").GetString());
        var theLoiMoi = (await Doc(_hocVien2, "/cua-toi")).GetProperty("loi_moi")[0];
        Assert.StartsWith("https://fake.test/get/", theLoiMoi.GetProperty("anh_bia_url").GetString());
        Assert.StartsWith(
            "https://fake.test/get/", (await Doc(_hocVien, $"/{id}")).GetProperty("anh_bia_url").GetString());
        Assert.StartsWith(
            "https://fake.test/get/", (await Doc(_pt, $"/{id}")).GetProperty("anh_bia_url").GetString());
    }

    [Fact]
    public async Task Lo_trinh_khong_co_anh_bia_thi_anh_bia_url_la_null()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        Lay<DongHoThu>().CoDinh = null;
        var the = (await Doc(_hocVien, "/cua-toi")).GetProperty("dang_thuc_hien")[0];
        Assert.Equal(JsonValueKind.Null, the.GetProperty("anh_bia_url").ValueKind);
        Assert.Equal(JsonValueKind.Null, (await Doc(_hocVien, $"/{id}")).GetProperty("anh_bia_url").ValueKind);
    }

    [Fact]
    public async Task Anh_cua_nguoi_khac_thi_400_va_giu_nguyen_lo_trinh()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        var response = await SuaLoTrinh(_pt, id, BodySuaCoAnh(TaoTep(_pt), TaoTep(_hocVien)));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.All(CacDong(id), d => Assert.Null(d.hieu_luc_den));
        Assert.Equal(1, Bang<lo_trinh>().Find(id)!.phien_ban);
    }

    [Fact]
    public async Task Ghi_ban_sua_loi_thi_go_anh_vua_gan_va_khong_bao()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var anh = TaoTep(_pt);
        Lay<GiaLapSuCo>().LoiKhiSuaLoTrinh = true;

        var response = await SuaLoTrinh(_pt, id, BodySuaCoAnh(anh, null));

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Equal(TrangThaiTepTin.da_tai_len, Bang<tep_tin>().Find(anh)!.trang_thai);
        Assert.Empty(ThongBaoSua(_hocVien));
    }

    [Fact]
    public async Task Luu_tu_form_cu_thi_409_va_giu_ban_moi_hon()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var formCu = BodySua("11:00");
        formCu["phien_ban"] = (await BanSua(_pt, id)).GetProperty("phien_ban").GetInt32();
        await SuaDuoc(_pt, id, BodySua("09:00"));

        var response = await SuaLoTrinh(_pt, id, formCu);

        Assert.Equal(HttpStatusCode.Conflict, response.StatusCode);
        Assert.Equal("09:00", (await BanSua(_pt, id)).GetProperty("bua_an")[0].GetProperty("gio").GetString());
        Assert.Equal(2, (await BanSua(_pt, id)).GetProperty("phien_ban").GetInt32());
    }

    [Fact]
    public async Task Khong_gui_phien_ban_thi_400()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        var response = await GuiLuc(_pt, SangThuBa, c => c.PutAsJsonAsync($"{LoTrinh}/{id}", BodySua("09:00")));

        Assert.Equal((HttpStatusCode.BadRequest, "VALIDATION_FAILED"), await Loi(response));
    }

    private (TrangThaiTepTin, Guid?) TrangThaiTep(Guid id) =>
        (Bang<tep_tin>().Find(id)!.trang_thai, Bang<tep_tin>().Find(id)!.doi_tuong_id);

    [Fact]
    public async Task Lan_sua_thua_chi_go_anh_cua_no_khong_dung_toi_anh_cua_lan_sua_thang()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var anhChung = TaoTep(_pt);
        var anhRiengCuaThua = TaoTep(_pt);
        var anhCuaThang = TaoTep(_pt);
        Lay<DongHoThu>().CoDinh = null;
        var mayKhac = Client(_pt);
        // Lần sửa thắng chen vào sau khi lần thua đã gắn ảnh và trước khi nó ghi.
        Lay<GiaLapSuCo>().SuaLoTrinhChenNgang = async () =>
        {
            var thang = await mayKhac.PutAsJsonAsync(
                $"{LoTrinh}/{id}", KemPhienBan(id, BodySuaCoAnh(anhChung, anhCuaThang)));
            Assert.Equal(HttpStatusCode.NoContent, thang.StatusCode);
        };

        var thua = await SuaLoTrinh(_pt, id, BodySuaCoAnh(anhChung, anhRiengCuaThua));

        Assert.Equal(HttpStatusCode.Conflict, thua.StatusCode);
        Assert.Equal((TrangThaiTepTin.da_lien_ket, (Guid?)id), TrangThaiTep(anhCuaThang));
        Assert.Equal((TrangThaiTepTin.da_lien_ket, (Guid?)id), TrangThaiTep(anhChung));
        Assert.Equal((TrangThaiTepTin.da_tai_len, (Guid?)null), TrangThaiTep(anhRiengCuaThua));
    }

    [Fact]
    public async Task Gan_anh_loi_giua_chung_thi_go_anh_da_gan_va_giu_nguyen_lo_trinh()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var anhMon = TaoTep(_pt);
        var anhBia = TaoTep(_pt);
        Lay<GiaLapSuCo>().LoiKhiGanTep = anhBia;

        var response = await SuaLoTrinh(_pt, id, BodySuaCoAnh(anhMon, anhBia));

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Equal((TrangThaiTepTin.da_tai_len, (Guid?)null), TrangThaiTep(anhMon));
        Assert.Equal(1, Bang<lo_trinh>().Find(id)!.phien_ban);
    }

    [Fact]
    public async Task Ghi_xong_roi_moi_loi_thi_khong_go_anh_dang_dung()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var anhMon = TaoTep(_pt);
        var anhBia = TaoTep(_pt);
        Lay<GiaLapSuCo>().LoiSauKhiGhiSuaLoTrinh = true;

        var response = await SuaLoTrinh(_pt, id, BodySuaCoAnh(anhMon, anhBia));

        Assert.Equal(HttpStatusCode.InternalServerError, response.StatusCode);
        Assert.Equal((TrangThaiTepTin.da_lien_ket, (Guid?)id), TrangThaiTep(anhMon));
        Assert.Equal((TrangThaiTepTin.da_lien_ket, (Guid?)id), TrangThaiTep(anhBia));
    }
}

