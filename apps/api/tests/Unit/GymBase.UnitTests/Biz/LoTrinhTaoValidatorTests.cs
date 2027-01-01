using GymBase.BLBiz.BLLoTrinh;

namespace GymBase.UnitTests.Biz;

public sealed class LoTrinhTaoValidatorTests
{
    private sealed class FixedTimeProvider(DateTimeOffset now) : TimeProvider
    {
        public override DateTimeOffset GetUtcNow() => now;
    }

    private static readonly DateTimeOffset BayGio = new(2026, 12, 30, 3, 0, 0, TimeSpan.Zero);

    private static readonly BuaAnTaoDto BuaSang = new("Bữa sáng", "07:00", null, null, null);

    private static readonly TuanTapTaoDto TuanMot = new(
        1, [new BuoiTapTaoDto(1, "Upper A", "17:30", null, 60, [new BaiTapTaoDto("Đẩy ngực", 4, null, null, null)])]);

    private static LoTrinhTaoDto Dto(
        string mucTieu = "tang_co",
        decimal? batDau = null,
        decimal? dich = null,
        List<BuaAnTaoDto>? buaAn = null,
        List<TuanTapTaoDto>? lichTap = null,
        int? canNangMoiTuan = null,
        int? anhMoiMayTuan = null) => new()
        {
            ten_lo_trinh = "Lộ trình",
            muc_tieu = mucTieu,
            ngay_bat_dau = new DateOnly(2026, 12, 31),
            so_tuan = 4,
            hoc_vien_ids = [Guid.CreateVersion7()],
            chi_so_muc_tieu = batDau is null ? null : "can_nang",
            gia_tri_bat_dau = batDau,
            gia_tri_muc_tieu = dich,
            bua_an = buaAn ?? [],
            lich_tap = lichTap ?? [],
            can_nang_moi_tuan = canNangMoiTuan,
            anh_moi_may_tuan = anhMoiMayTuan,
        };

    private static string[] Loi(LoTrinhTaoDto dto) =>
        new LoTrinhTaoValidator(new FixedTimeProvider(BayGio)).Validate(dto).Errors.Select(e => $"{e.PropertyName}: {e.ErrorMessage}").ToArray();

    [Theory]
    [InlineData("giam_mo", 68.5, 90.0)]
    [InlineData("giam_mo", 68.5, 68.5)]
    [InlineData("tang_co", 70.0, 60.0)]
    [InlineData("tang_co", 70.0, 70.0)]
    public void CanNang_NguocChieuMucTieu_BiTuChoi(string mucTieu, double batDau, double dich)
    {
        var loi = Assert.Single(Loi(Dto(mucTieu, (decimal)batDau, (decimal)dich, [BuaSang])));

        Assert.StartsWith("gia_tri_muc_tieu: Mục tiêu", loi);
    }

    [Theory]
    [InlineData("giam_mo", 90.0, 68.5)]
    [InlineData("tang_co", 60.0, 70.0)]
    [InlineData("suc_khoe", 60.0, 70.0)]
    [InlineData("suc_khoe", 70.0, 60.0)]
    public void CanNang_DungChieu_HoacMucTieuKhac_HopLe(string mucTieu, double batDau, double dich) =>
        Assert.Empty(Loi(Dto(mucTieu, (decimal)batDau, (decimal)dich, [BuaSang])));

    [Theory]
    [InlineData("")]
    [InlineData("   ")]
    public void BuaAn_TrongTen_BiTuChoi(string ten) =>
        Assert.Contains(
            Loi(Dto(buaAn: [new BuaAnTaoDto(ten, "07:00", null, null, null)])), loi => loi.EndsWith("Nhập tên bữa ăn.", StringComparison.Ordinal));

    [Fact]
    public void KhongCoNoiDung_BiTuChoi()
    {
        Assert.Contains(Loi(Dto()), loi => loi.StartsWith("bua_an: Thêm ít nhất", StringComparison.Ordinal));
        Assert.Contains(
            Loi(Dto(lichTap: [new TuanTapTaoDto(1, [])])), loi => loi.StartsWith("bua_an: Thêm ít nhất", StringComparison.Ordinal));
    }

    [Fact]
    public void MotLoaiNoiDung_LaDu()
    {
        Assert.Empty(Loi(Dto(buaAn: [BuaSang])));
        Assert.Empty(Loi(Dto(lichTap: [TuanMot])));
        Assert.Empty(Loi(Dto(canNangMoiTuan: 2)));
        Assert.Empty(Loi(Dto(anhMoiMayTuan: 2)));
    }

    public static TheoryData<string, List<BuaAnTaoDto>, List<TuanTapTaoDto>> PhanTuRong => new()
    {
        { "bữa ăn null", [null!], [] },
        { "danh sách bữa ăn null", null!, [TuanMot] },
        { "tuần null", [], [null!] },
        { "danh sách tuần null", [BuaSang], null! },
        { "buổi của tuần null", [], [new TuanTapTaoDto(1, null!)] },
        { "một buổi null", [], [new TuanTapTaoDto(1, [null!])] },
        { "bài tập null", [], [new TuanTapTaoDto(1, [new BuoiTapTaoDto(1, "Upper A", "17:30", null, 60, [null!])])] },
    };

    [Theory]
    [MemberData(nameof(PhanTuRong))]
    public void PhanTuRong_BaoLoiChuKhongNem(string moTa, List<BuaAnTaoDto> buaAn, List<TuanTapTaoDto> lichTap)
    {
        var dto = new LoTrinhTaoDto
        {
            ten_lo_trinh = "Lộ trình", muc_tieu = "tang_co", ngay_bat_dau = new DateOnly(2026, 12, 31), so_tuan = 4,
            hoc_vien_ids = [Guid.CreateVersion7()], bua_an = buaAn, lich_tap = lichTap,
        };

        Assert.True(Loi(dto).Length > 0, moTa);
    }

    [Fact]
    public void CauLoi_KhongLoTenTruong()
    {
        var dai = new string('a', 600);
        var dto = new LoTrinhTaoDto
        {
            ten_lo_trinh = dai, muc_tieu = "tang_co", mo_ta = dai, ngay_bat_dau = new DateOnly(2026, 12, 31), so_tuan = 4,
            hoc_vien_ids = [Guid.CreateVersion7()], can_nang_moi_tuan = 9,
            bua_an = [new BuaAnTaoDto(dai, "07:00", dai, -1, null)],
            lich_tap =
            [
                new TuanTapTaoDto(1,
                [
                    new BuoiTapTaoDto(8, dai, "17:30", dai, 60, [new BaiTapTaoDto(dai, 0, dai, "https://a.vn/" + dai, null)]),
                    new BuoiTapTaoDto(2, "", "17:30", null, 60, [new BaiTapTaoDto("Đẩy ngực", 4, null, null, null)]),
                ]),
            ],
        };

        var loi = new LoTrinhTaoValidator(new FixedTimeProvider(BayGio)).Validate(dto).Errors.Select(e => e.ErrorMessage).ToList();

        Assert.Equal(14, loi.Count);
        // Câu mặc định của FluentValidation bọc tên trường trong dấu nháy: 'kcal' phải có giá trị...
        Assert.DoesNotContain(loi, cau => cau.Contains('\'') || cau.Contains('_'));
    }
}
