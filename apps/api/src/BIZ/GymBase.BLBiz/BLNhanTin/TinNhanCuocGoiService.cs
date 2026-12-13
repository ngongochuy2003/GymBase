using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.Realtime;
using Microsoft.Extensions.Logging;

namespace GymBase.BLBiz.BLNhanTin;

/// <summary>
/// Ghi một cuộc gọi đã kết thúc thành một dòng trong khung chat (loại <c>cuoc_goi</c>), ví dụ "Cuộc gọi video 5 phút".
/// <c>BLCuocGoi</c> gọi vào đây (phụ thuộc một chiều BLCuocGoi → BLNhanTin). Dòng ghi chạy trong transaction của người gọi,
/// việc phát sự kiện chạy sau COMMIT. Không ghi âm, ghi hình: chỉ ai gọi, lúc nào, bao lâu.
/// </summary>
public sealed class TinNhanCuocGoiService(
    ICuocTroChuyenRepository cuocTroChuyenRepository,
    ITinNhanRepository tinNhanRepository,
    IRealtimePublisher realtimePublisher,
    ILogger<TinNhanCuocGoiService> logger)
{
    /// <summary>
    /// Thêm dòng cuộc gọi vào hội thoại (cấp số thứ tự, đẩy hội thoại lên đầu danh sách). Phải gọi trong transaction của
    /// <c>IGiaoDich</c>, sau khi cuộc gọi đã có <c>ket_qua</c>. Gọi hai lần cho cùng cuộc gọi thì unique index chặn.
    /// </summary>
    public async Task<tin_nhan> BLGhiDongCuocGoiAsync(cuoc_goi cuocGoi, DateTime now, CancellationToken cancellationToken)
    {
        var thuTu = await cuocTroChuyenRepository.DLCapSoThuTuAsync(cuocGoi.cuoc_tro_chuyen_id, 1, cancellationToken);
        var tin = new tin_nhan
        {
            Id = Guid.CreateVersion7(),
            cuoc_tro_chuyen_id = cuocGoi.cuoc_tro_chuyen_id,
            nguoi_gui_id = cuocGoi.nguoi_goi_id,
            // Mã chống trùng của dòng này chính là Id cuộc gọi: mỗi cuộc gọi chỉ có một dòng.
            ma_tin_nhan_client = cuocGoi.Id,
            loai_tin_nhan = LoaiTinNhan.cuoc_goi,
            noi_dung = DungNoiDung(cuocGoi),
            cuoc_goi_id = cuocGoi.Id,
            thu_tu = thuTu,
            thu_tu_thay_doi = thuTu,
            ngay_gui = now,
        };
        await tinNhanRepository.DLInsertAsync(tin, cancellationToken);

        var hoiThoai = await cuocTroChuyenRepository.DLGetByIdAsync(cuocGoi.cuoc_tro_chuyen_id, cancellationToken);
        if (hoiThoai is not null)
        {
            hoiThoai.ngay_cap_nhat = now;
            await cuocTroChuyenRepository.DLUpdateAsync(hoiThoai, cancellationToken);
        }

        return tin;
    }

    /// <summary>Phát <c>TinNhanMoi</c> cho mọi thành viên còn trong hội thoại sau COMMIT; lỗi phát chỉ ghi log (người nhận tải bù).</summary>
    public async Task BLPhatDongCuocGoiAsync(tin_nhan tin, CancellationToken cancellationToken)
    {
        var thanhViens = await cuocTroChuyenRepository.DLGetThanhVienAsync(tin.cuoc_tro_chuyen_id, cancellationToken);
        foreach (var tv in thanhViens)
        {
            try
            {
                await realtimePublisher.PhatAsync(
                    tv.tai_khoan_id,
                    SuKienRealtime.TinNhanMoi,
                    NhanTinService.ToTinNhanDto(tin, tv.tai_khoan_id),
                    cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Không phát được {SuKien} cho tài khoản {TaiKhoanId}.", SuKienRealtime.TinNhanMoi, tv.tai_khoan_id);
            }
        }
    }

    private static string DungNoiDung(cuoc_goi cuocGoi) => cuocGoi.ket_qua switch
    {
        KetQuaCuocGoi.hoan_thanh =>
            $"Cuộc gọi {(cuocGoi.loai == LoaiCuocGoi.video ? "video" : "thoại")} {DinhDangThoiLuong(cuocGoi)}",
        KetQuaCuocGoi.nho => "Cuộc gọi nhỡ",
        KetQuaCuocGoi.tu_choi => "Cuộc gọi bị từ chối",
        KetQuaCuocGoi.huy => "Cuộc gọi đã hủy",
        KetQuaCuocGoi.ban => "Máy bận",
        _ => "Cuộc gọi bị lỗi",
    };

    private static string DinhDangThoiLuong(cuoc_goi cuocGoi)
    {
        var tong = cuocGoi.ngay_bat_dau is { } bd && cuocGoi.ngay_ket_thuc is { } kt
            ? (int)Math.Max((kt - bd).TotalSeconds, 0)
            : 0;
        if (tong < 60)
        {
            return $"{tong} giây";
        }

        var gio = tong / 3600;
        var phut = tong % 3600 / 60;
        return gio > 0 ? $"{gio} giờ {phut} phút" : $"{phut} phút";
    }
}
