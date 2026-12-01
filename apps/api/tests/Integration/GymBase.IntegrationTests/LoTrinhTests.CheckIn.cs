using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;

namespace GymBase.IntegrationTests;

/// <summary>Gửi, sửa và xem check-in bữa ăn, buổi tập.</summary>
public sealed partial class LoTrinhTests
{
    private const string CheckIn = "/api/v1/mob/check-in";

    private async Task<HttpResponseMessage> GuiLuc(Guid nguoi, DateTimeOffset bayGio, Func<HttpClient, Task<HttpResponseMessage>> goi)
    {
        Lay<DongHoThu>().CoDinh = null;
        var client = Client(nguoi);
        Lay<DongHoThu>().CoDinh = bayGio;
        return await goi(client);
    }

    private static object NoiDung(
        Guid dong, string ketQua, string? ghiChu = null, Guid[]? anh = null, Guid[]? baiTapXong = null) => new
        {
            lich_nhiem_vu_id = dong,
            ket_qua = ketQua,
            ghi_chu = ghiChu,
            anh_tep_tin_ids = anh ?? [],
            bai_tap_xong_ids = baiTapXong ?? [],
        };

    private Task<HttpResponseMessage> Gui(Guid nguoi, Guid loTrinhId, object body, DateTimeOffset bayGio) =>
        GuiLuc(nguoi, bayGio, c => c.PostAsJsonAsync($"{LoTrinh}/{loTrinhId}/check-in", body));

    private Task<HttpResponseMessage> Sua(Guid nguoi, Guid checkInId, object body, DateTimeOffset bayGio) =>
        GuiLuc(nguoi, bayGio, c => c.PutAsJsonAsync($"{CheckIn}/{checkInId}", body));

    private async Task<Guid> GuiDuoc(Guid nguoi, Guid loTrinhId, object body, DateTimeOffset bayGio)
    {
        var response = await Gui(nguoi, loTrinhId, body, bayGio);
        Assert.True(response.StatusCode == HttpStatusCode.Created, await response.Content.ReadAsStringAsync());
        Assert.NotNull(response.Headers.Location);
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    private async Task<JsonElement> XemCheckIn(Guid nguoi, Guid checkInId)
    {
        Lay<DongHoThu>().CoDinh = null;
        return await Client(nguoi).GetFromJsonAsync<JsonElement>($"{CheckIn}/{checkInId}");
    }

    private static async Task<(HttpStatusCode, string?)> Loi(HttpResponseMessage response)
    {
        var json = await response.Content.ReadFromJsonAsync<JsonElement>();
        return (response.StatusCode, json.TryGetProperty("code", out var code) ? code.GetString() : null);
    }

    private Guid Dong(Guid loTrinhId, LoaiNhiemVu loai) =>
        Bang<lich_nhiem_vu>().All().First(d => d.lo_trinh_id == loTrinhId && d.loai_nhiem_vu == loai
            && (d.tuan == null || d.tuan == 1)).Id;

    private Guid TaoAnhCheckIn(Guid chu)
    {
        var id = TaoTep(chu);
        var tep = Bang<tep_tin>().Find(id)!;
        tep.muc_dich = "check_in";
        Bang<tep_tin>().TryReplace(tep);
        return id;
    }

    private void Duyet(Guid checkInId, TrangThaiNhatKy trangThai)
    {
        var nhatKy = Bang<nhat_ky_hoat_dong>().Find(checkInId)!;
        nhatKy.trang_thai = trangThai;
        nhatKy.nguoi_danh_gia_id = _pt;
        nhatKy.nhan_xet = "Ổn nhé";
        nhatKy.ngay_danh_gia = DateTime.UtcNow;
        Bang<nhat_ky_hoat_dong>().TryReplace(nhatKy);
    }

    [Fact]
    public async Task Gui_check_in_trong_khung_thi_cho_duyet_va_xem_lai_duoc()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var anh = TaoAnhCheckIn(_hocVien);

        var checkInId = await GuiDuoc(
            _hocVien, id, NoiDung(Dong(id, LoaiNhiemVu.bua_an), "da_an", " Đủ ", [anh]), GioVietNam(ThuHai, 6, 45));

        var xem = await XemCheckIn(_hocVien, checkInId);
        Assert.Equal("bua_an", Chu(xem, "loai"));
        Assert.Equal("cho_kiem_tra", Chu(xem, "trang_thai"));
        Assert.Equal("da_an", Chu(xem, "ket_qua"));
        Assert.Equal("Đủ", Chu(xem, "ghi_chu"));
        Assert.Equal(1, xem.GetProperty("phien_ban").GetInt32());
        Assert.Equal(ThuHai.ToString("yyyy-MM-dd"), Chu(xem, "ngay"));
        Assert.True(xem.GetProperty("sua_duoc").GetBoolean());
        Assert.Equal(JsonValueKind.Null, xem.GetProperty("danh_gia").ValueKind);
        var tep = Assert.Single(xem.GetProperty("anh").EnumerateArray().ToList());
        Assert.Equal(anh, tep.GetProperty("tep_tin_id").GetGuid());
        Assert.StartsWith("https://fake.test/get/", Chu(tep, "url"));
        var keHoach = xem.GetProperty("ke_hoach");
        Assert.Equal("Bữa sáng", Chu(keHoach, "tieu_de"));
        Assert.Equal("07:00", Chu(keHoach, "gio"));
        Assert.Equal("Yến mạch", Chu(keHoach, "mo_ta"));
        Assert.Equal(550, keHoach.GetProperty("kcal").GetInt32());
        var nhiemVu = await NhiemVuTheoLoai(_hocVien, id, GioVietNam(ThuHai, 8));
        Assert.Equal("da_gui", Chu(nhiemVu["bua_an"], "trang_thai"));
        Assert.Equal(checkInId, nhiemVu["bua_an"].GetProperty("check_in_id").GetGuid());
    }

