using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;

namespace GymBase.IntegrationTests;

/// <summary>Học viên ghi cân nặng, ảnh cơ thể và chọn ai xem được ảnh.</summary>
public sealed partial class LoTrinhTests
{
    private string ChiSoUrl(Guid loTrinhId, LoaiNhiemVu loai) => $"{LoTrinh}/{loTrinhId}/chi-so/{Dong(loTrinhId, loai)}";

    private Task<HttpResponseMessage> GhiChiSo(
        Guid nguoi, Guid loTrinhId, LoaiNhiemVu loai, object body, DateTimeOffset bayGio) =>
        GuiLuc(nguoi, bayGio, c => c.PutAsJsonAsync(ChiSoUrl(loTrinhId, loai), body));

    [Fact]
    public async Task Ghi_can_nang_thi_nhiem_vu_thanh_da_ghi_va_pt_khong_nhan_thong_bao()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var soThongBao = Bang<thong_bao>().All().Count;

        var response = await GhiChiSo(_hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63.4 }, GioVietNam(ThuHai, 23, 59));

        Assert.True(response.StatusCode == HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        var nhiemVu = await NhiemVuTheoLoai(_hocVien, id, GioVietNam(ThuHai, 23, 59));
        Assert.Equal("da_ghi", Chu(nhiemVu["can_nang"], "trang_thai"));
        Assert.Equal(63.4m, Assert.Single(SoDoLoTrinh()).can_nang_kg);
        Assert.Equal(soThongBao, Bang<thong_bao>().All().Count);
    }

    private Guid TaoAnhTienDo(Guid chu)
    {
        var id = TaoTep(chu);
        var tep = Bang<tep_tin>().Find(id)!;
        tep.muc_dich = "progress";
        Bang<tep_tin>().TryReplace(tep);
        return id;
    }

    private async Task<Guid> GhiDuoc(
        Guid nguoi, Guid loTrinhId, LoaiNhiemVu loai, object body, DateTimeOffset bayGio)
    {
        var response = await GhiChiSo(nguoi, loTrinhId, loai, body, bayGio);
        Assert.True(response.StatusCode == HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        return (await response.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();
    }

    private async Task<JsonElement> XemChiSo(Guid nguoi, Guid loTrinhId, LoaiNhiemVu loai, DateTimeOffset bayGio)
    {
        var response = await GuiLuc(nguoi, bayGio, c => c.GetAsync(ChiSoUrl(loTrinhId, loai)));
        Assert.True(response.StatusCode == HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    [Fact]
    public async Task Man_ghi_chi_so_cho_biet_lo_trinh_tu_tao_hay_cua_pt()
    {
        var cuaPt = await TaoTuThuHai(_pt, _hocVien);
        var tuTao = await TaoTuThuHai(_hocVien2, _hocVien2);
        var luc = GioVietNam(ThuHai, 9);

        Assert.False((await XemChiSo(_hocVien, cuaPt, LoaiNhiemVu.can_nang, luc)).GetProperty("tu_tao").GetBoolean());
        Assert.True((await XemChiSo(_hocVien2, tuTao, LoaiNhiemVu.can_nang, luc)).GetProperty("tu_tao").GetBoolean());
    }

    private async Task<HttpStatusCode> XemAnh(Guid nguoi, Guid tepId)
    {
        Lay<DongHoThu>().CoDinh = null;
        return (await Client(nguoi).GetAsync($"/api/v1/mob/files/{tepId}/url")).StatusCode;
    }

    private Task<HttpResponseMessage> DoiCheDoXem(Guid nguoi, Guid chiSoId, string cheDo)
    {
        Lay<DongHoThu>().CoDinh = null;
        return Client(nguoi).PutAsJsonAsync($"/api/v1/mob/chi-so/{chiSoId}/che-do-xem", new { che_do_xem_anh = cheDo });
    }

    private IReadOnlyList<chi_so_co_the> SoDoLoTrinh() =>
        Lay<InMemoryChiSoCoTheStore>().All().Where(c => c.lo_trinh_thanh_vien_id is not null).ToList();

    private string CheDoDaLuu(Guid chiSoId) =>
        Lay<InMemoryChiSoCoTheStore>().All().Single(c => c.Id == chiSoId).che_do_xem_anh.ToString();

    [Fact]
    public async Task Ghi_lai_trong_ngay_thi_sua_ban_da_ghi_va_ngay_khac_la_ban_moi()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var dau = await GhiDuoc(_hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63.4 }, GioVietNam(ThuHai, 0));

        var lai = await GhiDuoc(
            _hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63.1, ghi_chu = " Buổi tối " }, GioVietNam(ThuHai, 21));

        Assert.Equal(dau, lai);
        var ban = Assert.Single(SoDoLoTrinh());
        Assert.Equal((63.1m, "Buổi tối"), (ban.can_nang_kg, ban.ghi_chu));
        var thuNam = GioVietNam(ThuHai.AddDays(3), 7);
        var truocKhiGhi = await XemChiSo(_hocVien, id, LoaiNhiemVu.can_nang, thuNam);
        Assert.Equal(JsonValueKind.Null, truocKhiGhi.GetProperty("hom_nay").ValueKind);
        Assert.Equal(63.1m, truocKhiGhi.GetProperty("lan_truoc").GetProperty("can_nang_kg").GetDecimal());
        Assert.Equal(1, truocKhiGhi.GetProperty("lan_truoc").GetProperty("tuan").GetInt32());
        Assert.NotEqual(dau, await GhiDuoc(_hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63 }, thuNam));
        Assert.Equal(2, SoDoLoTrinh().Count);
    }

    [Fact]
    public async Task Man_ghi_co_ten_lo_trinh_tuan_muc_tieu_va_ban_da_ghi_hom_nay()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var thanhVien = ThanhVienCua(id, _hocVien);
        thanhVien.chi_so_muc_tieu = ChiSoMucTieu.can_nang;
        thanhVien.gia_tri_bat_dau = 60;
        thanhVien.gia_tri_muc_tieu = 70;
        Bang<lo_trinh_thanh_vien>().TryReplace(thanhVien);
        var anh = TaoAnhTienDo(_hocVien);
        await GhiDuoc(
            _hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63.4, anh_tep_tin_id = anh }, GioVietNam(ThuHai, 8));

        var man = await XemChiSo(_hocVien, id, LoaiNhiemVu.can_nang, GioVietNam(ThuHai, 9));

        Assert.Equal("can_nang", Chu(man, "loai"));
        Assert.Equal("Cân nặng", Chu(man, "tieu_de"));
        Assert.Equal("Tăng 10 kg trong 3 tháng", Chu(man, "ten_lo_trinh"));
        Assert.Equal(1, man.GetProperty("tuan").GetInt32());
        Assert.Equal(70, man.GetProperty("can_nang_muc_tieu").GetProperty("muc_tieu").GetDecimal());
        var homNay = man.GetProperty("hom_nay");
        Assert.Equal(anh, homNay.GetProperty("anh").GetProperty("tep_tin_id").GetGuid());
        Assert.StartsWith("https://fake.test/get/", Chu(homNay.GetProperty("anh"), "url"));
        Assert.Equal(GioVietNam(ThuHai, 8).UtcDateTime, homNay.GetProperty("ghi_luc").GetDateTime().ToUniversalTime());
        Assert.Equal(JsonValueKind.Null, man.GetProperty("lan_truoc").ValueKind);
        // Ảnh cân nặng mặc định "Chỉ mình tôi" nên PT không xem được.
        Assert.NotEqual(HttpStatusCode.OK, await XemAnh(_pt, anh));
    }

    [Fact]
    public async Task Anh_co_the_mac_dinh_chi_minh_toi_va_doi_che_do_co_hieu_luc_ngay()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var anh = TaoAnhTienDo(_hocVien);

        var chiSo = await GhiDuoc(
            _hocVien, id, LoaiNhiemVu.anh_co_the, new { anh_tep_tin_id = anh }, GioVietNam(ThuHai, 7));

        Assert.Equal("rieng_tu", CheDoDaLuu(chiSo));
        Assert.Equal("da_ghi", Chu((await NhiemVuTheoLoai(_hocVien, id, GioVietNam(ThuHai, 7)))["anh_co_the"], "trang_thai"));
        Assert.Equal(HttpStatusCode.OK, await XemAnh(_hocVien, anh));
        Assert.NotEqual(HttpStatusCode.OK, await XemAnh(_pt, anh));

        Assert.Equal(HttpStatusCode.NoContent, (await DoiCheDoXem(_hocVien, chiSo, "cho_pt")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, await XemAnh(_pt, anh));
        Assert.NotEqual(HttpStatusCode.OK, await XemAnh(_hocVien2, anh));

        // Đóng lộ trình: PT vẫn xem ảnh được phép, chủ ảnh vẫn ẩn lại được.
        DoiTrangThaiLoTrinh(id, TrangThaiLoTrinh.hoan_thanh);
        Assert.Equal(HttpStatusCode.OK, await XemAnh(_pt, anh));
        Assert.Equal(HttpStatusCode.NoContent, (await DoiCheDoXem(_hocVien, chiSo, "rieng_tu")).StatusCode);
        Assert.NotEqual(HttpStatusCode.OK, await XemAnh(_pt, anh));
        Assert.Equal(HttpStatusCode.OK, await XemAnh(_hocVien, anh));
    }

    [Fact]
    public async Task Chi_chu_anh_doi_duoc_che_do_xem()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var anh = await GhiDuoc(
            _hocVien, id, LoaiNhiemVu.anh_co_the, new { anh_tep_tin_id = TaoAnhTienDo(_hocVien) }, GioVietNam(ThuHai, 7));
        var can = await GhiDuoc(_hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63 }, GioVietNam(ThuHai, 7));

        Assert.Equal(HttpStatusCode.NotFound, (await DoiCheDoXem(_pt, anh, "cho_pt")).StatusCode);
        Assert.Equal(HttpStatusCode.NoContent, (await DoiCheDoXem(_hocVien, can, "cho_pt")).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await DoiCheDoXem(_hocVien, Guid.CreateVersion7(), "cho_pt")).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await DoiCheDoXem(_hocVien, anh, "cong_khai")).StatusCode);
        Assert.Equal("rieng_tu", CheDoDaLuu(anh));
    }

    [Fact]
    public async Task Thay_anh_trong_ngay_thi_go_anh_cu_va_loi_tep_thi_khong_cho_pt_xem_nua()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var cu = TaoAnhTienDo(_hocVien);
        var moi = TaoAnhTienDo(_hocVien);
        var bayGio = GioVietNam(ThuHai, 7);
        var chiSo = await GhiDuoc(
            _hocVien, id, LoaiNhiemVu.anh_co_the, new { anh_tep_tin_id = cu, che_do_xem_anh = "cho_pt" }, bayGio);
        Assert.Equal(HttpStatusCode.OK, await XemAnh(_pt, cu));

        await GhiDuoc(_hocVien, id, LoaiNhiemVu.anh_co_the, new { anh_tep_tin_id = moi }, bayGio);

        Assert.Null(Bang<tep_tin>().Find(cu)!.doi_tuong_id);
        Assert.NotEqual(HttpStatusCode.OK, await XemAnh(_pt, cu));
        Assert.NotEqual(HttpStatusCode.OK, await XemAnh(_pt, moi));
        var man = await XemChiSo(_hocVien, id, LoaiNhiemVu.anh_co_the, bayGio);
        Assert.Equal(moi, man.GetProperty("hom_nay").GetProperty("anh").GetProperty("tep_tin_id").GetGuid());

        // Giữ ảnh cũ, chỉ đổi chế độ xem.
        await GhiDuoc(
            _hocVien, id, LoaiNhiemVu.anh_co_the, new { anh_tep_tin_id = moi, che_do_xem_anh = "cho_pt" }, bayGio);
        Assert.Equal(HttpStatusCode.OK, await XemAnh(_pt, moi));
        var loi = await GhiChiSo(
            _hocVien, id, LoaiNhiemVu.anh_co_the,
            new { anh_tep_tin_id = TaoAnhCheckIn(_hocVien), che_do_xem_anh = "cho_pt" }, bayGio);
        Assert.Equal(HttpStatusCode.BadRequest, loi.StatusCode);
        Assert.Equal("rieng_tu", CheDoDaLuu(chiSo));
        Assert.NotEqual(HttpStatusCode.OK, await XemAnh(_pt, moi));
        // Tệp mới bị từ chối thì ảnh đã lưu vẫn còn.
        var sauLoi = await XemChiSo(_hocVien, id, LoaiNhiemVu.anh_co_the, bayGio);
        Assert.Equal(moi, sauLoi.GetProperty("hom_nay").GetProperty("anh").GetProperty("tep_tin_id").GetGuid());
    }

    [Fact]
    public async Task Go_anh_cu_loi_thi_pt_khong_xem_duoc_anh_cu_rieng_tu()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var cu = TaoAnhTienDo(_hocVien);
        var moi = TaoAnhTienDo(_hocVien);
        var bayGio = GioVietNam(ThuHai, 7);
        await GhiDuoc(_hocVien, id, LoaiNhiemVu.anh_co_the, new { anh_tep_tin_id = cu }, bayGio);
        Lay<GiaLapSuCo>().LoiKhiGoTep = cu;

        var response = await GhiChiSo(
            _hocVien, id, LoaiNhiemVu.anh_co_the, new { anh_tep_tin_id = moi, che_do_xem_anh = "cho_pt" }, bayGio);

        Assert.False(response.IsSuccessStatusCode);
        Assert.NotEqual(HttpStatusCode.OK, await XemAnh(_pt, cu));
        Assert.NotEqual(HttpStatusCode.OK, await XemAnh(_pt, moi));
    }

    [Fact]
    public async Task Lan_ghi_dau_loi_thi_go_tep_de_gui_lai_duoc()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var anh = TaoAnhTienDo(_hocVien);
        var bayGio = GioVietNam(ThuHai, 7);
        Lay<GiaLapSuCo>().LoiKhiTaoChiSo = true;

        var loi = await GhiChiSo(_hocVien, id, LoaiNhiemVu.anh_co_the, new { anh_tep_tin_id = anh }, bayGio);

        Assert.False(loi.IsSuccessStatusCode);
        Assert.Null(Bang<tep_tin>().Find(anh)!.doi_tuong_id);
        Lay<GiaLapSuCo>().LoiKhiTaoChiSo = false;
        await GhiDuoc(_hocVien, id, LoaiNhiemVu.anh_co_the, new { anh_tep_tin_id = anh }, bayGio);
    }

    [Fact]
    public async Task Ngay_khong_den_han_thi_khong_ghi_duoc()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        var response = await GhiChiSo(
            _hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63 }, GioVietNam(ThuHai.AddDays(1), 7));

        Assert.Equal((HttpStatusCode.UnprocessableEntity, "CHECK_IN_OUT_OF_WINDOW"), await Loi(response));
        Assert.Empty(Lay<InMemoryChiSoCoTheStore>().All());
    }

    [Fact]
    public async Task Chi_thanh_vien_dang_tham_gia_ghi_duoc_va_lo_trinh_phai_con_chay()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var body = new { can_nang_kg = 63 };
        var bayGio = GioVietNam(ThuHai, 7);

        foreach (var nguoi in new[] { _pt, _hocVien2 })
        {
            Assert.Equal(
                HttpStatusCode.Forbidden, (await GhiChiSo(nguoi, id, LoaiNhiemVu.can_nang, body, bayGio)).StatusCode);
        }

        var nhiemVuKhac = await GhiChiSo(_hocVien, id, LoaiNhiemVu.bua_an, body, bayGio);
        Assert.Equal(HttpStatusCode.NotFound, nhiemVuKhac.StatusCode);
        DoiTrangThaiLoTrinh(id, TrangThaiLoTrinh.hoan_thanh);
        Assert.Equal(
            (HttpStatusCode.UnprocessableEntity, "ROADMAP_CLOSED"),
            await Loi(await GhiChiSo(_hocVien, id, LoaiNhiemVu.can_nang, body, bayGio)));
        Assert.Empty(Lay<InMemoryChiSoCoTheStore>().All());
    }

    [Theory]
    [InlineData(LoaiNhiemVu.can_nang, "{}")]
    [InlineData(LoaiNhiemVu.can_nang, "{\"can_nang_kg\":19}")]
    [InlineData(LoaiNhiemVu.can_nang, "{\"can_nang_kg\":301}")]
    [InlineData(LoaiNhiemVu.anh_co_the, "{}")]
    public async Task So_do_thieu_hoac_ngoai_khoang_thi_400(LoaiNhiemVu loai, string body)
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        var response = await GhiChiSo(
            _hocVien, id, loai, JsonSerializer.Deserialize<JsonElement>(body), GioVietNam(ThuHai, 7));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Empty(Lay<InMemoryChiSoCoTheStore>().All());
    }

    [Fact]
    public async Task Anh_can_nang_mac_dinh_rieng_tu_chon_cho_pt_xem_va_doi_lai_duoc()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var anh = TaoAnhTienDo(_hocVien);
        var chiSo = await GhiDuoc(
            _hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63.4, anh_tep_tin_id = anh }, GioVietNam(ThuHai, 8));
        Assert.Equal("rieng_tu", CheDoDaLuu(chiSo));
        Assert.NotEqual(HttpStatusCode.OK, await XemAnh(_pt, anh));

        Assert.Equal(HttpStatusCode.NoContent, (await DoiCheDoXem(_hocVien, chiSo, "cho_pt")).StatusCode);
        Assert.Equal(HttpStatusCode.OK, await XemAnh(_pt, anh));
        Assert.NotEqual(HttpStatusCode.OK, await XemAnh(_hocVien2, anh));
        Assert.Equal(HttpStatusCode.NoContent, (await DoiCheDoXem(_hocVien, chiSo, "rieng_tu")).StatusCode);
        Assert.NotEqual(HttpStatusCode.OK, await XemAnh(_pt, anh));
    }

    [Fact]
    public async Task Ghi_can_nang_kem_che_do_cho_pt_thi_pt_xem_duoc_anh_ngay()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var anh = TaoAnhTienDo(_hocVien);

        var chiSo = await GhiDuoc(
            _hocVien, id, LoaiNhiemVu.can_nang,
            new { can_nang_kg = 63.4, anh_tep_tin_id = anh, che_do_xem_anh = "cho_pt" }, GioVietNam(ThuHai, 8));

        Assert.Equal("cho_pt", CheDoDaLuu(chiSo));
        Assert.Equal(HttpStatusCode.OK, await XemAnh(_pt, anh));
        var man = await XemChiSo(_hocVien, id, LoaiNhiemVu.can_nang, GioVietNam(ThuHai, 9));
        Assert.Equal("cho_pt", Chu(man.GetProperty("hom_nay"), "che_do_xem_anh"));
    }

    [Fact]
    public async Task Ghi_can_nang_cap_nhat_can_nang_ho_so_va_giu_chieu_cao()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        Lay<InMemoryChiSoCoTheStore>().Add(new chi_so_co_the
        {
            hoc_vien_id = _hocVien,
            nguoi_nhap_id = _hocVien,
            ngay_do = GioVietNam(ThuHai.AddDays(-30), 8).UtcDateTime,
            ngay_tao = GioVietNam(ThuHai.AddDays(-30), 8).UtcDateTime,
            chieu_cao_cm = 172.5m,
            can_nang_kg = 60m,
            ty_le_mo_pct = 18m,
        });

        await GhiDuoc(_hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63.4 }, GioVietNam(ThuHai, 8));

        var hoSo = Lay<InMemoryChiSoCoTheStore>().All()
            .Where(c => c.hoc_vien_id == _hocVien && c.lo_trinh_thanh_vien_id is null)
            .OrderByDescending(c => c.ngay_do).ThenByDescending(c => c.ngay_tao).First();
        Assert.Equal((63.4m, 172.5m, 18m), (hoSo.can_nang_kg, hoSo.chieu_cao_cm, hoSo.ty_le_mo_pct));
        Assert.Equal(CheDoXemAnh.rieng_tu, hoSo.che_do_xem_anh);
        Assert.Single(SoDoLoTrinh());
    }

    [Fact]
    public async Task Ghi_can_nang_khi_chua_co_so_do_ho_so_thi_chi_them_can_nang()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        await GhiDuoc(_hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63.4 }, GioVietNam(ThuHai, 8));

        var hoSo = Assert.Single(Lay<InMemoryChiSoCoTheStore>().All(), c => c.lo_trinh_thanh_vien_id is null);
        Assert.Equal(63.4m, hoSo.can_nang_kg);
        Assert.Null(hoSo.chieu_cao_cm);
    }

    [Fact]
    public async Task Ghi_anh_co_the_khong_dong_vao_so_do_ho_so()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        await GhiDuoc(_hocVien, id, LoaiNhiemVu.anh_co_the, new { anh_tep_tin_id = TaoAnhTienDo(_hocVien) }, GioVietNam(ThuHai, 8));

        Assert.DoesNotContain(Lay<InMemoryChiSoCoTheStore>().All(), c => c.lo_trinh_thanh_vien_id is null);
    }

    private List<chi_so_co_the> HoSoTuLoTrinh() =>
        Lay<InMemoryChiSoCoTheStore>().All().Where(c => c.hoc_vien_id == _hocVien && c.lo_trinh_thanh_vien_id is null).ToList();

    [Fact]
    public async Task Ghi_lai_can_nang_trong_ngay_thi_chi_giu_mot_dong_ho_so_va_giu_chieu_cao()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        Lay<InMemoryChiSoCoTheStore>().Add(new chi_so_co_the
        {
            hoc_vien_id = _hocVien,
            nguoi_nhap_id = _hocVien,
            ngay_do = GioVietNam(ThuHai.AddDays(-30), 8).UtcDateTime,
            ngay_tao = GioVietNam(ThuHai.AddDays(-30), 8).UtcDateTime,
            chieu_cao_cm = 172.5m,
            can_nang_kg = 60m,
        });

        await GhiDuoc(_hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63.4 }, GioVietNam(ThuHai, 8));
        await GhiDuoc(_hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63.1 }, GioVietNam(ThuHai, 12));
        await GhiDuoc(_hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 62.9 }, GioVietNam(ThuHai, 21));

        // Dòng cũ của hồ sơ và đúng một dòng do lộ trình tạo trong ngày, chỉ đổi cân nặng.
        var hoSo = HoSoTuLoTrinh().OrderByDescending(c => c.ngay_do).ThenByDescending(c => c.ngay_tao).ToList();
        Assert.Equal(2, hoSo.Count);
        Assert.Equal((62.9m, 172.5m), (hoSo[0].can_nang_kg, hoSo[0].chieu_cao_cm));
        Assert.Equal(60m, hoSo[1].can_nang_kg);
        Assert.Single(SoDoLoTrinh());
    }

    [Fact]
    public async Task Ghi_can_nang_luc_rang_sang_thi_so_do_ho_so_mang_ngay_viet_nam()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);

        await GhiDuoc(_hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63.4 }, GioVietNam(ThuHai, 0, 18));

        Assert.Equal(ThuHai, DateOnly.FromDateTime(Assert.Single(HoSoTuLoTrinh()).ngay_do));
    }

    [Fact]
    public async Task Can_nang_o_ngay_khac_la_dong_ho_so_moi()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        await GhiDuoc(_hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63.4 }, GioVietNam(ThuHai, 8));

        await GhiDuoc(_hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63 }, GioVietNam(ThuHai.AddDays(3), 8));

        Assert.Equal([63m, 63.4m], HoSoTuLoTrinh().Select(c => c.can_nang_kg!.Value).Order().ToArray());
    }

    [Fact]
    public async Task Ghi_ho_so_loi_thi_khong_luu_so_do_cua_lo_trinh_va_ghi_lai_duoc()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var bayGio = GioVietNam(ThuHai, 8);
        Lay<GiaLapSuCo>().LoiKhiGhiHoSoTuLoTrinh = true;

        var loi = await GhiChiSo(_hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63.4 }, bayGio);

        Assert.False(loi.IsSuccessStatusCode);
        Assert.Empty(Lay<InMemoryChiSoCoTheStore>().All());
        Lay<GiaLapSuCo>().LoiKhiGhiHoSoTuLoTrinh = false;
        await GhiDuoc(_hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 63.4 }, bayGio);
        Assert.Single(SoDoLoTrinh());
        Assert.Single(HoSoTuLoTrinh());
    }
}
