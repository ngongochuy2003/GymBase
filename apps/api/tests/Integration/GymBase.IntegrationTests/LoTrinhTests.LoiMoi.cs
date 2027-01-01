using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.IntegrationTests;

/// <summary>"Lộ trình của tôi", tham gia, từ chối, tự thất bại và thông báo lời mời.</summary>
public sealed partial class LoTrinhTests
{
    private async Task<Guid> TaoId(Guid nguoiTao, params Guid[] hocVien) =>
        (await Tao(nguoiTao, Body(hocVien))).GetProperty("id").GetGuid();

    private async Task<(HttpStatusCode Status, string? Code)> TraLoi(Guid nguoi, Guid loTrinhId, string cach)
    {
        var response = await Client(nguoi).PostAsync($"{LoTrinh}/{loTrinhId}/{cach}", null);
        if (response.StatusCode == HttpStatusCode.NoContent)
        {
            return (response.StatusCode, null);
        }

        var json = await response.Content.ReadFromJsonAsync<JsonElement>();
        return (response.StatusCode, json.TryGetProperty("code", out var code) ? code.GetString() : null);
    }

    private static Guid[] Ids(JsonElement mang) => mang.EnumerateArray().Select(e => e.GetProperty("id").GetGuid()).ToArray();

    private thong_bao[] ThongBao(Guid nguoiNhan) =>
        Bang<thong_bao>().All().Where(t => t.tai_khoan_id == nguoiNhan).OrderBy(t => t.ngay_tao).ToArray();

    private void DoiTrangThaiLoTrinh(Guid id, TrangThaiLoTrinh trangThai)
    {
        var loTrinh = Bang<lo_trinh>().Find(id)!;
        loTrinh.trang_thai = trangThai;
        Bang<lo_trinh>().TryReplace(loTrinh);
    }

    private lo_trinh_thanh_vien ThanhVienCua(Guid loTrinhId, Guid hocVienId) =>
        Bang<lo_trinh_thanh_vien>().All().Single(t => t.lo_trinh_id == loTrinhId && t.hoc_vien_id == hocVienId);

    [Fact]
    public async Task Cua_toi_lo_trinh_vua_dong_len_dau_nhom_da_ket_thuc()
    {
        var dongTruoc = await TaoId(_hocVien, _hocVien);
        DoiTrangThaiLoTrinh(dongTruoc, TrangThaiLoTrinh.hoan_thanh);
        var dongSau = await TaoId(_hocVien, _hocVien);
        DoiTrangThaiLoTrinh(dongSau, TrangThaiLoTrinh.that_bai);
        var moc = new DateTime(2026, 12, 1, 0, 0, 0, DateTimeKind.Utc);
        foreach (var (id, luc) in new[] { (dongTruoc, moc), (dongSau, moc.AddDays(1)) })
        {
            var loTrinh = Bang<lo_trinh>().All().Single(l => l.Id == id);
            loTrinh.ngay_dong = luc;
            Bang<lo_trinh>().TryReplace(loTrinh);
        }

        var cuaToi = await Doc(_hocVien, "/cua-toi");

        Assert.Equal([dongSau, dongTruoc], Ids(cuaToi.GetProperty("da_ket_thuc")));
    }

    [Fact]
    public async Task Cua_toi_chia_loi_moi_dang_thuc_hien_va_da_ket_thuc()
    {
        var duocMoi = await TaoId(_pt, _hocVien);
        var tuTao = await TaoId(_hocVien, _hocVien);
        var daXong = await TaoId(_pt, _hocVien);
        await TraLoi(_hocVien, daXong, "tham-gia");
        DoiTrangThaiLoTrinh(daXong, TrangThaiLoTrinh.hoan_thanh);
        var thanhVien = ThanhVienCua(daXong, _hocVien);
        thanhVien.trang_thai = TrangThaiThanhVien.da_ket_thuc;
        Bang<lo_trinh_thanh_vien>().TryReplace(thanhVien);
        await TaoId(_pt, _hocVien2);

        var cuaToi = await Doc(_hocVien, "/cua-toi");

        Assert.Equal([duocMoi], Ids(cuaToi.GetProperty("loi_moi")));
        Assert.Equal([tuTao], Ids(cuaToi.GetProperty("dang_thuc_hien")));
        Assert.Equal([daXong], Ids(cuaToi.GetProperty("da_ket_thuc")));
        var loiMoi = cuaToi.GetProperty("loi_moi")[0];
        Assert.Equal("Trần Đức Anh", loiMoi.GetProperty("pt").GetProperty("ten_hien_thi").GetString());
        Assert.Equal(4, loiMoi.GetProperty("so_tuan").GetInt32());
        Assert.Equal(1, loiMoi.GetProperty("tuan_hien_tai").GetInt32());
        var cuaMinh = cuaToi.GetProperty("dang_thuc_hien")[0];
        Assert.True(cuaMinh.GetProperty("tu_tao").GetBoolean());
        Assert.Equal(JsonValueKind.Null, cuaMinh.GetProperty("pt").ValueKind);
    }

