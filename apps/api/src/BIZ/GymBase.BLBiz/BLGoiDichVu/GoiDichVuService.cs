using GymBase.Base.Exceptions;
using GymBase.DLBiz.Contract.DLGoiDichVu;
using GymBase.DLBiz.Contract.DLLoTrinh;

namespace GymBase.BLBiz.BLGoiDichVu;

/// <summary>
/// Nơi duy nhất kiểm hạn mức theo gói: gói còn hiệu lực của tài khoản, không có thì gói <c>free</c>. Cột hạn mức null là
/// không giới hạn. Vượt hạn mức chỉ chặn tạo mới.
/// </summary>
public sealed class GoiDichVuService(IGoiDichVuRepository gois, ILoTrinhRepository loTrinhs, TimeProvider timeProvider)
{
    /// <summary>Mã gói dùng khi tài khoản chưa được gán gói nào.</summary>
    public const string GoiMacDinh = "free";

    /// <exception cref="BusinessRuleException"><see cref="BizErrorCodes.RoadmapQuotaExceeded"/>: gói không cho tạo thêm.</exception>
    public async Task BLKiemHanMucTaoLoTrinhAsync(Guid taiKhoanId, bool tuTao, int soTuan, CancellationToken cancellationToken)
    {
        var goi = await gois.DLFindDangDungAsync(taiKhoanId, timeProvider.GetUtcNow().UtcDateTime, cancellationToken)
            ?? await gois.DLFindByMaAsync(GoiMacDinh, cancellationToken);
        // Database chưa có gói free (migration ThemGoiDichVu tạo sẵn) thì coi như không giới hạn.
        if (goi is null)
        {
            return;
        }

        if (tuTao)
        {
            if (soTuan > goi.so_tuan_tu_tao_toi_da)
            {
                throw Vuot($"Gói của bạn chỉ cho tự tạo lộ trình tối đa {goi.so_tuan_tu_tao_toi_da} tuần.");
            }

            if (goi.so_lo_trinh_tu_tao_toi_da is { } toiDaTuTao
                && await loTrinhs.DLCountTuTaoAsync(taiKhoanId, cancellationToken) >= toiDaTuTao)
            {
                throw Vuot("Bạn đã dùng hết số lộ trình tự tạo của gói.");
            }
        }
        else if (goi.so_lo_trinh_pt_toi_da is { } toiDaPt
            && await loTrinhs.DLCountPtDangHoatDongAsync(taiKhoanId, cancellationToken) >= toiDaPt)
        {
            throw Vuot("Bạn đã đạt số lộ trình đang hoạt động tối đa của gói.");
        }
    }

    private static BusinessRuleException Vuot(string detail) => new(detail, BizErrorCodes.RoadmapQuotaExceeded);
}
