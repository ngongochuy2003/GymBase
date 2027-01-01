using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.EntityFrameworkCore;

namespace GymBase.IntegrationTests.MySql;

public sealed partial class MySqlBamDoiTests
{
    private const string KetNoi = Goc + "/ket-noi";
    private const string LoiMoiHetCho = "Lời mời kết bạn không còn ở trạng thái chờ phản hồi.";

    private static async Task<Guid> LoiMoiKetBanAsync(Guid nguoiGui, Guid nguoiNhan)
    {
        await using var db = MySqlThat.TaoDb();
        var loiMoi = new ket_ban
        {
            nguoi_gui_id = nguoiGui,
            nguoi_nhan_id = nguoiNhan,
            trang_thai = TrangThaiKetBan.cho_phan_hoi,
            ngay_gui = DateTime.UtcNow,
        };
        db.Add(loiMoi);
        await db.SaveChangesAsync();
        return loiMoi.Id;
    }

    private static async Task CungTrangThaiAsync(HttpResponseMessage[] ketQua, string trangThai)
    {
        await TatCaThanhCongAsync(ketQua);
        foreach (var r in ketQua)
        {
            Assert.Equal(trangThai, (await r.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("trang_thai_ket_ban").GetString());
        }
    }

    [MySqlFact]
    public async Task Bam_theo_doi_nhieu_lan_thi_lan_nao_cung_thanh_cong()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var a = await MySqlDuLieuMau.TaiKhoanAsync("A");
            var b = await MySqlDuLieuMau.TaiKhoanAsync("B");
            var client = await ClientAsync(a);

            await TatCaThanhCongAsync(await CungLucAsync(4, () => client.PostAsync($"{KetNoi}/theo-doi/{b}", null)));
        }
    }

    [MySqlFact]
    public async Task Bam_chan_nhieu_lan_thi_lan_nao_cung_thanh_cong()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var a = await MySqlDuLieuMau.TaiKhoanAsync("A");
            var b = await MySqlDuLieuMau.TaiKhoanAsync("B");
            await MySqlDuLieuMau.BanBeAsync(a, b);
            var client = await ClientAsync(a);

            await TatCaThanhCongAsync(await CungLucAsync(4, () => client.PostAsync($"{KetNoi}/chan/{b}", null)));
        }
    }

    [MySqlFact]
    public async Task Bam_chap_nhan_ket_ban_nhieu_lan_thi_deu_la_ban_be_va_chi_bao_mot_lan()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var a = await MySqlDuLieuMau.TaiKhoanAsync("A");
            var b = await MySqlDuLieuMau.TaiKhoanAsync("B");
            var loiMoi = await LoiMoiKetBanAsync(a, b);
            var client = await ClientAsync(b);

            await CungTrangThaiAsync(
                await CungLucAsync(4, () => client.PostAsync($"{KetNoi}/loi-moi/{loiMoi}/chap-nhan", null)), "ban_be");

            await using var db = MySqlThat.TaoDb();
            Assert.Equal(1, await db.Set<thong_bao>().CountAsync(t => t.tai_khoan_id == a));
        }
    }

    [MySqlFact]
    public async Task Chap_nhan_va_huy_loi_moi_cung_luc_chi_mot_ben_thanh_cong()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var a = await MySqlDuLieuMau.TaiKhoanAsync("A");
            var b = await MySqlDuLieuMau.TaiKhoanAsync("B");
            var loiMoi = await LoiMoiKetBanAsync(a, b);
            var ca = await ClientAsync(a);
            var cb = await ClientAsync(b);

            var ketQua = await Task.WhenAll(
                cb.PostAsync($"{KetNoi}/loi-moi/{loiMoi}/chap-nhan", null), ca.DeleteAsync($"{KetNoi}/loi-moi/{loiMoi}"));

            await ChuaMaLoiAsync(ketQua, HttpStatusCode.UnprocessableEntity, LoiMoiHetCho);
            Assert.Equal([200, 422], MaTrangThai(ketQua));
            await using var db = MySqlThat.TaoDb();
            var trangThai = (await db.Set<ket_ban>().SingleAsync(k => k.Id == loiMoi)).trang_thai;
            Assert.Equal(ketQua[0].IsSuccessStatusCode ? TrangThaiKetBan.da_chap_nhan : TrangThaiKetBan.da_huy, trangThai);
        }
    }

    [MySqlFact]
    public async Task Chap_nhan_va_tu_choi_cung_luc_chi_mot_cai_thanh_cong()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var a = await MySqlDuLieuMau.TaiKhoanAsync("A");
            var b = await MySqlDuLieuMau.TaiKhoanAsync("B");
            var loiMoi = await LoiMoiKetBanAsync(a, b);
            var client = await ClientAsync(b);

            var ketQua = await Task.WhenAll(
                client.PostAsync($"{KetNoi}/loi-moi/{loiMoi}/chap-nhan", null),
                client.PostAsync($"{KetNoi}/loi-moi/{loiMoi}/tu-choi", null));

            await ChuaMaLoiAsync(ketQua, HttpStatusCode.UnprocessableEntity, LoiMoiHetCho);
            Assert.Equal([200, 422], MaTrangThai(ketQua));
        }
    }

    [MySqlFact]
    public async Task Hai_nguoi_moi_ket_ban_nhau_cung_luc_thi_nguoi_sau_duoc_bao_da_co_loi_moi()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var a = await MySqlDuLieuMau.TaiKhoanAsync("A");
            var b = await MySqlDuLieuMau.TaiKhoanAsync("B");
            var ca = await ClientAsync(a);
            var cb = await ClientAsync(b);

            var ketQua = await Task.WhenAll(
                ca.PostAsync($"{KetNoi}/ket-ban/{b}", null), cb.PostAsync($"{KetNoi}/ket-ban/{a}", null));

            await ChuaMaLoiAsync(ketQua, HttpStatusCode.Conflict, "Đã có lời mời kết bạn đang chờ phản hồi.");
            Assert.Equal([200, 409], MaTrangThai(ketQua));
        }
    }

    [MySqlFact]
    public async Task Hai_nguoi_cung_mo_hoi_thoai_thi_vao_mot_hoi_thoai()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var a = await MySqlDuLieuMau.TaiKhoanAsync("A");
            var b = await MySqlDuLieuMau.TaiKhoanAsync("B");
            var ca = await ClientAsync(a);
            var cb = await ClientAsync(b);

            var ketQua = await Task.WhenAll(
                ca.PostAsync($"{Goc}/tin-nhan/hoi-thoai/mo/{b}", null), cb.PostAsync($"{Goc}/tin-nhan/hoi-thoai/mo/{a}", null));

            await TatCaThanhCongAsync(ketQua);
            var ids = await Task.WhenAll(ketQua.Select(async r =>
                (await r.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid()));
            Assert.Equal(ids[0], ids[1]);
        }
    }

    [MySqlFact]
    public async Task Hoc_vien_duy_nhat_chan_pt_thi_lo_trinh_tu_dong_va_bao_pt()
    {
        var pt = await MySqlDuLieuMau.TaiKhoanAsync("PT");
        var hocVien = await MySqlDuLieuMau.TaiKhoanAsync("HV");
        var nguoiKhac = await MySqlDuLieuMau.TaiKhoanAsync("HV hai");
        var motNguoi = await LoTrinhCoNguoiAsync(pt, hocVien);
        var conNguoi = await LoTrinhCoNguoiAsync(pt, hocVien, nguoiKhac);
        var client = await ClientAsync(hocVien);

        await TatCaThanhCongAsync([await client.PostAsync($"{KetNoi}/chan/{pt}", null)]);

        await using var db = MySqlThat.TaoDb();
        var daDong = await db.Set<lo_trinh>().SingleAsync(l => l.Id == motNguoi);
        Assert.Equal(TrangThaiLoTrinh.that_bai, daDong.trang_thai);
        Assert.Equal("Không còn học viên tham gia", daDong.ly_do_dong);
        Assert.Null(daDong.nguoi_dong_id);
        Assert.Equal(TrangThaiLoTrinh.dang_hoat_dong, (await db.Set<lo_trinh>().SingleAsync(l => l.Id == conNguoi)).trang_thai);
        Assert.Equal(1, await db.Set<thong_bao>().CountAsync(t => t.tai_khoan_id == pt && t.doi_tuong_id == motNguoi));
    }

    private static async Task<Guid> LoTrinhCoNguoiAsync(Guid pt, params Guid[] hocViens)
    {
        await using var db = MySqlThat.TaoDb();
        var loTrinh = new lo_trinh
        {
            pt_id = pt,
            nguoi_tao_id = pt,
            loai_lo_trinh = LoaiLoTrinh.nhom,
            ten_lo_trinh = "Lộ trình thử",
            ngay_bat_dau = DateOnly.FromDateTime(DateTime.UtcNow),
            phien_ban = 1,
            trang_thai = TrangThaiLoTrinh.dang_hoat_dong,
            ngay_tao = DateTime.UtcNow,
        };
        db.Add(loTrinh);
        foreach (var id in hocViens)
        {
            db.Add(new lo_trinh_thanh_vien
            {
                lo_trinh_id = loTrinh.Id, hoc_vien_id = id, trang_thai = TrangThaiThanhVien.tham_gia, ngay_moi = DateTime.UtcNow,
                ngay_tao = DateTime.UtcNow,
            });
        }

        await db.SaveChangesAsync();
        return loTrinh.Id;
    }

    [MySqlFact]
    public async Task Ket_ban_hoac_theo_doi_tai_khoan_da_xoa_thi_bao_khong_con_ton_tai()
    {
        var toi = await MySqlDuLieuMau.TaiKhoanAsync("A");
        var daXoa = await MySqlDuLieuMau.TaiKhoanAsync("B");
        await using (var db = MySqlThat.TaoDb())
        {
            await db.Set<ho_so_nguoi_dung>().Where(h => h.tai_khoan_id == daXoa)
                .ExecuteUpdateAsync(s => s.SetProperty(h => h.ngay_xoa, DateTime.UtcNow));
        }

        var client = await ClientAsync(toi);
        foreach (var r in new[]
        {
            await client.PostAsync($"{KetNoi}/ket-ban/{daXoa}", null),
            await client.PostAsync($"{KetNoi}/theo-doi/{daXoa}", null),
        })
        {
            Assert.Equal(HttpStatusCode.NotFound, r.StatusCode);
            Assert.Contains("không còn tồn tại", (await r.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("detail").GetString());
        }
    }
}
