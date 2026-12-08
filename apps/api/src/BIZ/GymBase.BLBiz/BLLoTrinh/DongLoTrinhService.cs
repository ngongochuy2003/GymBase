using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Entities;
using GymBase.Base.Exceptions;
using GymBase.Base.Validation;
using GymBase.BLBiz.BLTruyCap;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.Extensions.Logging;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>Người quản lý đóng sớm lộ trình; lộ trình qua ngày kết thúc thì tự hoàn thành.</summary>
public sealed class DongLoTrinhService(
    ILoTrinhRepository loTrinhs,
    TruyCapService truyCap,
    LoTrinhThongBaoService thongBao,
    IValidator<DongLoTrinhDto> validator,
    ICurrentUser currentUser,
    TimeProvider timeProvider,
    ILogger<DongLoTrinhService> logger)
{
    private const string LyDoHetThoiGian = "Hết thời gian";

    // Sau nửa đêm giờ Việt Nam một chút để chắc đã sang ngày mới.
    private static readonly TimeOnly GioChay = new(0, 5);

    /// <summary>Đóng lộ trình đang hoạt động với kết quả và lý do người quản lý chọn.</summary>
    /// <exception cref="ForbiddenException">Không phải người quản lý lộ trình.</exception>
    /// <exception cref="BusinessRuleException"><see cref="BizErrorCodes.RoadmapClosed"/>.</exception>
    public async Task BLDongLoTrinhAsync(Guid id, DongLoTrinhDto dto, CancellationToken cancellationToken)
    {
        var taiKhoanId = currentUser.UserId ?? throw new UnauthorizedException();
        var loTrinh = await loTrinhs.DLGetByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lộ trình.");
        truyCap.BLKiemTraNguoiQuanLy(loTrinh, taiKhoanId, "Chỉ người quản lý lộ trình đóng được.");
        if (loTrinh.trang_thai != TrangThaiLoTrinh.dang_hoat_dong)
        {
            throw DaDong();
        }

        await validator.ValidateOrThrowAsync(dto, cancellationToken);
        var ketQua = Enum.Parse<TrangThaiLoTrinh>(dto.ket_qua);
        // Request khác (hoặc job đêm) đóng trước thì DL không ghi gì.
        if (!await DongAsync(loTrinh, ketQua, dto.ly_do.Trim(), taiKhoanId, cancellationToken))
        {
            throw DaDong();
        }
    }

    /// <summary>
    /// Chuyển mọi lộ trình đang hoạt động đã qua ngày kết thúc (giờ Việt Nam) sang hoàn thành, người đóng để trống. Chạy
    /// lại không đóng hay báo thêm. Một lộ trình lỗi thì ghi log và làm tiếp các lộ trình còn lại.
    /// </summary>
    public async Task BLTuHoanThanhAsync(CancellationToken cancellationToken)
    {
        var homNay = LichNhiemVuCalculator.BLNgayVietNam(timeProvider.GetUtcNow().UtcDateTime);
        foreach (var loTrinh in await loTrinhs.DLFindDangHoatDongKetThucTruocAsync(homNay, cancellationToken))
        {
            try
            {
                await DongAsync(loTrinh, TrangThaiLoTrinh.hoan_thanh, LyDoHetThoiGian, null, cancellationToken);
            }
            catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
            {
                logger.LogError(ex, "Không tự hoàn thành được lộ trình {LoTrinhId}; thử lại ở lượt sau.", loTrinh.Id);
            }
        }
    }

    /// <summary>Thời gian từ <paramref name="bayGio"/> tới lượt job kế tiếp: 00:05 giờ Việt Nam.</summary>
    public static TimeSpan BLChoDenLuotSau(DateTimeOffset bayGio)
    {
        var homNay = LichNhiemVuCalculator.BLNgayVietNam(bayGio.UtcDateTime);
        var luot = new DateTimeOffset(homNay.ToDateTime(GioChay), LichNhiemVuCalculator.GioVietNam);
        return (luot > bayGio ? luot : luot.AddDays(1)) - bayGio;
    }

    /// <summary>
    /// Ghi việc đóng lộ trình, dùng chung cho mọi đường đóng. Trả các thành viên đã kết thúc để báo; null là lộ trình đã
    /// được đóng trước đó nên không ghi gì.
    /// </summary>
    internal static Task<IReadOnlyList<lo_trinh_thanh_vien>?> GhiDongAsync(
        ILoTrinhRepository loTrinhs,
        lo_trinh loTrinh,
        TrangThaiLoTrinh ketQua,
        string lyDo,
        Guid? nguoiDongId,
        string? tenNguoiSua,
        DateTime now,
        CancellationToken cancellationToken)
    {
        loTrinh.trang_thai = ketQua;
        loTrinh.ly_do_dong = lyDo;
        loTrinh.nguoi_dong_id = nguoiDongId;
        loTrinh.ngay_dong = now;
        loTrinh.MarkUpdated(tenNguoiSua, now);
        return loTrinhs.DLUpdateDongAsync(loTrinh, cancellationToken);
    }

    private async Task<bool> DongAsync(
        lo_trinh loTrinh, TrangThaiLoTrinh ketQua, string lyDo, Guid? nguoiDongId, CancellationToken cancellationToken)
    {
        var daKetThuc = await GhiDongAsync(
            loTrinhs, loTrinh, ketQua, lyDo, nguoiDongId, currentUser.UserName, timeProvider.GetUtcNow().UtcDateTime,
            cancellationToken);
        if (daKetThuc is null)
        {
            return false;
        }

        await thongBao.BLBaoDongAsync(loTrinh, daKetThuc);
        return true;
    }

    private static BusinessRuleException DaDong() =>
        new("Lộ trình đã đóng rồi.", BizErrorCodes.RoadmapClosed);
}
