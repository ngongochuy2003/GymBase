using GymBase.DLBiz.MySql.DLNhanTin;
using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.IntegrationTests.MySql;

/// <summary>Phân trang hộp thư theo (ngay_cap_nhat, Id) trên MySQL thật.</summary>
[Trait("Category", "MySql")]
public sealed class MySqlHopThuTests
{
    [MySqlFact]
    public async Task Trung_ngay_cap_nhat_o_bien_trang_khong_sot_khong_lap()
    {
        await MySqlThat.SanSangAsync();
        var luc = new DateTime(2026, 12, 1, 8, 0, 0, DateTimeKind.Utc).AddTicks(1234560);
        await using var db = MySqlThat.TaoDb();
        var toi = new tai_khoan
        {
            ten_dang_nhap = "u" + Guid.NewGuid().ToString("N"),
            ho_ten = "Hop thu",
            vai_tro = "User",
            dang_hoat_dong = true,
            ngay_tao = luc,
        };
        db.Add(toi);
        for (var i = 0; i < 5; i++)
        {
            var hoiThoai = new cuoc_tro_chuyen
            {
                loai_cuoc_tro_chuyen = LoaiCuocTroChuyen.nhom,
                ten_nhom = $"Nhom {i}",
                ngay_tao = luc,
                ngay_cap_nhat = luc,
            };
            db.Add(hoiThoai);
            db.Add(new thanh_vien_cuoc_tro_chuyen
            {
                cuoc_tro_chuyen_id = hoiThoai.Id,
                tai_khoan_id = toi.Id,
                ngay_tham_gia = luc,
            });
        }

        await db.SaveChangesAsync();
        var repository = new CuocTroChuyenRepository(db);

        var daNhan = new List<Guid>();
        cuoc_tro_chuyen? cuoi = null;
        for (var i = 0; i < 3; i++)
        {
            var trang = await repository.DLGetHoiThoaiAsync(
                toi.Id, null, 2, cuoi?.ngay_cap_nhat, cuoi?.Id, CancellationToken.None);
            daNhan.AddRange(trang.Select(h => h.Id));
            cuoi = trang[^1];
        }

        Assert.Equal(5, daNhan.Count);
        Assert.Equal(5, daNhan.Distinct().Count());
    }
}
