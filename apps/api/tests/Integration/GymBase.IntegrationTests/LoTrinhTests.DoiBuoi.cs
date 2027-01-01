using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.IntegrationTests;

/// <summary>PT dời một buổi tập sang ngày và giờ khác: từ ngày mai, trong lộ trình, mỗi ngày một buổi, giờ hợp lệ.</summary>
public sealed partial class LoTrinhTests
{
    private static string Ngay(DateOnly ngay) => ngay.ToString("yyyy-MM-dd");

    private Task<HttpResponseMessage> DoiBuoi(
        Guid nguoi, Guid loTrinhId, Guid dongId, int phienBan, DateOnly ngay, string gio, DateTimeOffset? bayGio = null, bool hoanTac = false,
        int? thoiLuong = null) =>
        GuiLuc(
            nguoi,
            bayGio ?? SangThuHai,
            c => c.PostAsJsonAsync(
                $"{LoTrinh}/{loTrinhId}/buoi-tap/{dongId}/doi",
                new { ngay = Ngay(ngay), gio, phien_ban = phienBan, hoan_tac = hoanTac, thoi_luong_phut = thoiLuong }));

    /// <summary>Buổi tuần 2 (Thứ Hai tuần sau) của lộ trình mẫu: dời được vì sau hôm nay.</summary>
    private async Task<(Guid Id, Guid Dong, int PhienBan)> BuoiTuan2()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var buoi = await BuoiLichTap(_pt, ThuHai.AddDays(7));
        return (id, buoi.GetProperty("dong_id").GetGuid(), buoi.GetProperty("phien_ban").GetInt32());
    }

    private async Task AssertBuoiKhongDoi(Guid id, DateOnly ngayCu)
    {
        Assert.Equal(1, Bang<lo_trinh>().Find(id)!.phien_ban);
        Assert.Equal(
            [Ngay(ThuHai), Ngay(ngayCu)],
            (await LichTap(_pt, ThuHai, ThuHai.AddDays(27))).Select(b => Chu(b, "ngay")));
    }

    [Fact]
    public async Task Doi_buoi_sang_ngay_gio_hop_le_thi_lich_va_ke_hoach_doi_con_hom_nay_va_noi_dung_giu_nguyen()
    {
        var (id, dong, phienBan) = await BuoiTuan2();
        var truoc = Bang<lich_nhiem_vu>().Find(dong)!;

        var response = await DoiBuoi(_pt, id, dong, phienBan, ThuHai.AddDays(3), "19:00");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var daDoi = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Equal(2, daDoi.GetProperty("phien_ban").GetInt32());
        var buoi = await LichTap(_pt, ThuHai, ThuHai.AddDays(13));
        Assert.Equal([Ngay(ThuHai), Ngay(ThuHai.AddDays(3))], buoi.Select(b => Chu(b, "ngay")));
        var moi = buoi[1];
        Assert.Equal(daDoi.GetProperty("dong_id").GetGuid(), moi.GetProperty("dong_id").GetGuid());
        Assert.Equal(("19:00", "20:00", "Upper B", "Ngực"), (Chu(moi, "gio_bat_dau"), Chu(moi, "gio_ket_thuc"), Chu(moi, "ten_buoi"), Chu(moi, "nhom_co")));
        Assert.Equal(2, moi.GetProperty("phien_ban").GetInt32());
        var dongMoi = Bang<lich_nhiem_vu>().Find(daDoi.GetProperty("dong_id").GetGuid())!;
        Assert.Equal(truoc.chi_tiet, dongMoi.chi_tiet);
        Assert.Equal(ThuHai.AddDays(1), dongMoi.hieu_luc_tu);
        Assert.Equal(ThuHai, Bang<lich_nhiem_vu>().Find(dong)!.hieu_luc_den);
        // Buổi hôm nay không đổi.
        Assert.Null(CacDong(id).Single(d => d.loai_nhiem_vu == LoaiNhiemVu.buoi_tap && d.tuan == 1 && d.hieu_luc_tu == ThuHai).hieu_luc_den);
    }

    [Fact]
    public async Task Doi_chi_thoi_luong_thi_giu_ngay_gio_va_noi_dung_con_lai()
    {
        var (id, dong, phienBan) = await BuoiTuan2();

        var response = await DoiBuoi(_pt, id, dong, phienBan, ThuHai.AddDays(7), "18:00", thoiLuong: 90);
        var cu = await BuoiLichTap(_pt, ThuHai.AddDays(7));

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal(("18:00", "19:30", "Upper B", "Ngực"), (Chu(cu, "gio_bat_dau"), Chu(cu, "gio_ket_thuc"), Chu(cu, "ten_buoi"), Chu(cu, "nhom_co")));
        Assert.Equal(90, cu.GetProperty("thoi_luong_phut").GetInt32());
        Assert.NotEmpty(cu.GetProperty("bai_tap").EnumerateArray());
    }

    [Theory]
    [InlineData(0)]
    [InlineData(601)]
    [InlineData(400)] // 18:00 cộng 400 phút vượt 24:00.
    public async Task Doi_thoi_luong_khong_hop_le_thi_400_va_khong_doi_du_lieu(int thoiLuong)
    {
        var (id, dong, phienBan) = await BuoiTuan2();

        var response = await DoiBuoi(_pt, id, dong, phienBan, ThuHai.AddDays(7), "18:00", thoiLuong: thoiLuong);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        await AssertBuoiKhongDoi(id, ThuHai.AddDays(7));
    }

    [Fact]
    public async Task Doi_buoi_sang_tuan_khac_cua_lo_trinh_thi_dung_tuan_va_dung_thu()
    {
        var (id, dong, phienBan) = await BuoiTuan2();

        var response = await DoiBuoi(_pt, id, dong, phienBan, ThuHai.AddDays(17), "07:15");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var moi = Bang<lich_nhiem_vu>().Find((await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("dong_id").GetGuid())!;
        Assert.Equal(3, moi.tuan);
        Assert.Equal([4], moi.cac_thu_trong_tuan);
        var buoi = Assert.Single(await LichTap(_pt, ThuHai.AddDays(17), ThuHai.AddDays(17)));
        Assert.Equal("07:15", Chu(buoi, "gio_bat_dau"));
    }

    [Fact]
    public async Task Hoan_tac_la_mot_lan_doi_nguoc_dua_buoi_ve_cho_cu()
    {
        var (id, dong, phienBan) = await BuoiTuan2();
        var daDoi = await (await DoiBuoi(_pt, id, dong, phienBan, ThuHai.AddDays(3), "19:00")).Content.ReadFromJsonAsync<JsonElement>();

        var hoanTac = await DoiBuoi(
            _pt, id, daDoi.GetProperty("dong_id").GetGuid(), daDoi.GetProperty("phien_ban").GetInt32(), ThuHai.AddDays(7), "17:30",
            hoanTac: true);

        Assert.Equal(HttpStatusCode.OK, hoanTac.StatusCode);
        var buoi = await LichTap(_pt, ThuHai, ThuHai.AddDays(13));
        Assert.Equal([Ngay(ThuHai), Ngay(ThuHai.AddDays(7))], buoi.Select(b => Chu(b, "ngay")));
        Assert.Equal(("17:30", "Upper B"), (Chu(buoi[1], "gio_bat_dau"), Chu(buoi[1], "ten_buoi")));
    }

    [Fact]
    public async Task Hoan_tac_buoi_co_phut_le_dua_ve_dung_gio_cu_con_doi_thuong_ve_gio_le_thi_van_bi_chan()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var dong = CacDong(id).Single(d => d.loai_nhiem_vu == LoaiNhiemVu.buoi_tap && d.tuan == 2);
        dong.gio_du_kien = new TimeOnly(17, 20);
        Bang<lich_nhiem_vu>().TryReplace(dong);
        var daDoi = await (await DoiBuoi(_pt, id, dong.Id, 1, ThuHai.AddDays(3), "19:00")).Content.ReadFromJsonAsync<JsonElement>();
        var dongMoi = daDoi.GetProperty("dong_id").GetGuid();

        // Dời thường về giờ lẻ thì bị chặn; hoàn tác thì được.
        Assert.Equal(HttpStatusCode.BadRequest, (await DoiBuoi(_pt, id, dongMoi, 2, ThuHai.AddDays(7), "17:20")).StatusCode);
        // Hoàn tác vẫn không cho buổi vượt 24:00.
        var muon = await DoiBuoi(_pt, id, dongMoi, 2, ThuHai.AddDays(7), "23:30", hoanTac: true);
        Assert.Equal(HttpStatusCode.BadRequest, muon.StatusCode);
        var hoanTac = await DoiBuoi(_pt, id, dongMoi, 2, ThuHai.AddDays(7), "17:20", hoanTac: true);

        Assert.Equal(HttpStatusCode.OK, hoanTac.StatusCode);
        Assert.Equal("17:20", Chu(await BuoiLichTap(_pt, ThuHai.AddDays(7)), "gio_bat_dau"));
    }

    [Fact]
    public async Task Doi_buoi_lap_lai_nhieu_ngay_thi_tu_choi_de_khong_mat_cac_ngay_con_lai()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var dong = CacDong(id).Single(d => d.loai_nhiem_vu == LoaiNhiemVu.buoi_tap && d.tuan == 2);
        dong.cac_thu_trong_tuan = [1, 3];
        Bang<lich_nhiem_vu>().TryReplace(dong);

        var response = await DoiBuoi(_pt, id, dong.Id, 1, ThuHai.AddDays(3), "19:00");

        Assert.Equal("SCHEDULE_DATE_INVALID", (await Loi(response)).Item2);
        Assert.Null(Bang<lich_nhiem_vu>().Find(dong.Id)!.hieu_luc_den);
    }

    [Fact]
    public async Task Doi_buoi_hom_nay_hoac_sang_hom_nay_hoac_qua_khu_thi_tu_choi_va_khong_doi_du_lieu()
    {
        var (id, dong, phienBan) = await BuoiTuan2();
        var homNay = await BuoiLichTap(_pt, ThuHai);

        Assert.Equal("SCHEDULE_DATE_INVALID", (await Loi(await DoiBuoi(_pt, id, dong, phienBan, ThuHai, "19:00"))).Item2);
        Assert.Equal("SCHEDULE_DATE_INVALID", (await Loi(await DoiBuoi(_pt, id, dong, phienBan, ThuHai.AddDays(-3), "19:00"))).Item2);
        Assert.False((await DoiBuoi(_pt, id, homNay.GetProperty("dong_id").GetGuid(), phienBan, ThuHai.AddDays(3), "19:00")).IsSuccessStatusCode);

        await AssertBuoiKhongDoi(id, ThuHai.AddDays(7));
    }

    [Fact]
    public async Task Doi_buoi_ra_ngoai_khoang_ngay_lo_trinh_hoac_vao_ngay_cuoi_thi_tu_choi()
    {
        var (id, dong, phienBan) = await BuoiTuan2();
        // Lộ trình mẫu 4 tuần: ngày cuối là Chủ Nhật tuần 4.
        var ngayCuoi = ThuHai.AddDays(27);

        Assert.Equal("SCHEDULE_DATE_INVALID", (await Loi(await DoiBuoi(_pt, id, dong, phienBan, ngayCuoi.AddDays(1), "19:00"))).Item2);
        Assert.Equal("SCHEDULE_DATE_INVALID", (await Loi(await DoiBuoi(_pt, id, dong, phienBan, ngayCuoi, "19:00"))).Item2);

        await AssertBuoiKhongDoi(id, ThuHai.AddDays(7));
    }

    [Fact]
    public async Task Doi_buoi_dang_o_ngay_cuoi_thi_tu_choi()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var dong = CacDong(id).Single(d => d.loai_nhiem_vu == LoaiNhiemVu.buoi_tap && d.tuan == 2);
        dong.tuan = 4;
        dong.cac_thu_trong_tuan = [7];
        Bang<lich_nhiem_vu>().TryReplace(dong);

        var response = await DoiBuoi(_pt, id, dong.Id, 1, ThuHai.AddDays(3), "19:00");

        Assert.Equal("SCHEDULE_DATE_INVALID", (await Loi(response)).Item2);
        Assert.Null(Bang<lich_nhiem_vu>().Find(dong.Id)!.hieu_luc_den);
    }

    [Fact]
    public async Task Doi_buoi_vao_ngay_da_co_buoi_cua_cung_lo_trinh_thi_tu_choi_con_cung_ngay_khac_gio_thi_duoc()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var homTruoc = GioVietNam(ThuHai.AddDays(-1), 8);
        var buoi = await LichTap(_pt, ThuHai, ThuHai.AddDays(13), homTruoc);
        var dong = buoi[1].GetProperty("dong_id").GetGuid();

        var trung = await DoiBuoi(_pt, id, dong, 1, ThuHai, "19:00", homTruoc);

        Assert.Equal("SCHEDULE_DAY_TAKEN", (await Loi(trung)).Item2);
        Assert.Equal(1, Bang<lo_trinh>().Find(id)!.phien_ban);
        var cungNgay = await DoiBuoi(_pt, id, dong, 1, ThuHai.AddDays(7), "19:00", homTruoc);
        Assert.Equal(HttpStatusCode.OK, cungNgay.StatusCode);
        Assert.Equal("19:00", Chu(Assert.Single(await LichTap(_pt, ThuHai.AddDays(7), ThuHai.AddDays(7))), "gio_bat_dau"));
    }

    [Theory]
    [InlineData("17:20")]
    [InlineData("04:45")]
    [InlineData("04:00")]
    [InlineData("23:30")]
    [InlineData("7h")]
    [InlineData("")]
    public async Task Doi_buoi_sang_gio_khong_hop_le_thi_400_va_khong_doi_du_lieu(string gio)
    {
        var (id, dong, phienBan) = await BuoiTuan2();

        var response = await DoiBuoi(_pt, id, dong, phienBan, ThuHai.AddDays(3), gio);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        await AssertBuoiKhongDoi(id, ThuHai.AddDays(7));
    }

    [Fact]
    public async Task Doi_buoi_ket_thuc_dung_24_gio_thi_duoc_va_buoi_cu_co_phut_le_van_hien_gio_cu()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var dong = CacDong(id).Single(d => d.loai_nhiem_vu == LoaiNhiemVu.buoi_tap && d.tuan == 2);
        dong.gio_du_kien = new TimeOnly(17, 20);
        Bang<lich_nhiem_vu>().TryReplace(dong);
        Assert.Equal("17:20", Chu(await BuoiLichTap(_pt, ThuHai.AddDays(7)), "gio_bat_dau"));

        var response = await DoiBuoi(_pt, id, dong.Id, 1, ThuHai.AddDays(3), "23:00");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("24:00", Chu(await BuoiLichTap(_pt, ThuHai.AddDays(3)), "gio_ket_thuc"));
    }

    [Fact]
    public async Task Doi_buoi_lech_phien_ban_thi_409_lo_trinh_dong_thi_422_PT_khac_thi_403_va_khong_doi_du_lieu()
    {
        var (id, dong, phienBan) = await BuoiTuan2();

        Assert.Equal(HttpStatusCode.Conflict, (await DoiBuoi(_pt, id, dong, 5, ThuHai.AddDays(3), "19:00")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await DoiBuoi(_hocVien, id, dong, phienBan, ThuHai.AddDays(3), "19:00")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await DoiBuoi(_pt, id, Guid.NewGuid(), phienBan, ThuHai.AddDays(3), "19:00")).StatusCode);
        await AssertBuoiKhongDoi(id, ThuHai.AddDays(7));

        var loTrinh = Bang<lo_trinh>().Find(id)!;
        loTrinh.trang_thai = TrangThaiLoTrinh.hoan_thanh;
        Bang<lo_trinh>().TryReplace(loTrinh);
        Assert.Equal("ROADMAP_CLOSED", (await Loi(await DoiBuoi(_pt, id, dong, phienBan, ThuHai.AddDays(3), "19:00"))).Item2);
    }

    [Fact]
    public async Task Doi_buoi_bao_hoc_vien_mot_thong_bao_moi_ngay()
    {
        var body = Body(_hocVien);
        body["ngay_bat_dau"] = Ngay(ThuHai);
        var id = (await Tao(_pt, body)).GetProperty("id").GetGuid();
        await TraLoi(_hocVien, id, "tham-gia");
        var homTruoc = GioVietNam(ThuHai.AddDays(-1), 8);
        var dong = (await LichTap(_pt, ThuHai, ThuHai.AddDays(13), homTruoc))[1].GetProperty("dong_id").GetGuid();

        var daDoi = await (await DoiBuoi(_pt, id, dong, 1, ThuHai.AddDays(3), "19:00", homTruoc)).Content.ReadFromJsonAsync<JsonElement>();
        await DoiBuoi(_pt, id, daDoi.GetProperty("dong_id").GetGuid(), 2, ThuHai.AddDays(4), "19:00", homTruoc);

        Assert.Single(ThongBaoSua(_hocVien));
        Assert.Empty(ThongBaoSua(_pt));
    }

    [Fact]
    public async Task Doi_buoi_hom_nay_bao_dung_cau_cua_thao_tac_doi()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var homNay = CacDong(id).Single(d => d.loai_nhiem_vu == LoaiNhiemVu.buoi_tap && d.tuan == 1 && d.hieu_luc_tu == ThuHai);

        var response = await DoiBuoi(_pt, id, homNay.Id, 1, ThuHai.AddDays(3), "18:00");

        Assert.Equal(HttpStatusCode.UnprocessableEntity, response.StatusCode);
        Assert.Equal(
            "Chỉ dời được buổi tập từ ngày mai trở đi.", Chu(await response.Content.ReadFromJsonAsync<JsonElement>(), "detail"));
    }
}
