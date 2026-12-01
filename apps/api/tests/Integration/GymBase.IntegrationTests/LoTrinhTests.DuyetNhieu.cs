using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;

namespace GymBase.IntegrationTests;

/// <summary>PT duyệt nhiều check-in một lần.</summary>
public sealed partial class LoTrinhTests
{
    private Task<HttpResponseMessage> DuyetNhieu(Guid nguoi, params (Guid Id, int PhienBan)[] cacBan)
    {
        Lay<DongHoThu>().CoDinh = null;
        return Client(nguoi).PostAsJsonAsync(
            $"{CheckIn}/duyet-nhieu",
            new { cac_check_in = cacBan.Select(b => new { id = b.Id, phien_ban = b.PhienBan }) });
    }

    private static async Task<(Guid[] DaDuyet, (Guid, string?)[] BoQua)> KetQuaDuyet(HttpResponseMessage response)
    {
        Assert.True(response.IsSuccessStatusCode, await response.Content.ReadAsStringAsync());
        var body = await response.Content.ReadFromJsonAsync<JsonElement>();
        return (
            body.GetProperty("da_duyet").EnumerateArray().Select(x => x.GetGuid()).ToArray(),
            body.GetProperty("bo_qua").EnumerateArray()
                .Select(x => (x.GetProperty("id").GetGuid(), Chu(x, "ly_do")))
                .ToArray());
    }

    [Fact]
    public async Task Duyet_nhieu_ban_thi_tung_ban_duoc_duyet_va_hoc_vien_duoc_bao()
    {
        var (_, mot, _) = await CoCheckInChoDuyet();
        var (_, hai, _) = await CoCheckInChoDuyet();

        var (daDuyet, boQua) = await KetQuaDuyet(await DuyetNhieu(_pt, (mot, 1), (hai, 1)));

        Assert.Equal([mot, hai], daDuyet);
        Assert.Empty(boQua);
        foreach (var id in daDuyet)
        {
            var xem = await XemCheckIn(_hocVien, id);
            Assert.Equal("dat", Chu(xem, "trang_thai"));
            Assert.Equal("Trần Đức Anh", Chu(xem.GetProperty("danh_gia"), "ten_nguoi_danh_gia"));
            Assert.Null(Chu(xem.GetProperty("danh_gia"), "nhan_xet"));
        }

        Assert.Empty(IdTrongHang(await HangCho(_pt)));
        Assert.Equal(2, ThongBao(_hocVien).Count(t => t.loai_thong_bao == LoaiThongBao.danh_gia));
    }

    [Fact]
    public async Task Ban_lech_phien_ban_da_danh_gia_hoac_lo_trinh_da_dong_thi_bo_qua_va_tra_ve()
    {
        var (_, duoc, _) = await CoCheckInChoDuyet();
        var (_, lech, _) = await CoCheckInChoDuyet();
        var (_, daDanhGia, _) = await CoCheckInChoDuyet();
        Duyet(daDanhGia, TrangThaiNhatKy.can_dieu_chinh);
        var (daDong, trongLoTrinhDong, _) = await CoCheckInChoDuyet();
        DoiTrangThaiLoTrinh(daDong, TrangThaiLoTrinh.hoan_thanh);

        var (daDuyet, boQua) = await KetQuaDuyet(await DuyetNhieu(
            _pt, (lech, 2), (duoc, 1), (daDanhGia, 1), (trongLoTrinhDong, 1)));

        Assert.Equal([duoc], daDuyet);
        Assert.Equal(
            [(lech, "CHECK_IN_CHANGED"), (daDanhGia, "CHECK_IN_REVIEWED"), (trongLoTrinhDong, "ROADMAP_CLOSED")],
            boQua);
        Assert.Equal("cho_kiem_tra", Chu(await XemCheckIn(_pt, lech), "trang_thai"));
        Assert.Equal("can_dieu_chinh", Chu(await XemCheckIn(_pt, daDanhGia), "trang_thai"));
        Assert.Equal("cho_kiem_tra", Chu(await XemCheckIn(_pt, trongLoTrinhDong), "trang_thai"));
    }

    [Theory]
    [InlineData(TrangThaiNhatKy.cho_kiem_tra, "CHECK_IN_CHANGED")]
    [InlineData(TrangThaiNhatKy.dat, "CHECK_IN_REVIEWED")]
    public async Task Ban_ghi_doi_dung_luc_duyet_nhieu_thi_bo_qua_ban_do(TrangThaiNhatKy chenNgang, string ma)
    {
        var (_, checkInId, _) = await CoCheckInChoDuyet();
        Lay<GiaLapSuCo>().SuaCheckInChenNgang = () =>
        {
            var nhatKy = Bang<nhat_ky_hoat_dong>().Find(checkInId)!;
            nhatKy.trang_thai = chenNgang;
            nhatKy.phien_ban = chenNgang == TrangThaiNhatKy.cho_kiem_tra ? 2 : 1;
            Bang<nhat_ky_hoat_dong>().TryReplace(nhatKy);
        };

        var (daDuyet, boQua) = await KetQuaDuyet(await DuyetNhieu(_pt, (checkInId, 1)));

        Assert.Empty(daDuyet);
        Assert.Equal([(checkInId, ma)], boQua);
        Assert.DoesNotContain(ThongBao(_hocVien), t => t.loai_thong_bao == LoaiThongBao.danh_gia);
    }

    [Fact]
    public async Task Co_ban_khong_phai_cua_pt_thi_ca_lan_duyet_bi_tu_choi()
    {
        var (_, cuaPt, _) = await CoCheckInChoDuyet();
        Lay<DongHoThu>().CoDinh = null;
        var tuTao = await TaoTuThuHai(_pt, _pt);
        var tuDuyet = await GuiDuoc(
            _pt, tuTao, NoiDung(Dong(tuTao, LoaiNhiemVu.bua_an), "da_an"), GioVietNam(ThuHai, 7));

        Assert.Equal(HttpStatusCode.Forbidden, (await DuyetNhieu(_pt, (cuaPt, 1), (tuDuyet, 1))).StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, (await DuyetNhieu(_hocVien, (cuaPt, 1))).StatusCode);
        Assert.Equal(
            HttpStatusCode.NotFound, (await DuyetNhieu(_pt, (cuaPt, 1), (Guid.CreateVersion7(), 1))).StatusCode);
        Assert.Equal("cho_kiem_tra", Chu(await XemCheckIn(_pt, cuaPt), "trang_thai"));
    }

    [Fact]
    public async Task Danh_sach_duyet_nhieu_phai_co_ban_khong_trung_va_toi_da_100()
    {
        var (_, checkInId, _) = await CoCheckInChoDuyet();

        foreach (var cacBan in new (Guid, int)[][]
        {
            [],
            [(checkInId, 1), (checkInId, 1)],
            Enumerable.Range(0, 101).Select(_ => (Guid.CreateVersion7(), 1)).ToArray(),
        })
        {
            Assert.Equal(
                (HttpStatusCode.BadRequest, "VALIDATION_FAILED"), await Loi(await DuyetNhieu(_pt, cacBan)));
        }
    }
}
