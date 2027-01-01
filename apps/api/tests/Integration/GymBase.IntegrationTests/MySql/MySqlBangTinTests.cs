using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.DLBiz.Contract;
using GymBase.DLBiz.MySql;
using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.IntegrationTests.MySql;

/// <summary>Truy vấn bảng tin tải theo con trỏ trên MySQL thật: quyền xem, thứ tự khi trùng ngày, không lặp khi có bài mới.</summary>
[Trait("Category", "MySql")]
public sealed class MySqlBangTinTests
{
    [MySqlFact]
    public async Task Tai_tiep_theo_con_tro_khong_lap_khong_sot_va_chi_thay_bai_duoc_xem()
    {
        await MySqlThat.SanSangAsync();
        var toi = await TaoNguoiAsync();
        var khac = await TaoNguoiAsync();
        // Ngày ở tương lai xa để các bài này chắc chắn đứng đầu, không lẫn với bài của test khác.
        var moc = DateTime.UtcNow.AddYears(5);
        var moi = await TaoBaiAsync(khac, moc.AddMinutes(3));
        var trungNgay = new[] { await TaoBaiAsync(khac, moc.AddMinutes(2)), await TaoBaiAsync(khac, moc.AddMinutes(2)) };
        await TaoBaiAsync(khac, moc.AddMinutes(2), CheDoHienThi.rieng_tu);
        await TaoBaiAsync(khac, moc.AddMinutes(2), CheDoHienThi.nguoi_theo_doi);
        var cuaToi = await TaoBaiAsync(toi, moc.AddMinutes(1), CheDoHienThi.rieng_tu);

        await using var db = MySqlThat.TaoDb();
        var repo = new BaiVietRepository(db);
        var trang1 = await repo.DLGetFeedAsync("for-you", toi, null, 0, 2, CancellationToken.None);
        // Bài đăng sau khi đã tải trang đầu: không được đẩy bài cũ xuống đoạn sau.
        await TaoBaiAsync(khac, moc.AddMinutes(4));
        var cuoi = trang1[^1];
        var trang2 = await repo.DLGetFeedAsync(
            "for-you", toi, new ConTroBaiViet(cuoi.ngay_dang!.Value, cuoi.Id), 0, 2, CancellationToken.None);

        var dong = trungNgay.OrderBy(id => id.ToString(), StringComparer.Ordinal).ToArray();
        Assert.Equal([moi, dong[0]], trang1.Select(b => b.Id));
        Assert.Equal([dong[1], cuaToi], trang2.Select(b => b.Id));

        // Dọn đi để bài ở tương lai không chen vào đầu bảng tin của test khác.
        db.RemoveRange(db.Set<bai_viet>().Where(b => b.tac_gia_id == toi || b.tac_gia_id == khac));
        await db.SaveChangesAsync();
    }

    [MySqlFact]
    public async Task Bai_cua_nguoi_da_chan_nhau_khong_hien_o_ca_hai_cach_tai()
    {
        await MySqlThat.SanSangAsync();
        var toi = await TaoNguoiAsync();
        var toiChan = await TaoNguoiAsync();
        var chanToi = await TaoNguoiAsync();
        var khac = await TaoNguoiAsync();
        var moc = DateTime.UtcNow.AddYears(6);
        await TaoBaiAsync(toiChan, moc.AddMinutes(3));
        await TaoBaiAsync(chanToi, moc.AddMinutes(2));
        var thay = await TaoBaiAsync(khac, moc.AddMinutes(1));

        await using var db = MySqlThat.TaoDb();
        db.AddRange(
            new chan_tai_khoan { nguoi_chan_id = toi, nguoi_bi_chan_id = toiChan, ngay_chan = DateTime.UtcNow },
            new chan_tai_khoan { nguoi_chan_id = chanToi, nguoi_bi_chan_id = toi, ngay_chan = DateTime.UtcNow });
        await db.SaveChangesAsync();

        var repo = new BaiVietRepository(db);
        var theoConTro = await repo.DLGetFeedAsync("for-you", toi, null, 0, 1, CancellationToken.None);
        var theoTrang = await repo.DLGetFeedPagingAsync("for-you", toi, new PagingRequest { page_size = 1 }, CancellationToken.None);

        Assert.Equal(thay, Assert.Single(theoConTro).Id);
        Assert.Equal(thay, Assert.Single(theoTrang.data).Id);

        db.RemoveRange(db.Set<bai_viet>().Where(b => b.tac_gia_id == toiChan || b.tac_gia_id == chanToi || b.tac_gia_id == khac));
        await db.SaveChangesAsync();
    }

    [MySqlFact]
    public async Task Bai_da_luu_tai_theo_con_tro_va_an_bai_khong_con_duoc_xem()
    {
        await MySqlThat.SanSangAsync();
        var toi = await TaoNguoiAsync();
        var khac = await TaoNguoiAsync();
        var dau = await TaoBaiAsync(khac, DateTime.UtcNow);
        var giua = await TaoBaiAsync(khac, DateTime.UtcNow);
        var an = await TaoBaiAsync(khac, DateTime.UtcNow, CheDoHienThi.rieng_tu);
        var luc = new DateTime(2026, 1, 1, 0, 0, 0, DateTimeKind.Utc);

        await using var db = MySqlThat.TaoDb();
        var repo = new BaiVietRepository(db);
        await repo.DLSavePostAsync(toi, dau, luc.AddMinutes(1), CancellationToken.None);
        await repo.DLSavePostAsync(toi, giua, luc.AddMinutes(2), CancellationToken.None);
        await repo.DLSavePostAsync(toi, giua, luc.AddMinutes(9), CancellationToken.None);
        await repo.DLSavePostAsync(toi, an, luc.AddMinutes(3), CancellationToken.None);

        var trang1 = Assert.Single(await repo.DLGetSavedAsync(toi, null, 1, CancellationToken.None));
        var trang2 = await repo.DLGetSavedAsync(toi, new ConTroDaLuu(trang1.ngay_luu, trang1.bai.Id), 5, CancellationToken.None);

        Assert.Equal(giua, trang1.bai.Id);
        Assert.Equal(dau, Assert.Single(trang2).bai.Id);

        await repo.DLUnsavePostAsync(toi, giua, CancellationToken.None);
        Assert.Equal([dau], await repo.DLGetSavedIdsAsync(toi, [dau, giua], CancellationToken.None));
    }

