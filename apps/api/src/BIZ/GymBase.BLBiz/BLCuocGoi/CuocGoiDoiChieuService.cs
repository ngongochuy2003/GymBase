using GymBase.DLBiz.Contract.DLCuocGoi;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.CuocGoi;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.BLBiz.BLCuocGoi;

/// <summary>Số lần đối chiếu liên tiếp không hỏi được LiveKit. Singleton vì worker tạo scope mới mỗi lượt.</summary>
public sealed class TinhTrangLiveKit
{
    private int _soLanLoi;

    public int SoLanLoiLienTiep => Volatile.Read(ref _soLanLoi);

    public int GhiLoi() => Interlocked.Increment(ref _soLanLoi);

    public void GhiThanhCong() => Volatile.Write(ref _soLanLoi, 0);
}

/// <summary>
/// Việc nền giữ cuộc gọi không bị kẹt khi mất mạng, rớt webhook hay LiveKit lỗi (docs/architecture/nhan-tin-goi-dien.md, mục 2.10):
/// kết thúc cuộc gọi có người mất kết nối quá hạn, đối chiếu cuộc gọi đang nói với danh sách phòng của LiveKit, và đóng cuộc gọi
/// với kết quả lỗi khi LiveKit không trả lời nhiều lần liên tiếp. Chat không đi qua LiveKit nên không bị ảnh hưởng.
/// </summary>
public sealed class CuocGoiDoiChieuService(
    ICuocGoiRepository cuocGoiRepository,
    CuocGoiService cuocGoiService,
    IPhongGoi phongGoi,
    TinhTrangLiveKit tinhTrang,
    TimeProvider timeProvider,
    IOptions<CuocGoiOptions> options,
    ILogger<CuocGoiDoiChieuService> logger)
{
    private const int SoMoiLuot = 200;

    private DateTime UtcNow => timeProvider.GetUtcNow().UtcDateTime;

    /// <summary>
    /// Người đang nói mất kết nối quá <see cref="CuocGoiOptions.MatKetNoiToiDaGiay"/> thì cuộc gọi 1-1 kết thúc (<c>hoan_thanh</c>); cuộc
    /// gọi nhóm chỉ cho người đó rời, kết thúc khi không còn ai.
    /// Webhook <c>participant_left</c> có thể đến muộn hơn lần nối lại, nên trước khi kết thúc hỏi LiveKit xem người đó có đang ở
    /// phòng không; có thì chỉ xóa mốc mất kết nối. Trả số cuộc đã kết thúc.
    /// </summary>
    public async Task<int> BLXuLyMatKetNoiAsync(CancellationToken cancellationToken)
    {
        var truocLuc = UtcNow.AddSeconds(-options.Value.MatKetNoiToiDaGiay);
        var quaHan = await cuocGoiRepository.DLGetMatKetNoiQuaHanAsync(truocLuc, SoMoiLuot, cancellationToken);
        var soKetThuc = 0;
        foreach (var thanhVien in quaHan)
        {
            try
            {
                var dangO = await DangOTrongPhongAsync(thanhVien.cuoc_goi_id, thanhVien.tai_khoan_id, cancellationToken);
                if (dangO is null)
                {
                    // Không hỏi được LiveKit: không đoán, lượt sau hỏi lại. LiveKit chết hẳn thì BLDoiChieuPhongAsync đóng cuộc với "loi".
                    continue;
                }

                if (dangO.Value)
                {
                    await cuocGoiRepository.DLClearMatKetNoiAsync(thanhVien.cuoc_goi_id, thanhVien.tai_khoan_id, cancellationToken);
                }
                else if (await cuocGoiService.BLXuLyMatKetNoiAsync(thanhVien.cuoc_goi_id, thanhVien.tai_khoan_id, cancellationToken))
                {
                    soKetThuc++;
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogError(ex, "Không xử lý được mất kết nối ở cuộc gọi {CuocGoiId}.", thanhVien.cuoc_goi_id);
            }
        }

        return soKetThuc;
    }

    /// <summary>
    /// So cuộc gọi đang nói với danh sách phòng của LiveKit: cuộc không còn phòng (quá <see cref="CuocGoiOptions.ChoPhongXuatHienGiay"/>
    /// kể từ lúc bắt đầu nói) thì kết thúc; phòng của cuộc đã kết thúc thì đóng. Phòng không phải của cuộc nào thì bỏ qua (có thể là
    /// của hệ thống khác). LiveKit không trả lời <see cref="CuocGoiOptions.SoLanLoiLiveKitDongCuocGoi"/> lần liên tiếp thì đóng mọi
    /// cuộc đang nói với <c>loi</c>. Trả số cuộc gọi đã đóng.
    /// </summary>
    public async Task<int> BLDoiChieuPhongAsync(CancellationToken cancellationToken)
    {
        if (!phongGoi.DoiChieuDuoc)
        {
            return 0;
        }

        IReadOnlyCollection<Guid> phongs;
        try
        {
            phongs = await phongGoi.LayDanhSachPhongAsync(cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            var lan = tinhTrang.GhiLoi();
            logger.LogWarning(ex, "Không lấy được danh sách phòng của LiveKit ({Lan} lần liên tiếp).", lan);
            return lan >= options.Value.SoLanLoiLiveKitDongCuocGoi
                ? await DongTatCaVoiLoiAsync(cancellationToken)
                : 0;
        }

        tinhTrang.GhiThanhCong();
        var coPhong = phongs.ToHashSet();
        var soDong = 0;
        var dangGoi = await cuocGoiRepository.DLGetDangGoiAsync(SoMoiLuot, cancellationToken);
        var gioiHan = UtcNow.AddSeconds(-options.Value.ChoPhongXuatHienGiay);
        foreach (var cuocGoi in dangGoi)
        {
            if (coPhong.Contains(cuocGoi.Id) || cuocGoi.ngay_bat_dau > gioiHan)
            {
                continue;
            }

            if (await DongNenAsync(cuocGoi.Id, KetQuaCuocGoi.hoan_thanh, cancellationToken))
            {
                soDong++;
            }
        }

        var dangGoiIds = dangGoi.Select(c => c.Id).ToHashSet();
        foreach (var phongId in coPhong.Where(id => !dangGoiIds.Contains(id)))
        {
            try
            {
                if (await cuocGoiRepository.DLGetByIdAsync(phongId, cancellationToken) is { trang_thai: TrangThaiCuocGoi.ket_thuc })
                {
                    await phongGoi.DongPhongAsync(phongId, cancellationToken);
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
            {
                logger.LogWarning(ex, "Không đóng được phòng lệch {PhongId} của cuộc gọi đã kết thúc.", phongId);
            }
        }

        return soDong;
    }

    private async Task<int> DongTatCaVoiLoiAsync(CancellationToken cancellationToken)
    {
        var soDong = 0;
        foreach (var cuocGoi in await cuocGoiRepository.DLGetDangGoiAsync(SoMoiLuot, cancellationToken))
        {
            if (await DongNenAsync(cuocGoi.Id, KetQuaCuocGoi.loi, cancellationToken))
            {
                soDong++;
            }
        }

        return soDong;
    }

    private async Task<bool> DongNenAsync(Guid cuocGoiId, KetQuaCuocGoi ketQua, CancellationToken cancellationToken)
    {
        try
        {
            return await cuocGoiService.BLKetThucHeThongAsync(cuocGoiId, ketQua, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogError(ex, "Không đóng được cuộc gọi {CuocGoiId} khi đối chiếu phòng.", cuocGoiId);
            return false;
        }
    }

    private async Task<bool?> DangOTrongPhongAsync(Guid cuocGoiId, Guid taiKhoanId, CancellationToken cancellationToken)
    {
        if (!phongGoi.DoiChieuDuoc)
        {
            return false;
        }

        try
        {
            return (await phongGoi.LayNguoiTrongPhongAsync(cuocGoiId, cancellationToken)).Contains(taiKhoanId);
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            logger.LogWarning(ex, "Không hỏi được LiveKit người trong phòng {PhongId}.", cuocGoiId);
            return null;
        }
    }
}
