using GymBase.Base.Crud;
using GymBase.BLThongBao.BLDayThongBao;
using GymBase.DLThongBao.Contract;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.TaiKhoan;
using Microsoft.Extensions.Options;

namespace GymBase.BLThongBao.BLDotThongBao;

/// <summary>
/// Phát một đợt thông báo theo lô: mỗi lô tạo dòng <c>thong_bao</c> và ghi tiến độ trong cùng một giao dịch, nên tắt host giữa chừng
/// thì chạy tiếp được mà không ai nhận hai lần. Push do <c>ThongBaoDayWorker</c> gửi như mọi thông báo khác.
/// </summary>
public sealed class DotThongBaoGuiService(
    IDotThongBaoRepository dots,
    ITaiKhoanTraCuu taiKhoans,
    IGiaoDich giaoDich,
    TimeProvider timeProvider,
    IOptions<ThongBaoOptions> options)
{
    private const LoaiThongBao Loai = LoaiThongBao.he_thong;
    private const string LoaiDoiTuong = "dot_thong_bao";

    /// <summary>Phát lô kế tiếp của đợt cũ nhất chưa xong. Trả false khi không còn việc.</summary>
    public async Task<bool> BLPhatLoTiepAsync(CancellationToken ct)
    {
        if (await dots.DLFindChuaXongAsync(ct) is not { } dot)
        {
            return false;
        }

        var kichThuoc = Math.Max(1, options.Value.DotThongBaoBatchSize);
        var lo = await taiKhoans.BLLayIdDangHoatDongAsync(dot.con_tro, kichThuoc, ct);
        var nhan = await dots.DLLocTheoNhomAsync(lo, dot.nhom_nhan, ct);
        var daTat = await dots.DLFindDaTatAsync(nhan, Loai, ct);
        var now = timeProvider.GetUtcNow().UtcDateTime;
        DateTime? hoanTatLuc = lo.Count < kichThuoc ? now : null;
        var maChongTrung = $"he_thong:{dot.Id}";

        await giaoDich.ExecuteAsync(
            async giaoDichCt =>
            {
                var dongs = nhan.Select(id => TaoDong(dot, id, daTat.Contains(id), maChongTrung, now)).ToList();
                var soThem = dongs.Count == 0 ? 0 : await dots.DLThemThongBaoAsync(dongs, maChongTrung, giaoDichCt);
                if (!await dots.DLGhiTienDoAsync(dot, lo.Count == 0 ? dot.con_tro : lo[^1], soThem, hoanTatLuc, giaoDichCt))
                {
                    throw new InvalidOperationException($"Đợt thông báo {dot.Id} đang được tiến trình khác phát.");
                }
            },
            ct);
        return true;
    }

    private static thong_bao TaoDong(dot_thong_bao dot, Guid taiKhoanId, bool daTat, string maChongTrung, DateTime now) => new()
    {
        tai_khoan_id = taiKhoanId,
        loai_thong_bao = Loai,
        tieu_de = dot.tieu_de,
        noi_dung = dot.noi_dung,
        loai_doi_tuong = LoaiDoiTuong,
        doi_tuong_id = dot.Id,
        thoi_diem_du_kien = now,
        trang_thai_gui = TrangThaiGui.cho_gui,
        kenh = daTat ? KenhThongBao.chi_hop_thu : ThongBaoPolicy.KenhMacDinh(Loai),
        ma_chong_trung = maChongTrung,
        ngay_tao = now,
    };
}
