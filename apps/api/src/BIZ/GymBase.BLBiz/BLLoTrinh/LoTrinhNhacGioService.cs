using System.Globalization;
using GymBase.DLBiz.Contract.DLChiSoCoThe;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLNhatKyHoatDong;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.ThongBao;
using Microsoft.Extensions.Logging;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>
/// Ghi nhắc giờ (ăn, tập, cân nặng, ảnh cơ thể) vào hộp thư của học viên (ADR-2, quyết định 17). App vẫn tự đặt lịch nhắc
/// trên máy; dòng này chỉ để màn Thông báo có lịch sử nhắc, kênh <c>local</c> nên không đi qua push.
/// </summary>
public sealed class LoTrinhNhacGioService(
    ILoTrinhRepository loTrinhs,
    INhatKyHoatDongRepository nhatKys,
    IChiSoCoTheRepository chiSos,
    IThongBaoTao thongBaoTao,
    TimeProvider timeProvider,
    ILogger<LoTrinhNhacGioService> logger)
{
    /// <summary>Nội dung trung tính như nhắc trên máy (hộp thư cũng hiện ở màn hình khóa qua huy hiệu).</summary>
    private static readonly Dictionary<LoaiNhiemVu, (LoaiThongBao Loai, string TieuDe, string NoiDung)> NoiDungNhac = new()
    {
        [LoaiNhiemVu.bua_an] = (LoaiThongBao.nhac_an, "Đến giờ ăn", "Mở GymBase để xem bữa ăn và check-in."),
        [LoaiNhiemVu.buoi_tap] = (LoaiThongBao.nhac_tap, "Đến giờ tập", "Mở GymBase để xem buổi tập và check-in."),
        [LoaiNhiemVu.can_nang] = (LoaiThongBao.nhac_can_nang, "Đến lúc ghi cân nặng", "Mở GymBase để ghi cân nặng."),
        [LoaiNhiemVu.anh_co_the] = (LoaiThongBao.nhac_anh_co_the, "Đến lúc chụp ảnh cơ thể", "Mở GymBase để chụp ảnh cơ thể."),
    };

    /// <summary>
    /// Với mọi thành viên đang tham gia lộ trình đang chạy: nhiệm vụ hôm nay (giờ Việt Nam) đã tới giờ, chưa hết khung mà còn
    /// phải làm thì có một dòng hộp thư ghi đúng giờ dự kiến. Không tạo trước giờ: check-in sớm hay đóng lộ trình ngay trước giờ
    /// thì dòng tạo sẵn thành nhắc sai. Chạy lại không tạo thêm (mã chống trùng theo nhiệm vụ và ngày). Một lộ trình lỗi thì ghi
    /// log và làm tiếp các lộ trình còn lại.
    /// </summary>
    public async Task BLTaoHopThuAsync(CancellationToken cancellationToken)
    {
        var bayGio = timeProvider.GetUtcNow();
        var homNay = LichNhiemVuCalculator.BLNgayVietNam(bayGio.UtcDateTime);
        foreach (var loTrinh in await loTrinhs.DLFindDangHoatDongAsync(cancellationToken))
        {
            if (homNay < loTrinh.ngay_bat_dau || homNay > LoTrinhService.NgayKetThuc(loTrinh))
            {
                continue;
            }

            try
            {
                await TaoChoLoTrinhAsync(loTrinh, homNay, bayGio, cancellationToken);
            }
            catch (Exception ex) when (!cancellationToken.IsCancellationRequested)
            {
                logger.LogError(ex, "Không tạo được nhắc giờ trong hộp thư của lộ trình {LoTrinhId}.", loTrinh.Id);
            }
        }
    }

    private async Task TaoChoLoTrinhAsync(
        lo_trinh loTrinh, DateOnly homNay, DateTimeOffset bayGio, CancellationToken cancellationToken)
    {
        var thamGia = (await loTrinhs.DLFindThanhVienAsync([loTrinh.Id], cancellationToken))
            .Where(t => t.trang_thai == TrangThaiThanhVien.tham_gia)
            .ToList();
        if (thamGia.Count == 0)
        {
            return;
        }

        var ids = thamGia.Select(t => t.Id).ToList();
        var checkIn = (await nhatKys.DLFindByThanhVienAsync(ids, homNay, homNay, cancellationToken))
            .ToLookup(n => n.lo_trinh_thanh_vien_id!.Value);
        // Số đo lưu mốc UTC: lấy dư một ngày mỗi đầu, bộ tính tự xếp vào đúng ngày Việt Nam.
        var ghiNhan = (await chiSos.DLFindByThanhVienAsync(
                ids,
                homNay.AddDays(-1).ToDateTime(TimeOnly.MinValue),
                homNay.AddDays(2).ToDateTime(TimeOnly.MinValue),
                cancellationToken))
            .ToLookup(c => c.lo_trinh_thanh_vien_id!.Value);
        var lich = LoTrinhService.Lich(loTrinh, await loTrinhs.DLFindLichAsync([loTrinh.Id], cancellationToken));

        foreach (var thanhVien in thamGia)
        {
            var hoatDong = new HoatDongThanhVien(
                thanhVien.ngay_bat_dau ?? DateTime.MaxValue.AddDays(-1),
                thanhVien.ngay_ket_thuc,
                checkIn[thanhVien.Id].ToList(),
                ghiNhan[thanhVien.Id].ToList());
            foreach (var nhiemVu in LichNhiemVuCalculator.BLTinhNhiemVu(lich, hoatDong, homNay, bayGio))
            {
                if (nhiemVu.trang_thai is not (TrangThaiNhiemVuTrongNgay.chua_toi_khung or TrangThaiNhiemVuTrongNgay.trong_khung))
                {
                    continue;
                }

                var dong = nhiemVu.dong_lich;
                var luc = new DateTimeOffset(homNay.ToDateTime(dong.gio_du_kien), LichNhiemVuCalculator.GioVietNam);
                // Mốc trước lúc tham gia (tự tạo: lúc tạo; PT giao: lúc nhận lời) đã qua khi chưa có lộ trình nên không nhắc.
                if (luc > bayGio || luc.UtcDateTime < thanhVien.ngay_bat_dau)
                {
                    continue;
                }

                var noiDung = NoiDungNhac[dong.loai_nhiem_vu];
                await thongBaoTao.BLTaoAsync(
                    new TaoThongBaoRequest(
                        thanhVien.hoc_vien_id,
                        noiDung.Loai.ToString(),
                        noiDung.TieuDe,
                        noiDung.NoiDung,
                        "lich_nhiem_vu",
                        dong.Id,
                        string.Create(CultureInfo.InvariantCulture, $"nhac:{dong.Id}:{homNay:yyyy-MM-dd}"),
                        luc.UtcDateTime),
                    cancellationToken);
            }
        }
    }
}
