using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;

namespace GymBase.IntegrationTests;

/// <summary>Tổng quan tiến độ của một thành viên: `GET /lo-trinh/{id}/tien-do`.</summary>
public sealed partial class LoTrinhTests
{
    private Task<HttpResponseMessage> GoiTienDo(Guid nguoi, Guid loTrinhId, DateTimeOffset bayGio, Guid? hocVien = null) =>
        GuiLuc(nguoi, bayGio, c => c.GetAsync(
            $"{LoTrinh}/{loTrinhId}/tien-do{(hocVien is { } id ? $"?hoc_vien_id={id}" : "")}"));

    private async Task<JsonElement> TienDo(Guid nguoi, Guid loTrinhId, DateTimeOffset bayGio, Guid? hocVien = null)
    {
        var response = await GoiTienDo(nguoi, loTrinhId, bayGio, hocVien);
        Assert.True(response.StatusCode == HttpStatusCode.OK, await response.Content.ReadAsStringAsync());
        return await response.Content.ReadFromJsonAsync<JsonElement>();
    }

    private static (int DaCheck, int Tong) SoCheck(JsonElement tienDo, string ten) =>
        (tienDo.GetProperty(ten).GetProperty("da_check").GetInt32(), tienDo.GetProperty(ten).GetProperty("tong").GetInt32());

    // Thứ Hai ăn sáng đúng, bỏ buổi tập; Thứ Ba báo bỏ bữa. Đọc lúc trưa Thứ Tư, khung bữa sáng hôm đó còn mở.
    private async Task<(Guid LoTrinhId, Guid ThuHaiId, Guid ThuBaId)> CoHaiCheckIn()
    {
        Lay<DongHoThu>().CoDinh = null;
        var id = await TaoTuThuHai(_pt, _hocVien);
        var bua = Dong(id, LoaiNhiemVu.bua_an);
        var mot = await GuiDuoc(_hocVien, id, NoiDung(bua, "da_an"), GioVietNam(ThuHai, 7));
        var hai = await GuiDuoc(_hocVien, id, NoiDung(bua, "bo_bua"), GioVietNam(ThuHai.AddDays(1), 7));
        return (id, mot, hai);
    }

    private static DateTimeOffset TruaThuTu => GioVietNam(ThuHai.AddDays(2), 12);

    [Fact]
    public async Task Tien_do_dem_bua_an_va_buoi_tap_da_check_tren_so_den_han_va_tinh_tuan_thu()
    {
        var (id, _, _) = await CoHaiCheckIn();

        var tienDo = await TienDo(_hocVien, id, TruaThuTu);

        Assert.Equal("Tăng 10 kg trong 3 tháng", Chu(tienDo, "ten_lo_trinh"));
        Assert.Equal("tang_co", Chu(tienDo, "muc_tieu"));
        Assert.Equal(ThuHai.AddDays(27).ToString("yyyy-MM-dd"), Chu(tienDo, "ngay_ket_thuc"));
        Assert.Equal((2, 2), SoCheck(tienDo, "bua_an"));
        Assert.Equal((0, 1), SoCheck(tienDo, "buoi_tap"));
        // Một bữa đã ăn trên ba nhiệm vụ đến hạn (bỏ bữa và bỏ lỡ tính 0).
        Assert.Equal(33, tienDo.GetProperty("tuan_thu").GetInt32());
        Assert.Empty(tienDo.GetProperty("can_nang").EnumerateArray());
        Assert.Equal(JsonValueKind.Null, tienDo.GetProperty("can_nang_muc_tieu").ValueKind);
        Assert.Equal(JsonValueKind.Null, tienDo.GetProperty("nhan_xet_moi_nhat").ValueKind);
    }

