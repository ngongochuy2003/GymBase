using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.Realtime;
using Microsoft.Extensions.Logging;

namespace GymBase.BLBiz.BLNhanTin;

/// <summary>
/// Hội thoại của hai người khi quan hệ của họ đổi. Nhóm kết nối gọi vào đây lúc hai người thành bạn
/// (docs/architecture/nhan-tin-goi-dien.md, mục 1.2) và lúc một người chặn người kia.
/// </summary>
public sealed class HoiThoaiDoiService(
    ICuocTroChuyenRepository cuocTroChuyenRepository,
    IRealtimePublisher realtimePublisher,
    ILogger<HoiThoaiDoiService> logger)
{
    /// <summary>
    /// Hai người vừa thành bạn: tin nhắn chờ (kể cả đã từ chối) thành hội thoại bình thường. Gọi trong giao dịch chấp nhận kết bạn.
    /// Trả Id hội thoại vừa mở khóa, null khi không có gì đổi. Không dời <c>ngay_cap_nhat</c> vì không có tin mới.
    /// </summary>
    public async Task<Guid?> BLMoKhoaKhiKetBanAsync(Guid taiKhoanA, Guid taiKhoanB, DateTime now, CancellationToken ct)
    {
        var hoiThoai = await cuocTroChuyenRepository.DLFindByMaHoiThoaiDoiAsync(TaoMa(taiKhoanA, taiKhoanB), ct);
        if (hoiThoai is null or { trang_thai_hoi_thoai: TrangThaiHoiThoai.da_chap_nhan })
        {
            return null;
        }

        hoiThoai.trang_thai_hoi_thoai = TrangThaiHoiThoai.da_chap_nhan;
        hoiThoai.ngay_chap_nhan = now;
        await cuocTroChuyenRepository.DLUpdateAsync(hoiThoai, ct);
        return hoiThoai.Id;
    }

    /// <summary>Báo hai người tải lại hội thoại. Gọi sau COMMIT; lỗi phát chỉ ghi log.</summary>
    public Task BLPhatDoiTrangThaiAsync(Guid cuocTroChuyenId, IReadOnlyCollection<Guid> taiKhoanIds, CancellationToken ct) =>
        PhatAsync(cuocTroChuyenId, HoiThoaiThayDoiSuKien.TrangThai, taiKhoanIds, ct);

    /// <summary>Báo người còn trong Nhóm chat là vừa có người rời vì bị chặn. Gọi sau COMMIT; lỗi phát chỉ ghi log.</summary>
    public async Task BLPhatNguoiRoiNhomAsync(Guid cuocTroChuyenId, CancellationToken ct)
    {
        var conLai = await cuocTroChuyenRepository.DLGetThanhVienAsync(cuocTroChuyenId, ct);
        await PhatAsync(cuocTroChuyenId, HoiThoaiThayDoiSuKien.ThanhVien, conLai.Select(t => t.tai_khoan_id).ToList(), ct);
    }

    private async Task PhatAsync(
        Guid cuocTroChuyenId, string loaiThayDoi, IReadOnlyCollection<Guid> taiKhoanIds, CancellationToken ct)
    {
        foreach (var taiKhoanId in taiKhoanIds)
        {
            try
            {
                await realtimePublisher.PhatAsync(
                    taiKhoanId,
                    SuKienRealtime.HoiThoaiThayDoi,
                    new HoiThoaiThayDoiSuKien(cuocTroChuyenId, loaiThayDoi),
                    ct);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Không phát được {SuKien} cho tài khoản {TaiKhoanId}.", SuKienRealtime.HoiThoaiThayDoi, taiKhoanId);
            }
        }
    }

    /// <summary>Mã duy nhất của hội thoại 1-1, không phụ thuộc ai là người mở.</summary>
    internal static string TaoMa(Guid a, Guid b) =>
        string.CompareOrdinal(a.ToString(), b.ToString()) <= 0
            ? $"{a}|{b}"
            : $"{b}|{a}";
}