    [Theory]
    [InlineData(0, 6, 44)]
    [InlineData(0, 17, 31)]
    [InlineData(1, 6, 0)]
    public async Task Ngoai_khung_thi_khong_gui_duoc_lan_dau(int sauNgay, int gio, int phut)
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        var response = await Gui(
            _hocVien, id, NoiDung(Dong(id, LoaiNhiemVu.bua_an), "da_an"), GioVietNam(ThuHai.AddDays(sauNgay), gio, phut));

        Assert.Equal((HttpStatusCode.UnprocessableEntity, "CHECK_IN_OUT_OF_WINDOW"), await Loi(response));
        Assert.Empty(Bang<nhat_ky_hoat_dong>().All());
    }

    [Fact]
    public async Task Gui_hai_lan_thi_409_va_chi_co_mot_ban()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var body = NoiDung(Dong(id, LoaiNhiemVu.bua_an), "da_an");
        await GuiDuoc(_hocVien, id, body, GioVietNam(ThuHai, 7));

        var lanHai = await Gui(_hocVien, id, body, GioVietNam(ThuHai, 7, 1));

        Assert.Equal((HttpStatusCode.Conflict, "DUPLICATE"), await Loi(lanHai));
        Assert.Single(Bang<nhat_ky_hoat_dong>().All());
    }

    [Fact]
    public async Task Chi_thanh_vien_dang_tham_gia_gui_duoc_va_lo_trinh_phai_con_chay()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var body = NoiDung(Dong(id, LoaiNhiemVu.bua_an), "da_an");

        Assert.Equal(HttpStatusCode.Forbidden, (await Gui(_pt, id, body, GioVietNam(ThuHai, 7))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await Gui(_hocVien2, id, body, GioVietNam(ThuHai, 7))).StatusCode);
        DoiTrangThaiLoTrinh(id, TrangThaiLoTrinh.hoan_thanh);
        Assert.Equal(
            (HttpStatusCode.UnprocessableEntity, "ROADMAP_CLOSED"),
            await Loi(await Gui(_hocVien, id, body, GioVietNam(ThuHai, 7))));
        Assert.Empty(Bang<nhat_ky_hoat_dong>().All());
    }

    [Fact]
    public async Task Nhiem_vu_khong_thuoc_lo_trinh_hoac_khong_check_in_duoc_thi_404()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var khac = await TaoTuThuHai(_pt, _hocVien);

        foreach (var dong in new[] { Dong(khac, LoaiNhiemVu.bua_an), Dong(id, LoaiNhiemVu.can_nang) })
        {
            var response = await Gui(_hocVien, id, NoiDung(dong, "da_an"), GioVietNam(ThuHai, 7));
            Assert.Equal(HttpStatusCode.NotFound, response.StatusCode);
        }
    }

    [Fact]
    public async Task Ket_qua_ghi_chu_anh_va_bai_tap_sai_thi_400()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var an = Dong(id, LoaiNhiemVu.bua_an);
        var tap = Dong(id, LoaiNhiemVu.buoi_tap);
        Guid[] Anh(int so) => Enumerable.Range(0, so).Select(_ => TaoAnhCheckIn(_hocVien)).ToArray();
        object[] anSai =
        [
            NoiDung(an, "da_tap"),
            NoiDung(an, "abc"),
            NoiDung(an, ""),
            NoiDung(an, "da_an", new string('a', 301)),
            NoiDung(an, "da_an", anh: Anh(4)),
            NoiDung(an, "da_an", anh: [TaoAnhCheckIn(_hocVien2)]),
            NoiDung(an, "da_an", anh: [TaoTep(_hocVien)]),
        ];
        object[] tapSai =
        [
            NoiDung(tap, "da_an"),
            NoiDung(tap, "da_tap", anh: Anh(2)),
            NoiDung(tap, "da_tap", baiTapXong: [Guid.CreateVersion7()]),
        ];

        foreach (var body in anSai)
        {
            Assert.Equal(HttpStatusCode.BadRequest, (await Gui(_hocVien, id, body, GioVietNam(ThuHai, 7))).StatusCode);
        }

        foreach (var body in tapSai)
        {
            Assert.Equal(HttpStatusCode.BadRequest, (await Gui(_hocVien, id, body, GioVietNam(ThuHai, 17, 30))).StatusCode);
        }

        Assert.Empty(Bang<nhat_ky_hoat_dong>().All());
    }

    private async Task<Guid> BaiTapDauTien(Guid loTrinhId)
    {
        Lay<DongHoThu>().CoDinh = null;
        var keHoach = await Doc(_hocVien, $"/{loTrinhId}/ke-hoach");
        return keHoach.GetProperty("lich_tap")[0].GetProperty("buoi")[0].GetProperty("bai_tap")[0].GetProperty("id").GetGuid();
    }

    [Fact]
    public async Task Check_in_buoi_tap_luu_bai_da_tick_va_nghi_tap_thi_bo_tick()
    {
        var id = await TaoTuThuHai(_pt, _hocVien, _hocVien2);
        var dong = Dong(id, LoaiNhiemVu.buoi_tap);
        var bai = await BaiTapDauTien(id);

        var daTap = await GuiDuoc(_hocVien, id, NoiDung(dong, "tap_mot_phan", baiTapXong: [bai]), GioVietNam(ThuHai, 18));
        var nghi = await GuiDuoc(_hocVien2, id, NoiDung(dong, "nghi_tap", baiTapXong: [bai]), GioVietNam(ThuHai, 18));

        var xem = await XemCheckIn(_hocVien, daTap);
        Assert.Equal("buoi_tap", Chu(xem, "loai"));
        Assert.Equal([bai], Guids(xem, "bai_tap_xong_ids"));
        var keHoach = xem.GetProperty("ke_hoach");
        Assert.Equal("Ngực", Chu(keHoach, "nhom_co"));
        Assert.Equal(["Đẩy ngực"], Chuoi(keHoach.GetProperty("bai_tap"), "ten"));
        Assert.Empty(Guids(await XemCheckIn(_hocVien2, nghi), "bai_tap_xong_ids"));
    }

    [Fact]
    public async Task Ke_hoach_doi_sau_khi_gui_thi_check_in_van_giu_ban_chup()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var dong = Dong(id, LoaiNhiemVu.bua_an);
        var checkInId = await GuiDuoc(_hocVien, id, NoiDung(dong, "da_an"), GioVietNam(ThuHai, 7));
        var sua = Bang<lich_nhiem_vu>().Find(dong)!;
        sua.tieu_de = "Bữa khác";
        sua.chi_tiet = "{}";
        Bang<lich_nhiem_vu>().TryReplace(sua);
        await Sua(_hocVien, checkInId, NoiDung(dong, "bo_bua"), GioVietNam(ThuHai, 8));

        var keHoach = (await XemCheckIn(_hocVien, checkInId)).GetProperty("ke_hoach");

        Assert.Equal("Bữa sáng", Chu(keHoach, "tieu_de"));
        Assert.Equal("Yến mạch", Chu(keHoach, "mo_ta"));
    }

    [Theory]
    [InlineData(TrangThaiNhatKy.cho_kiem_tra)]
    [InlineData(TrangThaiNhatKy.can_dieu_chinh)]
    public async Task Sua_duoc_ke_ca_ngoai_khung_va_tang_phien_ban(TrangThaiNhatKy truoc)
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var dong = Dong(id, LoaiNhiemVu.bua_an);
        var anhCu = TaoAnhCheckIn(_hocVien);
        var anhGiu = TaoAnhCheckIn(_hocVien);
        var checkInId = await GuiDuoc(
            _hocVien, id, NoiDung(dong, "da_an", anh: [anhCu, anhGiu]), GioVietNam(ThuHai, 7));
        if (truoc == TrangThaiNhatKy.can_dieu_chinh)
        {
            Duyet(checkInId, truoc);
        }

        var anhMoi = TaoAnhCheckIn(_hocVien);
        var response = await Sua(
            _hocVien, checkInId, NoiDung(dong, "bo_bua", "Bận", [anhGiu, anhMoi]), GioVietNam(ThuHai.AddDays(2), 9));

        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        var xem = await XemCheckIn(_hocVien, checkInId);
        Assert.Equal("cho_kiem_tra", Chu(xem, "trang_thai"));
        Assert.Equal("bo_bua", Chu(xem, "ket_qua"));
        Assert.Equal("Bận", Chu(xem, "ghi_chu"));
        Assert.Equal(2, xem.GetProperty("phien_ban").GetInt32());
        Assert.Equal(ThuHai.ToString("yyyy-MM-dd"), Chu(xem, "ngay"));
        Assert.Equal(
            [anhGiu, anhMoi], xem.GetProperty("anh").EnumerateArray().Select(a => a.GetProperty("tep_tin_id").GetGuid()));
        Assert.Null(Bang<tep_tin>().Find(anhCu)!.doi_tuong_id);
        var lichSu = Assert.Single(Bang<lich_su_chinh_sua>().All());
        Assert.Equal((checkInId, HanhDongLichSu.cap_nhat), (lichSu.doi_tuong_id, lichSu.hanh_dong));
    }

    [Fact]
    public async Task Da_duyet_thi_khong_sua_duoc()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var dong = Dong(id, LoaiNhiemVu.bua_an);
        var checkInId = await GuiDuoc(_hocVien, id, NoiDung(dong, "da_an"), GioVietNam(ThuHai, 7));
        Duyet(checkInId, TrangThaiNhatKy.dat);

        var response = await Sua(_hocVien, checkInId, NoiDung(dong, "bo_bua"), GioVietNam(ThuHai, 8));

        Assert.Equal((HttpStatusCode.UnprocessableEntity, "CHECK_IN_APPROVED"), await Loi(response));
        var xem = await XemCheckIn(_hocVien, checkInId);
        Assert.Equal("da_an", Chu(xem, "ket_qua"));
        Assert.False(xem.GetProperty("sua_duoc").GetBoolean());
        var danhGia = xem.GetProperty("danh_gia");
        Assert.Equal("Trần Đức Anh", Chu(danhGia, "ten_nguoi_danh_gia"));
        Assert.Equal("Ổn nhé", Chu(danhGia, "nhan_xet"));
    }

    [Fact]
    public async Task Lo_trinh_tu_tao_duyet_ngay_va_van_sua_duoc()
    {
        var id = await TaoTuThuHai(_hocVien, _hocVien);
        var dong = Dong(id, LoaiNhiemVu.bua_an);
        var checkInId = await GuiDuoc(_hocVien, id, NoiDung(dong, "da_an"), GioVietNam(ThuHai, 7));
        Assert.Equal("dat", Chu(await XemCheckIn(_hocVien, checkInId), "trang_thai"));

        var response = await Sua(_hocVien, checkInId, NoiDung(dong, "bo_bua"), GioVietNam(ThuHai, 20));

        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        var xem = await XemCheckIn(_hocVien, checkInId);
        Assert.Equal("dat", Chu(xem, "trang_thai"));
        Assert.Equal("bo_bua", Chu(xem, "ket_qua"));
        Assert.True(xem.GetProperty("sua_duoc").GetBoolean());
        Assert.Equal(JsonValueKind.Null, xem.GetProperty("danh_gia").ValueKind);
        Assert.DoesNotContain(ThongBao(_hocVien), t => t.loai_thong_bao == LoaiThongBao.check_in);
    }

    [Fact]
    public async Task Pt_duoc_bao_khi_co_check_in_moi_con_sua_thi_khong_bao_them()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var dong = Dong(id, LoaiNhiemVu.bua_an);
        var checkInId = await GuiDuoc(_hocVien, id, NoiDung(dong, "da_an"), GioVietNam(ThuHai, 7));
        await Sua(_hocVien, checkInId, NoiDung(dong, "bo_bua"), GioVietNam(ThuHai, 8));

        var thongBao = Assert.Single(ThongBao(_pt), t => t.loai_thong_bao == LoaiThongBao.check_in);

        Assert.Contains("Minh Quân", thongBao.noi_dung);
        Assert.Contains("Bữa sáng", thongBao.noi_dung);
    }

    [Fact]
    public async Task Chi_chu_check_in_sua_duoc_va_chi_chu_cung_nguoi_quan_ly_xem_duoc_ca_anh()
    {
        var id = await TaoTuThuHai(_pt, _hocVien, _hocVien2);
        var dong = Dong(id, LoaiNhiemVu.bua_an);
        var anh = TaoAnhCheckIn(_hocVien);
        var checkInId = await GuiDuoc(_hocVien, id, NoiDung(dong, "da_an", anh: [anh]), GioVietNam(ThuHai, 7));

        foreach (var nguoi in new[] { _pt, _hocVien2 })
        {
            var sua = await Sua(nguoi, checkInId, NoiDung(dong, "bo_bua"), GioVietNam(ThuHai, 8));
            Assert.Equal(HttpStatusCode.Forbidden, sua.StatusCode);
        }

        Lay<DongHoThu>().CoDinh = null;
        Assert.Equal(HttpStatusCode.Forbidden, (await Client(_hocVien2).GetAsync($"{CheckIn}/{checkInId}")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await Client(_pt).GetAsync($"{CheckIn}/{Guid.CreateVersion7()}")).StatusCode);
        var xem = await XemCheckIn(_pt, checkInId);
        Assert.False(xem.GetProperty("sua_duoc").GetBoolean());
        Assert.Single(xem.GetProperty("anh").EnumerateArray().ToList());
        Assert.Equal(HttpStatusCode.OK, (await Client(_pt).GetAsync($"/api/v1/mob/files/{anh}/url")).StatusCode);
        Assert.NotEqual(HttpStatusCode.OK, (await Client(_hocVien2).GetAsync($"/api/v1/mob/files/{anh}/url")).StatusCode);
    }

    [Fact]
    public async Task Thua_cuoc_khi_gui_trung_thi_khong_dong_toi_anh()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var anh = TaoAnhCheckIn(_hocVien);
        Lay<GiaLapSuCo>().CheckInTrungLucGhi = true;

        var response = await Gui(
            _hocVien, id, NoiDung(Dong(id, LoaiNhiemVu.bua_an), "da_an", anh: [anh]), GioVietNam(ThuHai, 7));

        Assert.Equal((HttpStatusCode.Conflict, "DUPLICATE"), await Loi(response));
        var tep = Bang<tep_tin>().Find(anh)!;
        // Chưa hề gắn: gắn rồi gỡ sẽ giật mất ảnh mà bản thắng đang dùng.
        Assert.Equal((TrangThaiTepTin.da_tai_len, null), (tep.trang_thai, tep.doi_tuong_id));
        Assert.Null(tep.thu_tu_hien_thi);
    }

    [Fact]
    public async Task Anh_sai_thi_khong_con_check_in_do()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var body = NoiDung(Dong(id, LoaiNhiemVu.bua_an), "da_an", anh: [TaoAnhCheckIn(_hocVien2)]);

        Assert.Equal(HttpStatusCode.BadRequest, (await Gui(_hocVien, id, body, GioVietNam(ThuHai, 7))).StatusCode);

        Assert.Empty(Bang<nhat_ky_hoat_dong>().All());
        Assert.DoesNotContain(ThongBao(_pt), t => t.loai_thong_bao == LoaiThongBao.check_in);
    }

    [Fact]
    public async Task Sua_thua_ban_vua_ghi_thi_409_va_anh_cua_ban_thang_con_nguyen()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var dong = Dong(id, LoaiNhiemVu.bua_an);
        var checkInId = await GuiDuoc(_hocVien, id, NoiDung(dong, "da_an"), GioVietNam(ThuHai, 7));
        var anhThang = TaoAnhCheckIn(_hocVien);
        var anhThua = TaoAnhCheckIn(_hocVien);
        Lay<GiaLapSuCo>().SuaCheckInChenNgang = () =>
        {
            var nhatKy = Bang<nhat_ky_hoat_dong>().Find(checkInId)!;
            var chiTiet = System.Text.Json.Nodes.JsonNode.Parse(nhatKy.chi_tiet!)!;
            chiTiet["anh_tep_tin_ids"] = new System.Text.Json.Nodes.JsonArray(anhThang.ToString());
            nhatKy.chi_tiet = chiTiet.ToJsonString();
            nhatKy.phien_ban = 2;
            Bang<nhat_ky_hoat_dong>().TryReplace(nhatKy);
            var tep = Bang<tep_tin>().Find(anhThang)!;
            tep.loai_doi_tuong = LoaiDoiTuongTepTin.nhat_ky_hoat_dong;
            tep.doi_tuong_id = checkInId;
            tep.trang_thai = TrangThaiTepTin.da_lien_ket;
            Bang<tep_tin>().TryReplace(tep);
        };

        var response = await Sua(_hocVien, checkInId, NoiDung(dong, "bo_bua", anh: [anhThua]), GioVietNam(ThuHai, 8));

        Assert.Equal((HttpStatusCode.Conflict, "CONCURRENCY_CONFLICT"), await Loi(response));
        Assert.Equal(checkInId, Bang<tep_tin>().Find(anhThang)!.doi_tuong_id);
        Assert.Null(Bang<tep_tin>().Find(anhThua)!.doi_tuong_id);
    }
}