    [Fact]
    public async Task Tien_do_co_cac_lan_can_cu_truoc_va_muc_tieu_can_nang_cua_thanh_vien()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var thanhVien = ThanhVienCua(id, _hocVien);
        thanhVien.chi_so_muc_tieu = ChiSoMucTieu.can_nang;
        thanhVien.gia_tri_bat_dau = 60;
        thanhVien.gia_tri_muc_tieu = 70;
        Bang<lo_trinh_thanh_vien>().TryReplace(thanhVien);
        await GhiDuoc(_hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 60.5 }, GioVietNam(ThuHai, 7));
        await GhiDuoc(_hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 61.2 }, GioVietNam(ThuHai.AddDays(7), 7));

        var tienDo = await TienDo(_hocVien, id, GioVietNam(ThuHai.AddDays(8), 7));

        var can = tienDo.GetProperty("can_nang").EnumerateArray().ToList();
        Assert.Equal([60.5m, 61.2m], can.Select(c => c.GetProperty("can_nang_kg").GetDecimal()));
        Assert.Equal([1, 2], can.Select(c => c.GetProperty("tuan").GetInt32()));
        Assert.Equal(GioVietNam(ThuHai, 7).UtcDateTime, can[0].GetProperty("ghi_luc").GetDateTime().ToUniversalTime());
        var mucTieu = tienDo.GetProperty("can_nang_muc_tieu");
        Assert.Equal((60m, 70m), (mucTieu.GetProperty("bat_dau").GetDecimal(), mucTieu.GetProperty("muc_tieu").GetDecimal()));
    }

    [Fact]
    public async Task Anh_chi_minh_toi_bi_an_voi_pt_va_pt_thay_so_anh_bi_an()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var rieng = TaoAnhTienDo(_hocVien);
        var choPt = TaoAnhTienDo(_hocVien);
        var anhCan = TaoAnhTienDo(_hocVien);
        var thuHaiTuanBa = ThuHai.AddDays(14);
        await GhiDuoc(_hocVien, id, LoaiNhiemVu.anh_co_the, new { anh_tep_tin_id = rieng }, GioVietNam(ThuHai, 7));
        // Ảnh kèm cân nặng không phải ảnh theo mốc.
        await GhiDuoc(
            _hocVien, id, LoaiNhiemVu.can_nang, new { can_nang_kg = 60, anh_tep_tin_id = anhCan }, GioVietNam(ThuHai, 8));
        var chiSo = await GhiDuoc(
            _hocVien, id, LoaiNhiemVu.anh_co_the, new { anh_tep_tin_id = choPt, che_do_xem_anh = "cho_pt" },
            GioVietNam(thuHaiTuanBa, 7));

        var cuaToi = await TienDo(_hocVien, id, GioVietNam(thuHaiTuanBa, 8));
        var cuaPt = await TienDo(_pt, id, GioVietNam(thuHaiTuanBa, 8), _hocVien);

        var anh = cuaToi.GetProperty("anh").EnumerateArray().ToList();
        Assert.Equal([1, 3], anh.Select(a => a.GetProperty("tuan").GetInt32()));
        Assert.Equal(["rieng_tu", "cho_pt"], anh.Select(a => Chu(a, "che_do_xem_anh")));
        Assert.Equal(0, cuaToi.GetProperty("so_anh_an").GetInt32());
        var thay = Assert.Single(cuaPt.GetProperty("anh").EnumerateArray().ToList());
        Assert.Equal(chiSo, thay.GetProperty("chi_so_id").GetGuid());
        Assert.StartsWith("https://fake.test/get/", Chu(thay, "url"));
        Assert.Equal(1, cuaPt.GetProperty("so_anh_an").GetInt32());
        // Không lộ gì của ảnh riêng tư, kể cả id tệp.
        Assert.DoesNotContain(rieng.ToString(), cuaPt.GetRawText());
        Assert.DoesNotContain(anhCan.ToString(), cuaPt.GetRawText());

        // Đổi về "Chỉ mình tôi" thì PT không còn thấy.
        Assert.Equal(HttpStatusCode.NoContent, (await DoiCheDoXem(_hocVien, chiSo, "rieng_tu")).StatusCode);
        var sau = await TienDo(_pt, id, GioVietNam(thuHaiTuanBa, 9), _hocVien);
        Assert.Empty(sau.GetProperty("anh").EnumerateArray());
        Assert.Equal(2, sau.GetProperty("so_anh_an").GetInt32());
    }

    [Fact]
    public async Task Ban_ghi_dinh_hai_anh_thi_pt_khong_thay_anh_nao_cua_ban_do()
    {
        var id = await TaoTuThuHai(_pt, _hocVien);
        var chiSo = await GhiDuoc(
            _hocVien, id, LoaiNhiemVu.anh_co_the,
            new { anh_tep_tin_id = TaoAnhTienDo(_hocVien), che_do_xem_anh = "cho_pt" }, GioVietNam(ThuHai, 7));
        // Như hai lần sửa cùng lúc (TODO(DB) ở ChiSoService): không biết ảnh nào đúng với chế độ đã chọn.
        var them = TaoAnhTienDo(_hocVien);
        var tep = Bang<tep_tin>().Find(them)!;
        tep.loai_doi_tuong = LoaiDoiTuongTepTin.chi_so_co_the;
        tep.doi_tuong_id = chiSo;
        tep.trang_thai = TrangThaiTepTin.da_lien_ket;
        Bang<tep_tin>().TryReplace(tep);

        var cuaPt = await TienDo(_pt, id, GioVietNam(ThuHai, 8), _hocVien);

        Assert.Empty(cuaPt.GetProperty("anh").EnumerateArray());
        Assert.Equal(1, cuaPt.GetProperty("so_anh_an").GetInt32());
    }

    [Fact]
    public async Task Nhan_xet_moi_nhat_la_cua_lan_danh_gia_gan_nhat()
    {
        var (id, mot, hai) = await CoHaiCheckIn();
        await DanhGia(_pt, hai, "dat", nhanXet: "Cố lên");
        await DanhGia(_pt, mot, "can_dieu_chinh", nhanXet: "Bổ sung ảnh");
        DoiLucDanhGia(hai, new DateTime(2026, 1, 1));
        DoiLucDanhGia(mot, new DateTime(2026, 1, 2));

        var nhanXet = (await TienDo(_hocVien, id, TruaThuTu)).GetProperty("nhan_xet_moi_nhat");

        Assert.Equal("Bổ sung ảnh", Chu(nhanXet, "nhan_xet"));
        Assert.Equal("Trần Đức Anh", Chu(nhanXet.GetProperty("nguoi_danh_gia"), "ten_hien_thi"));
        Assert.Equal(new DateTime(2026, 1, 2), nhanXet.GetProperty("ngay_danh_gia").GetDateTime());
    }

    private void DoiLucDanhGia(Guid checkInId, DateTime luc)
    {
        var nhatKy = Bang<nhat_ky_hoat_dong>().Find(checkInId)!;
        nhatKy.ngay_danh_gia = luc;
        Bang<nhat_ky_hoat_dong>().TryReplace(nhatKy);
    }

    [Fact]
    public async Task Chi_hoc_vien_do_va_nguoi_quan_ly_doc_duoc_tien_do()
    {
        var id = await TaoTuThuHai(_pt, _hocVien, _hocVien2);
        var bayGio = GioVietNam(ThuHai, 8);

        Assert.Equal(HttpStatusCode.OK, (await GoiTienDo(_hocVien, id, bayGio, _hocVien)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await GoiTienDo(_pt, id, bayGio, _hocVien2)).StatusCode);
        // Bạn cùng nhóm và người ngoài không xem được.
        Assert.Equal(HttpStatusCode.Forbidden, (await GoiTienDo(_hocVien2, id, bayGio, _hocVien)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await GoiTienDo(Guid.CreateVersion7(), id, bayGio)).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await GoiTienDo(Guid.CreateVersion7(), id, bayGio, _hocVien)).StatusCode);
        // Người quản lý không phải thành viên thì phải chọn học viên.
        Assert.Equal(HttpStatusCode.NotFound, (await GoiTienDo(_pt, id, bayGio)).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await GoiTienDo(_pt, id, bayGio, Guid.CreateVersion7())).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await GoiTienDo(_pt, Guid.CreateVersion7(), bayGio, _hocVien)).StatusCode);

        DoiTrangThaiLoTrinh(id, TrangThaiLoTrinh.hoan_thanh);
        Assert.Equal(HttpStatusCode.OK, (await GoiTienDo(_pt, id, bayGio, _hocVien)).StatusCode);
        Assert.Equal(HttpStatusCode.OK, (await GoiTienDo(_hocVien, id, bayGio)).StatusCode);
    }

    [Fact]
    public async Task Nguoi_chua_chap_nhan_loi_moi_chua_co_tien_do()
    {
        var id = (await Tao(_pt, Body(_hocVien))).GetProperty("id").GetGuid();

        Assert.Equal(HttpStatusCode.NotFound, (await GoiTienDo(_pt, id, DateTimeOffset.UtcNow, _hocVien)).StatusCode);
    }

    [Fact]
    public async Task Pt_cua_lo_trinh_nay_khong_thay_du_lieu_cua_hoc_vien_o_lo_trinh_khac()
    {
        var (khac, _, _) = await CoHaiCheckIn();
        Lay<DongHoThu>().CoDinh = null;
        var id = await TaoTuThuHai(_pt, _hocVien);

        var tienDo = await TienDo(_pt, id, TruaThuTu, _hocVien);

        Assert.NotEqual(khac, id);
        Assert.Equal(0, SoCheck(tienDo, "bua_an").DaCheck);
    }
}
