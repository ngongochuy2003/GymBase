using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.Base.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.AspNetCore.Builder;
using Microsoft.AspNetCore.TestHost;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.DependencyInjection;

namespace GymBase.IntegrationTests.MySql;

/// <summary>Xóa và xem bài viết qua HTTP trên MySQL thật: khóa ngoại RESTRICT và quyền xem chỉ lộ đủ ở đây.</summary>
[Trait("Category", "MySql")]
public sealed class MySqlXoaBaiVietTests : IAsyncLifetime
{
    private const string BaiViet = "/api/v1/mob/baiviet";

    private WebApplication _app = null!;

    public async Task InitializeAsync()
    {
        if (MySqlThat.ChuoiKetNoi is null)
        {
            return;
        }

        await MySqlThat.SanSangAsync();
        _app = await TestApp.StartAsync(MySqlThat.ChuoiKetNoi);
    }

    public async Task DisposeAsync()
    {
        if (_app is not null)
        {
            await _app.DisposeAsync();
        }
    }

    private async Task<HttpClient> ClientAsync(Guid taiKhoanId)
    {
        var phien = await MySqlDuLieuMau.PhienAsync(taiKhoanId);
        var token = _app.Services.GetRequiredService<ITokenIssuer>()
            .CreateAccessToken(new AccessTokenRequest(taiKhoanId, "test.user", "User", phien));
        var client = _app.GetTestClient();
        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token.Token);
        return client;
    }

    private static async Task<Guid> TaoBaiAsync(Guid tacGia, CheDoHienThi cheDo = CheDoHienThi.cong_khai)
    {
        await using var db = MySqlThat.TaoDb();
        var bai = new bai_viet
        {
            tac_gia_id = tacGia, noi_dung = "Bài thử", loai_bai_viet = LoaiBaiViet.van_ban, che_do_hien_thi = cheDo,
            trang_thai = TrangThaiBaiViet.da_dang, ngay_dang = DateTime.UtcNow, ngay_tao = DateTime.UtcNow,
        };
        db.Add(bai);
        await db.SaveChangesAsync();
        return bai.Id;
    }

    [MySqlFact]
    public async Task Tac_gia_xoa_duoc_bai_co_luot_luu_thich_binh_luan_tra_loi_va_anh()
    {
        var tacGia = await MySqlDuLieuMau.TaiKhoanAsync();
        var nguoiDoc = await MySqlDuLieuMau.TaiKhoanAsync();
        var bai = await TaoBaiAsync(tacGia);
        var baiKhac = await TaoBaiAsync(tacGia);
        Guid tepId;
        await using (var db = MySqlThat.TaoDb())
        {
            tuong_tac_bai_viet TuongTac(Guid baiId, Guid ai, LoaiTuongTac loai, string? noiDung = null, Guid? cha = null) => new()
            {
                bai_viet_id = baiId, tai_khoan_id = ai, loai_tuong_tac = loai, noi_dung = noiDung, tuong_tac_cha_id = cha,
                ngay_tao = DateTime.UtcNow,
            };
            var binhLuan = TuongTac(bai, nguoiDoc, LoaiTuongTac.binh_luan, "Hay");
            db.AddRange(binhLuan, TuongTac(bai, nguoiDoc, LoaiTuongTac.thich), TuongTac(baiKhac, nguoiDoc, LoaiTuongTac.thich));
            await db.SaveChangesAsync();
            // Trả lời trỏ tới bình luận bằng khóa ngoại tự tham chiếu.
            db.Add(TuongTac(bai, tacGia, LoaiTuongTac.binh_luan, "Cảm ơn", binhLuan.Id));
            var tep = new tep_tin
            {
                nguoi_tai_len_id = tacGia, loai_doi_tuong = LoaiDoiTuongTepTin.bai_viet, doi_tuong_id = bai, muc_dich = "post",
                s3_bucket = "S3", s3_key = $"thu/{Guid.NewGuid():N}.jpg", loai_mime = "image/jpeg", kich_thuoc_byte = 10,
                trang_thai = TrangThaiTepTin.da_lien_ket, ngay_tao = DateTime.UtcNow,
            };
            db.Add(tep);
            await db.SaveChangesAsync();
            tepId = tep.Id;
        }

        var docClient = await ClientAsync(nguoiDoc);
        foreach (var id in new[] { bai, baiKhac })
        {
            var luu = await docClient.PostAsync($"{BaiViet}/{id}/luu", null);
            Assert.True(luu.IsSuccessStatusCode, await luu.Content.ReadAsStringAsync());
        }

        Assert.Equal(HttpStatusCode.Forbidden, (await docClient.DeleteAsync($"{BaiViet}/{bai}")).StatusCode);
        var xoa = await (await ClientAsync(tacGia)).DeleteAsync($"{BaiViet}/{bai}");

        Assert.True(xoa.IsSuccessStatusCode, await xoa.Content.ReadAsStringAsync());
        await using var sau = MySqlThat.TaoDb();
        Assert.False(await sau.Set<bai_viet>().AnyAsync(b => b.Id == bai));
        Assert.False(await sau.Set<tuong_tac_bai_viet>().AnyAsync(t => t.bai_viet_id == bai));
        var tepSau = await sau.Set<tep_tin>().SingleAsync(t => t.Id == tepId);
        Assert.Equal((TrangThaiTepTin.da_tai_len, (Guid?)null), (tepSau.trang_thai, tepSau.doi_tuong_id));
        // Bài khác của cùng tác giả giữ nguyên lượt thích và lượt lưu.
        Assert.Equal(1, await sau.Set<tuong_tac_bai_viet>().CountAsync(t => t.bai_viet_id == baiKhac));
        var daLuu = await docClient.GetFromJsonAsync<JsonElement>($"{BaiViet}/da-luu");
        Assert.Equal([baiKhac], daLuu.GetProperty("data").EnumerateArray().Select(b => b.GetProperty("id").GetGuid()));
    }

    [MySqlFact]
    public async Task Bai_chi_nguoi_theo_doi_khong_lo_o_ho_so_chi_tiet_va_luot_thich()
    {
        var tacGia = await MySqlDuLieuMau.TaiKhoanAsync();
        var theoDoi = await MySqlDuLieuMau.TaiKhoanAsync();
        var nguoiLa = await MySqlDuLieuMau.TaiKhoanAsync();
        var bai = await TaoBaiAsync(tacGia, CheDoHienThi.nguoi_theo_doi);
        await using (var db = MySqlThat.TaoDb())
        {
            db.Add(new theo_doi { nguoi_theo_doi_id = theoDoi, nguoi_duoc_theo_doi_id = tacGia, ngay_theo_doi = DateTime.UtcNow });
            await db.SaveChangesAsync();
        }

        async Task<(int SoBai, HttpStatusCode ChiTiet, HttpStatusCode Thich)> XemAsync(Guid nguoi)
        {
            var client = await ClientAsync(nguoi);
            var cuaTacGia = await client.GetFromJsonAsync<JsonElement>($"{BaiViet}/cua-tai-khoan/{tacGia}");
            return (
                cuaTacGia.GetArrayLength(),
                (await client.GetAsync($"{BaiViet}/{bai}")).StatusCode,
                (await client.PostAsync($"{BaiViet}/{bai}/thich", null)).StatusCode);
        }

        Assert.Equal((0, HttpStatusCode.NotFound, HttpStatusCode.NotFound), await XemAsync(nguoiLa));
        Assert.Equal((1, HttpStatusCode.OK, HttpStatusCode.OK), await XemAsync(theoDoi));
        Assert.Equal((1, HttpStatusCode.OK, HttpStatusCode.OK), await XemAsync(tacGia));
    }
}
