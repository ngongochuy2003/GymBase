using GymBase.BLBiz.BLKiemDuyet;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.KiemDuyet;
using GymBase.ModuleContracts.ThongBao;
using GymBase.TestDoubles;
using Microsoft.Extensions.Logging.Abstractions;

namespace GymBase.UnitTests.Biz;

public sealed class KiemDuyetHoanTatHandlerTests
{
    private const string TieuChuanCongDong = "tiêu chuẩn cộng đồng";

    private sealed class ThongBaoGhiLai : IThongBaoTao
    {
        public List<TaoThongBaoRequest> DaTao { get; } = [];

        public Task<Guid> BLTaoAsync(TaoThongBaoRequest request, CancellationToken ct = default)
        {
            DaTao.Add(request);
            return Task.FromResult(Guid.CreateVersion7());
        }

        public Task<int> BLHuyChoGuiAsync(IReadOnlyCollection<Guid> taiKhoanIds, string maChongTrung, CancellationToken ct = default) =>
            Task.FromResult(0);

        public Task<int> BLHuyChoGuiTheoDoiTuongAsync(Guid taiKhoanId, string loaiDoiTuong, Guid doiTuongId, CancellationToken ct = default) =>
            Task.FromResult(0);
    }

    private static async Task<string> NoiDungKhiTuChoiAsync(string? maLyDo)
    {
        var baiViets = new InMemoryBaiVietRepository(new InMemoryStore<bai_viet>());
        var baiViet = new bai_viet { tac_gia_id = Guid.NewGuid(), trang_thai = TrangThaiBaiViet.da_dang };
        await baiViets.DLInsertAsync(baiViet, CancellationToken.None);
        var thongBaos = new ThongBaoGhiLai();
        var handler = new KiemDuyetHoanTatHandler(
            baiViets,
            new InMemoryHoSoNguoiDungRepository(new InMemoryHoSoNguoiDungStore(), new InMemoryChiSoCoTheStore()),
            NullLogger<KiemDuyetHoanTatHandler>.Instance,
            thongBaos);

        await handler.BLXuLyKetQuaKiemDuyetAsync(new SuKienKiemDuyetTepTin(
            Guid.NewGuid(), baiViet.tac_gia_id, nameof(LoaiDoiTuongTepTin.bai_viet), baiViet.Id, "post",
            nameof(TrangThaiKiemDuyet.tu_choi), maLyDo));

        return Assert.Single(thongBaos.DaTao).NoiDung!;
    }

    [Theory]
    [InlineData("VIDEO_TOO_LONG", "thời lượng")]
    [InlineData("VIDEO_RESOLUTION_TOO_HIGH", "độ phân giải")]
    [InlineData("CORRUPT_IMAGE", "hỏng")]
    [InlineData("MEDIA_INVALID", "kỹ thuật")]
    public async Task Loi_ky_thuat_ghi_dung_ly_do_va_khong_noi_vi_pham(string maLyDo, string coChu)
    {
        var noiDung = await NoiDungKhiTuChoiAsync(maLyDo);

        Assert.Contains(coChu, noiDung);
        Assert.DoesNotContain(TieuChuanCongDong, noiDung);
    }

    [Theory]
    [InlineData("NSFW")]
    [InlineData(null)]
    public async Task Noi_dung_vi_pham_van_noi_vi_pham(string? maLyDo) =>
        Assert.Contains(TieuChuanCongDong, await NoiDungKhiTuChoiAsync(maLyDo));
}
