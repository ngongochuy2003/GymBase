using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;

namespace GymBase.IntegrationTests.MySql;

public sealed partial class MySqlBamDoiTests
{
    private static async Task<Guid> AnhDaTaiLenAsync(Guid chu)
    {
        await using var db = MySqlThat.TaoDb();
        var tep = new tep_tin
        {
            nguoi_tai_len_id = chu,
            muc_dich = "post",
            s3_bucket = "test",
            s3_key = "post/" + Guid.NewGuid().ToString("N"),
            loai_mime = "image/jpeg",
            kich_thuoc_byte = 100,
            trang_thai = TrangThaiTepTin.da_tai_len,
            ngay_tao = DateTime.UtcNow,
        };
        db.Add(tep);
        await db.SaveChangesAsync();
        return tep.Id;
    }

    private static async Task<Guid> BaiVietAsync(Guid tacGia)
    {
        await using var db = MySqlThat.TaoDb();
        var bai = new bai_viet
        {
            tac_gia_id = tacGia,
            noi_dung = "Bài thử",
            loai_bai_viet = LoaiBaiViet.van_ban,
            che_do_hien_thi = CheDoHienThi.cong_khai,
            trang_thai = TrangThaiBaiViet.da_dang,
            ngay_dang = DateTime.UtcNow,
            ngay_tao = DateTime.UtcNow,
        };
        db.Add(bai);
        await db.SaveChangesAsync();
        return bai.Id;
    }

    [MySqlFact]
    public async Task Bam_dang_nhieu_lan_cung_mot_anh_chi_ra_mot_bai()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var toi = await MySqlDuLieuMau.TaiKhoanAsync();
            var anh = await AnhDaTaiLenAsync(toi);
            var client = await ClientAsync(toi);

            var ketQua = await CungLucAsync(
                3, () => client.PostAsJsonAsync($"{Goc}/baiviet", new { noi_dung = "Có ảnh", file_ids = new[] { anh } }));

