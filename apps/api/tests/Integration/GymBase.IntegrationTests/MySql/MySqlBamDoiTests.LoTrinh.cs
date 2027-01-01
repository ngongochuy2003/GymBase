using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.EntityFrameworkCore;

namespace GymBase.IntegrationTests.MySql;

public sealed partial class MySqlBamDoiTests
{
    private const string LoTrinh = Goc + "/lo-trinh";

    private static readonly DateOnly HomNay = DateOnly.FromDateTime(DateTime.UtcNow.AddHours(7));

    private static Dictionary<string, object?> LoTrinhMoi(params Guid[] hocVien) => new()
    {
        ["ten_lo_trinh"] = "Tăng cơ",
        ["muc_tieu"] = "tang_co",
        ["ngay_bat_dau"] = HomNay.ToString("yyyy-MM-dd"),
        ["so_tuan"] = 4,
        ["hoc_vien_ids"] = hocVien,
        ["bua_an"] = new[] { new { ten = "Bữa sáng", gio = "07:00" } },
        ["lich_tap"] = Array.Empty<object>(),
        ["can_nang_moi_tuan"] = 1,
    };

    /// <summary>Lộ trình đang chạy của một PT với một người ở trạng thái cho trước.</summary>
    private static async Task<Guid> LoTrinhCuaPtAsync(Guid pt, Guid hocVien, TrangThaiThanhVien trangThai)
    {
        await using var db = MySqlThat.TaoDb();
        var loTrinh = new lo_trinh
        {
            pt_id = pt,
            nguoi_tao_id = pt,
            loai_lo_trinh = LoaiLoTrinh.don,
            ten_lo_trinh = "Lộ trình thử",
            ngay_bat_dau = HomNay,
            ngay_ket_thuc = HomNay.AddDays(27),
            phien_ban = 1,
            trang_thai = TrangThaiLoTrinh.dang_hoat_dong,
            ngay_tao = DateTime.UtcNow,
        };
        db.Add(loTrinh);
        db.Add(new lo_trinh_thanh_vien
        {
            lo_trinh_id = loTrinh.Id,
            hoc_vien_id = hocVien,
            trang_thai = trangThai,
            ngay_moi = DateTime.UtcNow,
            ngay_bat_dau = trangThai == TrangThaiThanhVien.tham_gia ? DateTime.UtcNow.AddDays(-1) : null,
            ngay_tao = DateTime.UtcNow,
        });
        await db.SaveChangesAsync();
        return loTrinh.Id;
    }

    private static async Task XacMinhPtAsync(Guid taiKhoanId)
    {
        await using var db = MySqlThat.TaoDb();
        await db.Set<ho_so_nguoi_dung>().Where(h => h.tai_khoan_id == taiKhoanId)
            .ExecuteUpdateAsync(u => u.SetProperty(h => h.loai_nguoi_dung, LoaiNguoiDung.pt));
        db.Add(new ho_so_pt { ho_so_id = taiKhoanId, trang_thai_xac_minh = TrangThaiXacMinh.da_xac_minh });
        await db.SaveChangesAsync();
    }

    [MySqlFact]
    public async Task Bam_tao_lo_trinh_nhieu_lan_chi_co_mot_lo_trinh_dang_chay()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var toi = await MySqlDuLieuMau.TaiKhoanAsync();
            var client = await ClientAsync(toi);

            var ketQua = await CungLucAsync(3, () => client.PostAsJsonAsync(LoTrinh, LoTrinhMoi(toi)));