    [Fact]
    public async Task Nguoi_duoc_moi_xem_duoc_chi_tiet_ke_hoach_va_chi_thay_minh_trong_thanh_vien()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);

        var chiTiet = await Doc(_hocVien, $"/{id}");
        var keHoach = await Doc(_hocVien, $"/{id}/ke-hoach");

        Assert.Equal(["Minh Quân"], Chuoi(chiTiet.GetProperty("thanh_vien"), "ten_hien_thi"));
        Assert.Equal(JsonValueKind.Null, chiTiet.GetProperty("loi_nhan").ValueKind);
        Assert.Equal(["Bữa sáng"], Chuoi(keHoach.GetProperty("bua_an"), "ten"));
        Assert.Equal(2, keHoach.GetProperty("can_nang_moi_tuan").GetInt32());
        Assert.Equal(2, keHoach.GetProperty("anh_moi_may_tuan").GetInt32());
    }

    [Fact]
    public async Task Tham_gia_thi_thanh_vien_vao_tu_luc_chap_nhan()
    {
        var id = await TaoId(_pt, _hocVien);

        Assert.Equal((HttpStatusCode.NoContent, null), await TraLoi(_hocVien, id, "tham-gia"));

        var thanhVien = ThanhVienCua(id, _hocVien);
        Assert.Equal(TrangThaiThanhVien.tham_gia, thanhVien.trang_thai);
        Assert.NotNull(thanhVien.ngay_bat_dau);
        Assert.Equal(thanhVien.ngay_bat_dau, thanhVien.ngay_phan_hoi);
        var cuaToi = await Doc(_hocVien, "/cua-toi");
        Assert.Empty(Ids(cuaToi.GetProperty("loi_moi")));
        Assert.Equal([id], Ids(cuaToi.GetProperty("dang_thuc_hien")));
        Assert.Equal(["tham_gia"], Chuoi((await Doc(_pt, $"/{id}")).GetProperty("thanh_vien"), "trang_thai"));
    }

    [Fact]
    public async Task Dang_tham_gia_lo_trinh_khac_thi_khong_chap_nhan_them_duoc()
    {
        var dau = await TaoId(_pt, _hocVien);
        var sau = await TaoId(_pt, _hocVien);
        Assert.Equal((HttpStatusCode.NoContent, null), await TraLoi(_hocVien, dau, "tham-gia"));

        Assert.Equal(
            (HttpStatusCode.UnprocessableEntity, "ROADMAP_ALREADY_ACTIVE"), await TraLoi(_hocVien, sau, "tham-gia"));

        Assert.Equal(TrangThaiThanhVien.cho_chap_nhan, ThanhVienCua(sau, _hocVien).trang_thai);
        // Từ chối thì không bị chặn.
        Assert.Equal((HttpStatusCode.NoContent, null), await TraLoi(_hocVien, sau, "tu-choi"));
    }

    [Fact]
    public async Task Dang_tham_gia_lo_trinh_khac_thi_khong_tu_tao_them_duoc()
    {
        await TaoId(_hocVien, _hocVien);

        Assert.Equal(
            (HttpStatusCode.UnprocessableEntity, "ROADMAP_ALREADY_ACTIVE"),
            await ThuTao(_hocVien, Body(_hocVien)));
    }

    [Fact]
    public async Task Lo_trinh_cu_da_dong_thi_chap_nhan_va_tu_tao_duoc_lo_trinh_moi()
    {
        var cu = await TaoId(_pt, _hocVien);
        await TraLoi(_hocVien, cu, "tham-gia");
        DoiTrangThaiLoTrinh(cu, TrangThaiLoTrinh.hoan_thanh);

        var moi = await TaoId(_pt, _hocVien);

        Assert.Equal((HttpStatusCode.NoContent, null), await TraLoi(_hocVien, moi, "tham-gia"));
    }

    [Fact]
    public async Task Tu_choi_thi_loi_moi_mat_va_khong_xem_duoc_nua()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);

        Assert.Equal((HttpStatusCode.NoContent, null), await TraLoi(_hocVien, id, "tu-choi"));

        var thanhVien = ThanhVienCua(id, _hocVien);
        Assert.Equal(TrangThaiThanhVien.tu_choi, thanhVien.trang_thai);
        Assert.NotNull(thanhVien.ngay_phan_hoi);
        Assert.Null(thanhVien.ngay_bat_dau);
        var cuaToi = await Doc(_hocVien, "/cua-toi");
        Assert.Empty(Ids(cuaToi.GetProperty("loi_moi")));
        Assert.Empty(Ids(cuaToi.GetProperty("dang_thuc_hien")));
        Assert.Equal(HttpStatusCode.Forbidden, (await Client(_hocVien).GetAsync($"{LoTrinh}/{id}")).StatusCode);
        Assert.Equal("dang_hoat_dong", (await Doc(_pt, $"/{id}")).GetProperty("trang_thai").GetString());
    }

    [Theory]
    [InlineData("tham-gia")]
    [InlineData("tu-choi")]
    public async Task Chi_nguoi_duoc_moi_va_loi_moi_con_cho_moi_tra_loi_duoc(string cach)
    {
        var id = await TaoId(_pt, _hocVien);
        var tuTao = await TaoId(_hocVien2, _hocVien2);

        Assert.Equal(HttpStatusCode.Forbidden, (await TraLoi(_hocVien2, id, cach)).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await TraLoi(_pt, id, cach)).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await TraLoi(_hocVien, Guid.CreateVersion7(), cach)).Status);
        Assert.Equal(HttpStatusCode.Conflict, (await TraLoi(_hocVien2, tuTao, cach)).Status);

        await TraLoi(_hocVien, id, "tham-gia");
        Assert.Equal(HttpStatusCode.Conflict, (await TraLoi(_hocVien, id, cach)).Status);
        Assert.Equal(TrangThaiThanhVien.tham_gia, ThanhVienCua(id, _hocVien).trang_thai);
    }

    [Theory]
    [InlineData("tham-gia")]
    [InlineData("tu-choi")]
    public async Task Lo_trinh_da_dong_thi_khong_tra_loi_duoc(string cach)
    {
        var id = await TaoId(_pt, _hocVien);
        DoiTrangThaiLoTrinh(id, TrangThaiLoTrinh.that_bai);

        Assert.Equal((HttpStatusCode.UnprocessableEntity, "ROADMAP_CLOSED"), await TraLoi(_hocVien, id, cach));
        Assert.Equal(TrangThaiThanhVien.cho_chap_nhan, ThanhVienCua(id, _hocVien).trang_thai);
        Assert.Empty(Ids((await Doc(_hocVien, "/cua-toi")).GetProperty("loi_moi")));
    }

    [Fact]
    public async Task Tao_lo_trinh_thi_tung_nguoi_duoc_moi_nhan_thong_bao()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);
        await TaoId(_pt, _pt);

        foreach (var hocVien in new[] { _hocVien, _hocVien2 })
        {
            var thongBao = Assert.Single(ThongBao(hocVien));
            Assert.Equal(LoaiThongBao.loi_moi_lo_trinh, thongBao.loai_thong_bao);
            Assert.Equal("lo_trinh", thongBao.loai_doi_tuong);
            Assert.Equal(id, thongBao.doi_tuong_id);
        }

        Assert.Empty(ThongBao(_pt));
    }

    [Theory]
    [InlineData("tham-gia", "đã tham gia lộ trình")]
    [InlineData("tu-choi", "đã từ chối lời mời")]
    public async Task Pt_duoc_bao_khi_hoc_vien_tra_loi(string cach, string cauBao)
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);

        await TraLoi(_hocVien, id, cach);

        var thongBao = Assert.Single(ThongBao(_pt));
        Assert.Equal(LoaiThongBao.cap_nhat_lo_trinh, thongBao.loai_thong_bao);
        Assert.Equal(id, thongBao.doi_tuong_id);
        Assert.Contains($"Minh Quân {cauBao}", thongBao.tieu_de);
    }

    [Fact]
    public async Task Khong_con_ai_tham_gia_hay_cho_tra_loi_thi_lo_trinh_that_bai()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);
        await TraLoi(_hocVien, id, "tu-choi");
        Assert.Equal(TrangThaiLoTrinh.dang_hoat_dong, Bang<lo_trinh>().Find(id)!.trang_thai);

        await TraLoi(_hocVien2, id, "tu-choi");

        var loTrinh = Bang<lo_trinh>().Find(id)!;
        Assert.Equal(TrangThaiLoTrinh.that_bai, loTrinh.trang_thai);
        Assert.Equal("Không còn học viên tham gia", loTrinh.ly_do_dong);
        Assert.Null(loTrinh.nguoi_dong_id);
        Assert.NotNull(loTrinh.ngay_dong);
        // Hai lần từ chối và một lần báo lộ trình đã đóng.
        Assert.Equal(3, ThongBao(_pt).Length);
        Assert.Contains(ThongBao(_pt), t => t.noi_dung!.Contains("Không còn học viên tham gia"));
    }

    [Fact]
    public async Task Tu_choi_lai_sau_khi_buoc_dong_bi_lo_thi_lo_trinh_van_that_bai()
    {
        var id = await TaoId(_pt, _hocVien);
        var thanhVien = ThanhVienCua(id, _hocVien);
        thanhVien.trang_thai = TrangThaiThanhVien.tu_choi;
        Bang<lo_trinh_thanh_vien>().TryReplace(thanhVien);

        Assert.Equal(HttpStatusCode.Conflict, (await TraLoi(_hocVien, id, "tu-choi")).Status);

        Assert.Equal(TrangThaiLoTrinh.that_bai, Bang<lo_trinh>().Find(id)!.trang_thai);
    }

    [Fact]
    public async Task Con_nguoi_dang_tham_gia_thi_lo_trinh_van_chay()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);
        await TraLoi(_hocVien, id, "tham-gia");

        await TraLoi(_hocVien2, id, "tu-choi");

        Assert.Equal(TrangThaiLoTrinh.dang_hoat_dong, Bang<lo_trinh>().Find(id)!.trang_thai);
    }
}
