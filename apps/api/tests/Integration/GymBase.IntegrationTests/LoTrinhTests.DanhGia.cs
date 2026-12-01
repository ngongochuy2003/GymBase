using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;

namespace GymBase.IntegrationTests;

/// <summary>Hàng chờ duyệt và PT đánh giá check-in.</summary>
public sealed partial class LoTrinhTests
{
    private async Task<JsonElement> HangCho(Guid nguoi, string query = "")
    {
        Lay<DongHoThu>().CoDinh = null;
        return await Client(nguoi).GetFromJsonAsync<JsonElement>($"{CheckIn}/cho-duyet{query}");
    }

    private static Guid[] IdTrongHang(JsonElement trang) =>
        trang.GetProperty("data").EnumerateArray().Select(m => m.GetProperty("id").GetGuid()).ToArray();

    private Task<HttpResponseMessage> DanhGia(
        Guid nguoi, Guid checkInId, string trangThai, int phienBan = 1, string? nhanXet = null)
    {
        Lay<DongHoThu>().CoDinh = null;
        return Client(nguoi).PostAsJsonAsync(
            $"{CheckIn}/{checkInId}/danh-gia", new { trang_thai = trangThai, phien_ban = phienBan, nhan_xet = nhanXet });
    }

    private async Task<(Guid LoTrinhId, Guid CheckInId, Guid Dong)> CoCheckInChoDuyet()
    {
        // Đồng hồ còn giữ giờ của lần gửi trước thì token tạo lộ trình bị coi là hết hạn.
        Lay<DongHoThu>().CoDinh = null;
        var id = await TaoTuThuHai(_pt, _hocVien);
        var dong = Dong(id, LoaiNhiemVu.bua_an);
        var checkInId = await GuiDuoc(_hocVien, id, NoiDung(dong, "da_an"), GioVietNam(ThuHai, 7));
        return (id, checkInId, dong);
    }

    [Fact]
    public async Task Hang_cho_gom_moi_lo_trinh_cua_pt_cu_truoc_va_loc_duoc_theo_lo_trinh()
    {
        var mot = await TaoTuThuHai(_pt, _hocVien);
        var hai = await TaoTuThuHai(_pt, _hocVien2);
        var sau = await GuiDuoc(
            _hocVien2, hai, NoiDung(Dong(hai, LoaiNhiemVu.buoi_tap), "da_tap"), GioVietNam(ThuHai, 18));
        var truoc = await GuiDuoc(
            _hocVien, mot, NoiDung(Dong(mot, LoaiNhiemVu.bua_an), "da_an"), GioVietNam(ThuHai, 7));

        var tatCa = await HangCho(_pt);

        Assert.Equal([truoc, sau], IdTrongHang(tatCa));
        Assert.Equal(2, tatCa.GetProperty("meta").GetProperty("total").GetInt32());
        var muc = tatCa.GetProperty("data")[0];
        Assert.Equal(mot, muc.GetProperty("lo_trinh_id").GetGuid());
        Assert.Equal("Tăng 10 kg trong 3 tháng", Chu(muc, "ten_lo_trinh"));
        Assert.Equal("Minh Quân", Chu(muc.GetProperty("hoc_vien"), "ten_hien_thi"));
        Assert.Equal("bua_an", Chu(muc, "loai"));
        Assert.Equal("Bữa sáng", Chu(muc, "tieu_de"));
        Assert.Equal("da_an", Chu(muc, "ket_qua"));
        Assert.Equal(1, muc.GetProperty("phien_ban").GetInt32());
        Assert.Equal(ThuHai.ToString("yyyy-MM-dd"), Chu(muc, "ngay"));
        Assert.Equal([sau], IdTrongHang(await HangCho(_pt, $"?lo_trinh_id={hai}")));
        var trangHai = await HangCho(_pt, "?page=2&page_size=1");
        Assert.Equal([sau], IdTrongHang(trangHai));
        Assert.Equal(2, trangHai.GetProperty("meta").GetProperty("total").GetInt32());
    }