            await ChuaMaLoiAsync(ketQua, HttpStatusCode.UnprocessableEntity, "ROADMAP_ALREADY_ACTIVE");
            Assert.Equal([201, 422, 422], MaTrangThai(ketQua));
            await using var db = MySqlThat.TaoDb();
            Assert.Equal(1, await db.Set<lo_trinh>().CountAsync(l => l.nguoi_tao_id == toi));
        }
    }

    [MySqlFact]
    public async Task Nhan_hai_loi_moi_cung_luc_chi_vao_mot_lo_trinh()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var pt = await MySqlDuLieuMau.TaiKhoanAsync("PT");
            var toi = await MySqlDuLieuMau.TaiKhoanAsync();
            var a = await LoTrinhCuaPtAsync(pt, toi, TrangThaiThanhVien.cho_chap_nhan);
            var b = await LoTrinhCuaPtAsync(pt, toi, TrangThaiThanhVien.cho_chap_nhan);
            var client = await ClientAsync(toi);

            var ketQua = await Task.WhenAll(
                client.PostAsync($"{LoTrinh}/{a}/tham-gia", null), client.PostAsync($"{LoTrinh}/{b}/tham-gia", null));

            await ChuaMaLoiAsync(ketQua, HttpStatusCode.UnprocessableEntity, "ROADMAP_ALREADY_ACTIVE");
            Assert.Equal([204, 422], MaTrangThai(ketQua));
            await using var db = MySqlThat.TaoDb();
            Assert.Equal(1, await db.Set<lo_trinh_thanh_vien>()
                .CountAsync(t => t.hoc_vien_id == toi && t.trang_thai == TrangThaiThanhVien.tham_gia));
        }
    }

    [MySqlFact]
    public async Task Bam_nhan_loi_moi_hai_lan_thi_lan_sau_bao_da_tra_loi()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var toi = await MySqlDuLieuMau.TaiKhoanAsync();
            var id = await LoTrinhCuaPtAsync(await MySqlDuLieuMau.TaiKhoanAsync("PT"), toi, TrangThaiThanhVien.cho_chap_nhan);
            var client = await ClientAsync(toi);

            var ketQua = await CungLucAsync(3, () => client.PostAsync($"{LoTrinh}/{id}/tham-gia", null));

            await ChuaMaLoiAsync(ketQua, HttpStatusCode.Conflict, "Lời mời này đã được trả lời.");
            Assert.Equal([204, 409, 409], MaTrangThai(ketQua));
        }
    }

    [MySqlFact]
    public async Task Tu_tao_va_nhan_loi_moi_cung_luc_chi_vao_mot_lo_trinh()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var pt = await MySqlDuLieuMau.TaiKhoanAsync("PT");
            var toi = await MySqlDuLieuMau.TaiKhoanAsync();
            var loiMoi = await LoTrinhCuaPtAsync(pt, toi, TrangThaiThanhVien.cho_chap_nhan);
            var client = await ClientAsync(toi);

            var ketQua = await Task.WhenAll(
                client.PostAsync($"{LoTrinh}/{loiMoi}/tham-gia", null), client.PostAsJsonAsync(LoTrinh, LoTrinhMoi(toi)));

            await ChuaMaLoiAsync(ketQua, HttpStatusCode.UnprocessableEntity, "ROADMAP_ALREADY_ACTIVE");
            Assert.Single(ketQua, r => r.IsSuccessStatusCode);
        }
    }

    [MySqlFact]
    public async Task Moi_cung_mot_nguoi_nhieu_lan_thi_lan_sau_bao_da_moi()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var pt = await MySqlDuLieuMau.TaiKhoanAsync("PT");
            await XacMinhPtAsync(pt);
            var cu = await MySqlDuLieuMau.TaiKhoanAsync();
            var moi = await MySqlDuLieuMau.TaiKhoanAsync();
            await MySqlDuLieuMau.BanBeAsync(pt, moi);
            var id = await LoTrinhCuaPtAsync(pt, cu, TrangThaiThanhVien.tham_gia);
            var client = await ClientAsync(pt);

            var ketQua = await CungLucAsync(4, () => client.PostAsJsonAsync($"{LoTrinh}/{id}/moi", new { hoc_vien_id = moi }));

            await ChuaMaLoiAsync(ketQua, HttpStatusCode.UnprocessableEntity, "Người này đã được mời vào lộ trình.");
            Assert.Equal([204, 422, 422, 422], MaTrangThai(ketQua));
        }
    }

    [MySqlFact]
    public async Task Luu_nhap_lan_dau_ban_doi_thi_deu_thanh_cong_va_con_mot_nhap()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var toi = await MySqlDuLieuMau.TaiKhoanAsync();
            var client = await ClientAsync(toi);

            var ketQua = await CungLucAsync(4, () => client.PutAsJsonAsync(
                $"{LoTrinh}/nhap", new { du_lieu = new { a = 1 }, anh_tep_tin_ids = Array.Empty<Guid>() }));

            await TatCaThanhCongAsync(ketQua);
            await using var db = MySqlThat.TaoDb();
            Assert.Equal(1, await db.Set<lo_trinh_nhap>().CountAsync(n => n.nguoi_tao_id == toi));
        }
    }

    [MySqlFact]
    public async Task Ghi_can_nang_lan_dau_nhieu_lan_thi_chi_mot_dong()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var toi = await MySqlDuLieuMau.TaiKhoanAsync();
            var client = await ClientAsync(toi);
            await TatCaThanhCongAsync([await client.PostAsJsonAsync(LoTrinh, LoTrinhMoi(toi))]);
            var (loTrinhId, dongId) = await LichCanNangHomNayAsync(toi);

            var ketQua = await CungLucAsync(
                5, () => client.PutAsJsonAsync($"{LoTrinh}/{loTrinhId}/chi-so/{dongId}", new { can_nang_kg = 70.5 }));

            await TatCaThanhCongAsync(ketQua);
            await using var db = MySqlThat.TaoDb();
            Assert.Equal(1, await db.Set<chi_so_co_the>().CountAsync(c => c.hoc_vien_id == toi && c.lich_nhiem_vu_id == dongId));
            Assert.Equal(1, await db.Set<chi_so_co_the>().CountAsync(c => c.hoc_vien_id == toi && c.lo_trinh_thanh_vien_id == null));
        }
    }

    [MySqlFact]
    public Task Ghi_can_nang_o_lo_trinh_thi_ho_so_giu_chieu_cao_va_tinh_mot_lan_do() => KiemTraHoSoSauKhiGhiAsync(68.9, 0.4);

    [MySqlFact]
    public Task Ghi_can_nang_khong_doi_o_lo_trinh_van_tinh_mot_lan_do() => KiemTraHoSoSauKhiGhiAsync(68.5, 0);

    // Hồ sơ đang có 170 cm và 68,5 kg.
    private async Task KiemTraHoSoSauKhiGhiAsync(double canNang, double chenhLech)
    {
        var toi = await MySqlDuLieuMau.TaiKhoanAsync();
        var client = await ClientAsync(toi);
        await TatCaThanhCongAsync(
        [
            await client.PutAsJsonAsync($"{Goc}/ho-so", new
            {
                loai_nguoi_dung = "hoc_vien",
                ten_hien_thi = "Người thử",
                ngay_sinh = "1995-01-01",
                gioi_tinh = "nam",
                trinh_do_tap = "co_nen_tang",
                muc_tieu_tap_luyen = "tang_co",
                chieu_cao_cm = 170,
                can_nang_kg = 68.5,
            }),
            await client.PostAsJsonAsync(LoTrinh, LoTrinhMoi(toi)),
        ]);
        var (loTrinhId, dongId) = await LichCanNangHomNayAsync(toi);

        // Lưu lại trong ngày là sửa lần ghi đó, vẫn một lần đo.
        for (var lan = 0; lan < 2; lan++)
        {
            await TatCaThanhCongAsync(
                [await client.PutAsJsonAsync($"{LoTrinh}/{loTrinhId}/chi-so/{dongId}", new { can_nang_kg = canNang })]);
        }

        var hoSo = await client.GetFromJsonAsync<JsonElement>($"{Goc}/ho-so/{toi}");
        var chiSo = hoSo.GetProperty("chi_so_co_the");
        Assert.Equal(170, chiSo.GetProperty("chieu_cao_cm").GetDouble());
        Assert.Equal(canNang, chiSo.GetProperty("can_nang_kg").GetDouble());
        var tienDo = hoSo.GetProperty("tien_do");
        Assert.Equal(canNang, tienDo.GetProperty("can_nang_hien_tai_kg").GetDouble());
        Assert.Equal(chenhLech, tienDo.GetProperty("chenh_lech_can_nang_kg").GetDouble());
        Assert.Equal(2, tienDo.GetProperty("so_lan_do").GetInt32());
    }

    // Mở mọi thứ trong tuần để hôm nào chạy test cũng đến hạn.
    private static async Task<(Guid LoTrinhId, Guid DongId)> LichCanNangHomNayAsync(Guid nguoiTao)
    {
        await using var db = MySqlThat.TaoDb();
        var loTrinhId = (await db.Set<lo_trinh>().SingleAsync(l => l.nguoi_tao_id == nguoiTao)).Id;
        var dong = await db.Set<lich_nhiem_vu>()
            .SingleAsync(d => d.lo_trinh_id == loTrinhId && d.loai_nhiem_vu == LoaiNhiemVu.can_nang);
        dong.cac_thu_trong_tuan = [1, 2, 3, 4, 5, 6, 7];
        db.Update(dong);
        await db.SaveChangesAsync();
        return (loTrinhId, dong.Id);
    }
}