    [MySqlFact]
    public async Task Bai_chi_nguoi_theo_doi_chi_hien_voi_nguoi_theo_doi_va_tac_gia()
    {
        await MySqlThat.SanSangAsync();
        var ct = CancellationToken.None;
        var tacGia = await TaoNguoiAsync();
        var theoDoi = await TaoNguoiAsync();
        var nguoiLa = await TaoNguoiAsync();
        var congKhai = await TaoBaiAsync(tacGia, DateTime.UtcNow);
        var chiTheoDoi = await TaoBaiAsync(tacGia, DateTime.UtcNow, CheDoHienThi.nguoi_theo_doi);

        await using var db = MySqlThat.TaoDb();
        db.Add(new theo_doi { nguoi_theo_doi_id = theoDoi, nguoi_duoc_theo_doi_id = tacGia, ngay_theo_doi = DateTime.UtcNow });
        await db.SaveChangesAsync();
        var repo = new BaiVietRepository(db);

        Assert.Equal(1, await repo.DLCountByTacGiaAsync(tacGia, nguoiLa, ct));
        Assert.Equal(congKhai, Assert.Single(await repo.DLGetByTacGiaAsync(tacGia, nguoiLa, 10, ct)).Id);
        Assert.Equal([congKhai], await repo.DLFindViewableIdsAsync(nguoiLa, [congKhai, chiTheoDoi], ct));
        Assert.Equal([congKhai], await repo.DLFindViewableIdsAsync(null, [congKhai, chiTheoDoi], ct));
        Assert.Equal(2, await repo.DLCountByTacGiaAsync(tacGia, theoDoi, ct));
        Assert.Equal(2, (await repo.DLFindViewableIdsAsync(theoDoi, [congKhai, chiTheoDoi], ct)).Count);
        Assert.Equal(2, await repo.DLCountByTacGiaAsync(tacGia, tacGia, ct));
    }

    [MySqlFact]
    public async Task Xoa_luot_luu_va_tuong_tac_roi_moi_xoa_duoc_bai()
    {
        await MySqlThat.SanSangAsync();
        var ct = CancellationToken.None;
        var tacGia = await TaoNguoiAsync();
        var nguoiDoc = await TaoNguoiAsync();
        var bai = await TaoBaiAsync(tacGia, DateTime.UtcNow);

        await using var db = MySqlThat.TaoDb();
        var baiViets = new BaiVietRepository(db);
        var tuongTacs = new TuongTacBaiVietRepository(db);
        await baiViets.DLSavePostAsync(nguoiDoc, bai, DateTime.UtcNow, ct);
        var binhLuan = new tuong_tac_bai_viet
        {
            bai_viet_id = bai, tai_khoan_id = nguoiDoc, loai_tuong_tac = LoaiTuongTac.binh_luan, noi_dung = "Hay", ngay_tao = DateTime.UtcNow,
        };
        await tuongTacs.DLInsertAsync(binhLuan, ct);
        await tuongTacs.DLInsertAsync(
            new tuong_tac_bai_viet
            {
                bai_viet_id = bai, tai_khoan_id = tacGia, loai_tuong_tac = LoaiTuongTac.binh_luan, noi_dung = "Cảm ơn",
                tuong_tac_cha_id = binhLuan.Id, ngay_tao = DateTime.UtcNow,
            },
            ct);

        await Assert.ThrowsAsync<ConflictException>(() => baiViets.DLDeleteAsync(bai, ct));
        await new GymBase.Persistence.EfGiaoDich(db).ExecuteAsync(
            async c =>
            {
                await baiViets.DLDeleteSavesByPostIdAsync(bai, c);
                await tuongTacs.DLDeleteByPostIdAsync(bai, c);
                Assert.True(await baiViets.DLDeleteAsync(bai, c));
            },
            ct);

        Assert.Null(await baiViets.DLGetByIdAsync(bai, ct));
    }

    private static async Task<Guid> TaoNguoiAsync()
    {
        await using var db = MySqlThat.TaoDb();
        var tk = new tai_khoan
        {
            ten_dang_nhap = "u" + Guid.NewGuid().ToString("N"), ho_ten = "Người thử", vai_tro = "User", ngay_tao = DateTime.UtcNow,
        };
        db.Add(tk);
        await db.SaveChangesAsync();
        return tk.Id;
    }

    private static async Task<Guid> TaoBaiAsync(Guid tacGia, DateTime ngayDang, CheDoHienThi cheDo = CheDoHienThi.cong_khai)
    {
        await using var db = MySqlThat.TaoDb();
        var bai = new bai_viet
        {
            tac_gia_id = tacGia, noi_dung = "Bài thử", loai_bai_viet = LoaiBaiViet.van_ban, che_do_hien_thi = cheDo,
            trang_thai = TrangThaiBaiViet.da_dang, ngay_dang = ngayDang, ngay_tao = DateTime.UtcNow,
        };
        db.Add(bai);
        await db.SaveChangesAsync();
        return bai.Id;
    }
}