    [Fact]
    public async Task Hang_cho_kem_anh_va_ghi_chu_de_duyet_nhanh()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var anh = TaoAnhCheckIn(_hocVien);
        await GuiDuoc(
            _hocVien, id, NoiDung(Dong(id, LoaiNhiemVu.bua_an), "da_an", "Ăn đủ", [anh]), GioVietNam(ThuHai, 7));

        var muc = (await HangCho(_pt)).GetProperty("data")[0];

        Assert.Equal("Ăn đủ", Chu(muc, "ghi_chu"));
        var anhTrongHang = Assert.Single(muc.GetProperty("anh").EnumerateArray());
        Assert.Equal(anh, anhTrongHang.GetProperty("tep_tin_id").GetGuid());
        Assert.False(string.IsNullOrEmpty(Chu(anhTrongHang, "url")));
    }

    [Fact]
    public async Task Hang_cho_khong_co_lo_trinh_tu_tao_lo_trinh_da_dong_va_ban_da_danh_gia()
    {
        var tuTao = await TaoTuThuHai(_pt, _pt);
        await GuiDuoc(_pt, tuTao, NoiDung(Dong(tuTao, LoaiNhiemVu.bua_an), "da_an"), GioVietNam(ThuHai, 7));
        var (daDong, _, _) = await CoCheckInChoDuyet();
        DoiTrangThaiLoTrinh(daDong, TrangThaiLoTrinh.hoan_thanh);
        var (_, daDanhGia, _) = await CoCheckInChoDuyet();
        Duyet(daDanhGia, TrangThaiNhatKy.dat);

        Assert.Empty(IdTrongHang(await HangCho(_pt)));
        Assert.Empty(IdTrongHang(await HangCho(_pt, $"?lo_trinh_id={tuTao}")));
        Assert.Empty(IdTrongHang(await HangCho(_pt, $"?lo_trinh_id={daDong}")));
        var quanLy = await Doc(_pt, "/quan-ly");
        Assert.Equal(0, quanLy.GetProperty("thong_ke").GetProperty("so_check_in_cho_duyet").GetInt32());
        Assert.All(
            quanLy.GetProperty("data").EnumerateArray(),
            l => Assert.Equal(0, l.GetProperty("so_check_in_cho_duyet").GetInt32()));
    }

    [Fact]
    public async Task Hang_cho_chi_cua_nguoi_goi_va_lo_trinh_nguoi_khac_thi_403()
    {
        var (id, _, _) = await CoCheckInChoDuyet();

        Assert.Empty(IdTrongHang(await HangCho(_hocVien)));
        var khac = await Client(_hocVien).GetAsync($"{CheckIn}/cho-duyet?lo_trinh_id={id}");
        Assert.Equal(HttpStatusCode.Forbidden, khac.StatusCode);
        var khongCo = await Client(_pt).GetAsync($"{CheckIn}/cho-duyet?lo_trinh_id={Guid.CreateVersion7()}");
        Assert.Equal(HttpStatusCode.NotFound, khongCo.StatusCode);
    }

    [Theory]
    [InlineData("dat", null)]
    [InlineData("dat", " Khẩu phần ổn ")]
    [InlineData("can_dieu_chinh", " Chụp rõ hơn nhé ")]
    public async Task Pt_danh_gia_thi_hoc_vien_thay_nhan_xet_va_duoc_bao(string trangThai, string? nhanXet)
    {
        var (_, checkInId, _) = await CoCheckInChoDuyet();

        var response = await DanhGia(_pt, checkInId, trangThai, nhanXet: nhanXet);

        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        var xem = await XemCheckIn(_hocVien, checkInId);
        Assert.Equal(trangThai, Chu(xem, "trang_thai"));
        var danhGia = xem.GetProperty("danh_gia");
        Assert.Equal("Trần Đức Anh", Chu(danhGia, "ten_nguoi_danh_gia"));
        Assert.Equal(nhanXet?.Trim(), Chu(danhGia, "nhan_xet"));
        Assert.Equal(trangThai == "can_dieu_chinh", xem.GetProperty("sua_duoc").GetBoolean());
        Assert.Empty(IdTrongHang(await HangCho(_pt)));
        var thongBao = Assert.Single(ThongBao(_hocVien), t => t.loai_thong_bao == LoaiThongBao.danh_gia);
        Assert.Equal(checkInId, thongBao.doi_tuong_id);
        Assert.Contains("Bữa sáng", thongBao.noi_dung);
        var lichSu = Assert.Single(Bang<lich_su_chinh_sua>().All());
        Assert.Equal(HanhDongLichSu.danh_gia, lichSu.hanh_dong);
        Assert.Equal(_pt, lichSu.nguoi_thuc_hien_id);
    }

    [Fact]
    public async Task Gui_lai_sau_yeu_cau_bo_sung_thi_pt_khong_bi_bao_them_va_danh_gia_tiep_duoc()
    {
        var (_, checkInId, dong) = await CoCheckInChoDuyet();
        await DanhGia(_pt, checkInId, "can_dieu_chinh", nhanXet: "Thêm ảnh");
        await Sua(_hocVien, checkInId, NoiDung(dong, "bo_bua"), GioVietNam(ThuHai, 8));

        var response = await DanhGia(_pt, checkInId, "dat", phienBan: 2);

        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        Assert.Equal(2, ThongBao(_hocVien).Count(t => t.loai_thong_bao == LoaiThongBao.danh_gia));
        Assert.Single(ThongBao(_pt), t => t.loai_thong_bao == LoaiThongBao.check_in);
    }

    [Theory]
    [InlineData("can_dieu_chinh", null)]
    [InlineData("can_dieu_chinh", "   ")]
    [InlineData("cho_kiem_tra", "Ổn")]
    [InlineData("hoan_thanh", "Ổn")]
    [InlineData("", null)]
    public async Task Danh_gia_thieu_nhan_xet_bat_buoc_hoac_sai_trang_thai_thi_400(string trangThai, string? nhanXet)
    {
        var (_, checkInId, _) = await CoCheckInChoDuyet();

        var response = await DanhGia(_pt, checkInId, trangThai, nhanXet: nhanXet);

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("cho_kiem_tra", Chu(await XemCheckIn(_pt, checkInId), "trang_thai"));
    }

    [Fact]
    public async Task Nhan_xet_qua_300_ky_tu_thi_400()
    {
        var (_, checkInId, _) = await CoCheckInChoDuyet();

        var response = await DanhGia(_pt, checkInId, "dat", nhanXet: new string('a', 301));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
    }

    [Fact]
    public async Task Hoc_vien_vua_sua_thi_ma_rieng_va_khong_ghi()
    {
        var (_, checkInId, dong) = await CoCheckInChoDuyet();
        await Sua(_hocVien, checkInId, NoiDung(dong, "bo_bua"), GioVietNam(ThuHai, 8));

        var response = await DanhGia(_pt, checkInId, "dat", phienBan: 1);

        Assert.Equal((HttpStatusCode.UnprocessableEntity, "CHECK_IN_CHANGED"), await Loi(response));
        Assert.Equal("cho_kiem_tra", Chu(await XemCheckIn(_pt, checkInId), "trang_thai"));
        Assert.DoesNotContain(ThongBao(_hocVien), t => t.loai_thong_bao == LoaiThongBao.danh_gia);
    }

    [Theory]
    [InlineData("dat")]
    [InlineData("can_dieu_chinh")]
    public async Task Da_danh_gia_thi_lan_sau_bi_chan_bang_ma_rieng(string lanDau)
    {
        var (_, checkInId, _) = await CoCheckInChoDuyet();
        await DanhGia(_pt, checkInId, lanDau, nhanXet: "Lần một");

        var response = await DanhGia(_pt, checkInId, "dat", nhanXet: "Lần hai");

        Assert.Equal((HttpStatusCode.UnprocessableEntity, "CHECK_IN_REVIEWED"), await Loi(response));
        Assert.Equal("Lần một", Chu((await XemCheckIn(_pt, checkInId)).GetProperty("danh_gia"), "nhan_xet"));
        Assert.Single(ThongBao(_hocVien), t => t.loai_thong_bao == LoaiThongBao.danh_gia);
    }

    [Theory]
    [InlineData(TrangThaiNhatKy.cho_kiem_tra, "CHECK_IN_CHANGED")]
    [InlineData(TrangThaiNhatKy.dat, "CHECK_IN_REVIEWED")]
    public async Task Ban_ghi_doi_dung_luc_danh_gia_thi_khong_ghi_de(TrangThaiNhatKy chenNgang, string ma)
    {
        var (_, checkInId, _) = await CoCheckInChoDuyet();
        Lay<GiaLapSuCo>().SuaCheckInChenNgang = () =>
        {
            var nhatKy = Bang<nhat_ky_hoat_dong>().Find(checkInId)!;
            nhatKy.trang_thai = chenNgang;
            nhatKy.phien_ban = chenNgang == TrangThaiNhatKy.cho_kiem_tra ? 2 : 1;
            Bang<nhat_ky_hoat_dong>().TryReplace(nhatKy);
        };

        var response = await DanhGia(_pt, checkInId, "dat");

        Assert.Equal((HttpStatusCode.UnprocessableEntity, ma), await Loi(response));
        Assert.DoesNotContain(ThongBao(_hocVien), t => t.loai_thong_bao == LoaiThongBao.danh_gia);
    }

    [Fact]
    public async Task Chi_pt_cua_lo_trinh_danh_gia_duoc()
    {
        var (_, checkInId, _) = await CoCheckInChoDuyet();
        Lay<DongHoThu>().CoDinh = null;
        var tuTao = await TaoTuThuHai(_pt, _pt);
        var cuaMinh = await GuiDuoc(
            _pt, tuTao, NoiDung(Dong(tuTao, LoaiNhiemVu.bua_an), "da_an"), GioVietNam(ThuHai, 7));

        Assert.Equal(HttpStatusCode.Forbidden, (await DanhGia(_hocVien, checkInId, "dat")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await DanhGia(_hocVien2, checkInId, "dat")).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await DanhGia(_pt, cuaMinh, "dat")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await DanhGia(_pt, Guid.CreateVersion7(), "dat")).StatusCode);
    }

    [Fact]
    public async Task Lo_trinh_da_dong_thi_khong_danh_gia_duoc()
    {
        var (id, checkInId, _) = await CoCheckInChoDuyet();
        DoiTrangThaiLoTrinh(id, TrangThaiLoTrinh.that_bai);

        var response = await DanhGia(_pt, checkInId, "dat");

        Assert.Equal((HttpStatusCode.UnprocessableEntity, "ROADMAP_CLOSED"), await Loi(response));
        var xem = await XemCheckIn(_pt, checkInId);
        Assert.True(xem.GetProperty("lo_trinh_da_dong").GetBoolean());
        Assert.False(xem.GetProperty("duoc_danh_gia").GetBoolean());
    }

    [Fact]
    public async Task Xem_check_in_cho_biet_nguoi_gui_va_ai_danh_gia_duoc()
    {
        var (_, checkInId, _) = await CoCheckInChoDuyet();

        var cuaPt = await XemCheckIn(_pt, checkInId);

        Assert.Equal("Minh Quân", Chu(cuaPt.GetProperty("hoc_vien"), "ten_hien_thi"));
        Assert.True(cuaPt.GetProperty("duoc_danh_gia").GetBoolean());
        Assert.False(cuaPt.GetProperty("lo_trinh_da_dong").GetBoolean());
        Assert.False((await XemCheckIn(_hocVien, checkInId)).GetProperty("duoc_danh_gia").GetBoolean());
        await DanhGia(_pt, checkInId, "dat");
        Assert.False((await XemCheckIn(_pt, checkInId)).GetProperty("duoc_danh_gia").GetBoolean());
    }
}