            await ChuaMaLoiAsync(ketQua, HttpStatusCode.BadRequest, "đã được dùng ở nơi khác");
            Assert.Equal([201, 400, 400], MaTrangThai(ketQua));
            await using var db = MySqlThat.TaoDb();
            Assert.Equal(1, await db.Set<bai_viet>().CountAsync(b => b.tac_gia_id == toi));
        }
    }

    [MySqlFact]
    public async Task Bam_thich_nhieu_lan_khong_loi_va_so_luot_dung()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var bai = await BaiVietAsync(await MySqlDuLieuMau.TaiKhoanAsync("Tác giả"));
            var client = await ClientAsync(await MySqlDuLieuMau.TaiKhoanAsync());

            // Năm lần bật/tắt liên tiếp thì lần cuối là đang thích, dù chạy theo thứ tự nào.
            var ketQua = await CungLucAsync(5, () => client.PostAsync($"{Goc}/baiviet/{bai}/thich", null));

            await TatCaThanhCongAsync(ketQua);
            await using var db = MySqlThat.TaoDb();
            Assert.Equal(1, await db.Set<tuong_tac_bai_viet>().CountAsync(t => t.bai_viet_id == bai && t.ngay_xoa == null));
        }
    }

    [MySqlFact]
    public async Task Bam_gui_bao_cao_nhieu_lan_chi_ra_mot_bao_cao()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var bai = await BaiVietAsync(await MySqlDuLieuMau.TaiKhoanAsync("Tác giả"));
            var toi = await MySqlDuLieuMau.TaiKhoanAsync();
            var client = await ClientAsync(toi);

            var ketQua = await CungLucAsync(4, () => client.PostAsJsonAsync(
                $"{Goc}/bao-cao", new { loai_doi_tuong = "bai_viet", doi_tuong_id = bai, ly_do = "spam" }));

            await ChuaMaLoiAsync(ketQua, HttpStatusCode.UnprocessableEntity, "REPORT_ALREADY_OPEN");
            Assert.Single(ketQua, r => r.IsSuccessStatusCode);
            await using var db = MySqlThat.TaoDb();
            Assert.Equal(1, await db.Set<bao_cao_vi_pham>().CountAsync(b => b.nguoi_bao_cao_id == toi));
        }
    }

    [MySqlFact]
    public async Task Hai_nguoi_luu_cung_ten_nguoi_dung_thi_nguoi_sau_duoc_bao_ten_da_dung()
    {
        for (var vong = 0; vong < SoVong; vong++)
        {
            var ten = "ten" + Guid.NewGuid().ToString("N")[..12];
            var ca = await ClientAsync(await MySqlDuLieuMau.TaiKhoanAsync("A"));
            var cb = await ClientAsync(await MySqlDuLieuMau.TaiKhoanAsync("B"));
            var body = new
            {
                loai_nguoi_dung = "hoc_vien",
                ten_hien_thi = "Người thử",
                ngay_sinh = "1995-01-01",
                gioi_tinh = "nam",
                trinh_do_tap = "co_nen_tang",
                muc_tieu_tap_luyen = "tang_co",
                chieu_cao_cm = 170,
                can_nang_kg = 65,
                ten_nguoi_dung = ten,
            };

            var ketQua = await Task.WhenAll(ca.PutAsJsonAsync($"{Goc}/ho-so", body), cb.PutAsJsonAsync($"{Goc}/ho-so", body));

            await ChuaMaLoiAsync(ketQua, HttpStatusCode.Conflict, "Tên người dùng này đã được sử dụng.");
            Assert.Single(ketQua, r => r.IsSuccessStatusCode);
        }
    }

    [MySqlFact]
    public async Task Bam_dang_ky_nhieu_lan_thi_lan_sau_bao_email_da_dung()
    {
        var email = $"a{Guid.NewGuid():N}@example.com";
        var client = _app.GetTestClient();

        var ketQua = await CungLucAsync(3, () => client.PostAsJsonAsync(
            $"{Goc}/auth/register", new { ho_ten = "Người thử", email, mat_khau = "MatKhau@123", dong_y_dieu_khoan = true }));

        await ChuaMaLoiAsync(ketQua, HttpStatusCode.Conflict, "USER_EMAIL_TAKEN");
        Assert.Single(ketQua, r => r.IsSuccessStatusCode);
    }

    [MySqlFact]
    public async Task So_binh_luan_khop_danh_sach_sau_khi_chan()
    {
        var tacGia = await MySqlDuLieuMau.TaiKhoanAsync("Tác giả");
        var khac = await MySqlDuLieuMau.TaiKhoanAsync("Khác");
        var bai = await BaiVietAsync(tacGia);
        var client = await ClientAsync(tacGia);
        await TatCaThanhCongAsync(
        [
            await (await ClientAsync(khac)).PostAsJsonAsync($"{Goc}/baiviet/{bai}/binh-luan", new { noi_dung = "Hay" }),
            await client.PostAsync($"{KetNoi}/chan/{khac}", null),
        ]);

        var doc = await client.GetFromJsonAsync<JsonElement>($"{Goc}/baiviet/{bai}");
        var binhLuan = await client.GetFromJsonAsync<JsonElement>($"{Goc}/baiviet/{bai}/binh-luan");

        Assert.Equal(binhLuan.GetArrayLength(), doc.GetProperty("so_binh_luan").GetInt32());
    }

    [MySqlFact]
    public async Task Lien_ket_la_url_tran_cua_app_cu_luu_va_doc_lai_nguyen_ven()
    {
        var toi = await MySqlDuLieuMau.TaiKhoanAsync();
        var client = await ClientAsync(toi);
        foreach (var lienKet in new[] { "https://gymbase.vn/a?b=\"1\"", "{\"tiktok\": \"b\", \"website\": \"\", \"instagram\": \"a\"}" })
        {
            var luu = await client.PutAsJsonAsync($"{Goc}/ho-so", new
            {
                loai_nguoi_dung = "pt",
                chuyen_mon = new[] { "tang_co" },
                so_nam_kinh_nghiem = 3,
                lien_ket = lienKet,
            });

            await TatCaThanhCongAsync([luu]);
            Assert.Equal(lienKet, (await client.GetFromJsonAsync<JsonElement>($"{Goc}/ho-so")).GetProperty("lien_ket").GetString());
        }
    }

    [MySqlFact]
    public async Task Page_rat_lon_tra_trang_rong()
    {
        var client = await ClientAsync(await MySqlDuLieuMau.TaiKhoanAsync());

        foreach (var duong in new[] { "baiviet", "ban-be", "check-in/cho-duyet", "pt", "lo-trinh/quan-ly" })
        {
            var response = await client.GetAsync($"{Goc}/{duong}?page={int.MaxValue}");

            Assert.True(response.IsSuccessStatusCode, $"{duong}: {await response.Content.ReadAsStringAsync()}");
        }
    }

    [MySqlFact]
    public async Task Chi_bao_cao_duoc_noi_dung_minh_xem_duoc()
    {
        var a = await MySqlDuLieuMau.TaiKhoanAsync("A");
        var b = await MySqlDuLieuMau.TaiKhoanAsync("B");
        var nguoiNgoai = await ClientAsync(await MySqlDuLieuMau.TaiKhoanAsync("Người ngoài"));
        var ca = await ClientAsync(a);
        var baiRiengTu = await (await ca.PostAsJsonAsync($"{Goc}/baiviet", new { noi_dung = "Riêng", che_do_hien_thi = "rieng_tu" }))
            .Content.ReadFromJsonAsync<JsonElement>();
        var baiCongKhai = await BaiVietAsync(a);
        var gui = await ca.PostAsJsonAsync(
            $"{Goc}/tin-nhan/gui", new { nguoi_nhan_id = b, ma_tin_nhan_client = Guid.NewGuid(), noi_dung = "Chào" });
        await TatCaThanhCongAsync([gui]);
        var tin = (await gui.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("id").GetGuid();

        Task<HttpResponseMessage> BaoCao(HttpClient client, string loai, Guid id) => client.PostAsJsonAsync(
            $"{Goc}/bao-cao", new { loai_doi_tuong = loai, doi_tuong_id = id, ly_do = "spam" });

        Assert.Equal(HttpStatusCode.NotFound, (await BaoCao(nguoiNgoai, "bai_viet", baiRiengTu.GetProperty("id").GetGuid())).StatusCode);
        Assert.Equal(HttpStatusCode.NotFound, (await BaoCao(nguoiNgoai, "tin_nhan", tin)).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await BaoCao(nguoiNgoai, "bai_viet", baiCongKhai)).StatusCode);
        Assert.Equal(HttpStatusCode.Created, (await BaoCao(await ClientAsync(b), "tin_nhan", tin)).StatusCode);
    }

    [MySqlFact]
    public async Task Gui_lai_binh_luan_cung_ma_thi_chi_co_mot_binh_luan()
    {
        var toi = await MySqlDuLieuMau.TaiKhoanAsync();
        var bai = await BaiVietAsync(toi);
        var client = await ClientAsync(toi);
        var ma = Guid.CreateVersion7();

        var ketQua = await CungLucAsync(
            3, () => client.PostAsJsonAsync($"{Goc}/baiviet/{bai}/binh-luan", new { noi_dung = "Hay quá", ma_binh_luan_client = ma }));

        await TatCaThanhCongAsync(ketQua);
        await using var db = MySqlThat.TaoDb();
        var binhLuan = Assert.Single(await db.Set<tuong_tac_bai_viet>().Where(t => t.bai_viet_id == bai).ToListAsync());
        Assert.Equal(ma, binhLuan.Id);
    }

    [MySqlFact]
    public async Task Xoa_duoc_tep_chua_gan_da_co_viec_va_ket_qua_kiem_duyet()
    {
        var toi = await MySqlDuLieuMau.TaiKhoanAsync();
        var tep = await AnhDaTaiLenAsync(toi);
        await using (var db = MySqlThat.TaoDb())
        {
            db.Add(new kiem_duyet_job { tep_tin_id = tep, object_version_hash = "v1", ngay_tao = DateTime.UtcNow });
            db.Add(new ket_qua_kiem_duyet
            {
                tep_tin_id = tep, model_version = "m", quyet_dinh = QuyetDinhKiemDuyet.da_duyet, ngay_duyet = DateTime.UtcNow,
            });
            await db.SaveChangesAsync();
        }

        var client = await ClientAsync(toi);
        await TatCaThanhCongAsync([await client.DeleteAsync($"{Goc}/files/{tep}")]);

        await using var sau = MySqlThat.TaoDb();
        Assert.False(await sau.Set<tep_tin>().AnyAsync(t => t.Id == tep));
        Assert.False(await sau.Set<kiem_duyet_job>().AnyAsync(j => j.tep_tin_id == tep));
        Assert.False(await sau.Set<ket_qua_kiem_duyet>().AnyAsync(k => k.tep_tin_id == tep));
    }
}
