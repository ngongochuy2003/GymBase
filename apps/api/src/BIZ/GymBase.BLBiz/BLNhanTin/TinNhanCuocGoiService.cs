using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.Realtime;
using GymBase.ModuleContracts.ThongBao;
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
    ILoTrinhRepository loTrinhRepository,
    IRealtimePublisher realtimePublisher,
    IThongBaoTao thongBaoTao,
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

    /// <summary>
    /// Báo cuộc gọi nhỡ cho từng người đã được đổ chuông mà không nghe: tên người gọi làm tiêu đề, bấm vào mở đúng khung chat (như
    /// thông báo tin nhắn). Người đã tắt chuông hoặc đã rời hội thoại thì không báo. Mỗi cuộc gọi báo một lần; lỗi chỉ ghi log vì
    /// dòng "Cuộc gọi nhỡ" vẫn còn trong khung chat.
    /// </summary>
    public async Task BLBaoCuocGoiNhoAsync(
        cuoc_goi cuocGoi,
        string tenNguoiGoi,
        IReadOnlyCollection<Guid> nguoiNhoIds,
        CancellationToken cancellationToken)
    {
        var hoiThoai = await cuocTroChuyenRepository.DLGetByIdAsync(cuocGoi.cuoc_tro_chuyen_id, cancellationToken);
        // Tên nhóm đi theo tên lộ trình hiện tại; `ten_nhom` chỉ là tên lúc tạo nhóm.
        var loTrinh = hoiThoai?.lo_trinh_id is { } loTrinhId
            ? await loTrinhRepository.DLGetByIdAsync(loTrinhId, cancellationToken)
            : null;
        var tenNhom = loTrinh?.ten_lo_trinh ?? hoiThoai?.ten_nhom;
        var tieuDe = string.IsNullOrWhiteSpace(tenNhom) ? tenNguoiGoi : $"{tenNguoiGoi} · {tenNhom}";
        var noiDung = cuocGoi.loai == LoaiCuocGoi.video ? "Cuộc gọi video nhỡ" : "Cuộc gọi thoại nhỡ";
        var thanhViens = await cuocTroChuyenRepository.DLGetThanhVienAsync(cuocGoi.cuoc_tro_chuyen_id, cancellationToken);
        foreach (var tv in thanhViens.Where(tv => !tv.tat_chuong && nguoiNhoIds.Contains(tv.tai_khoan_id)))
        {
            try
            {
                await thongBaoTao.BLTaoAsync(
                    new TaoThongBaoRequest(
                        tv.tai_khoan_id,
                        nameof(LoaiThongBao.tin_nhan),
                        tieuDe.Length > NhanTinService.TieuDePushToiDa ? tieuDe[..NhanTinService.TieuDePushToiDa] : tieuDe,
                        noiDung,
                        "tin_nhan",
                        cuocGoi.cuoc_tro_chuyen_id,
                        $"cuoc_goi_nho:{cuocGoi.Id}"),
                    cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Không báo được cuộc gọi nhỡ {CuocGoiId} cho tài khoản {TaiKhoanId}.", cuocGoi.Id, tv.tai_khoan_id);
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
