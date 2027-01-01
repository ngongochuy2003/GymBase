using GymBase.Base.Auth;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>Lộ trình không còn ai tham gia hay được mời thì tự thất bại và báo người quản lý (adr.md, N71).</summary>
public sealed class DongLoTrinhTrongService(
    ILoTrinhRepository loTrinhs,
    LoTrinhThongBaoService thongBao,
    ICurrentUser currentUser,
    TimeProvider timeProvider)
{
    internal const string LyDoKhongConHocVien = "Không còn học viên tham gia";

    public async Task BLDongNeuKhongConHocVienAsync(Guid loTrinhId)
    {
        if (await loTrinhs.DLGetByIdAsync(loTrinhId, CancellationToken.None)
            is { trang_thai: TrangThaiLoTrinh.dang_hoat_dong } loTrinh)
        {
            await BLDongNeuKhongConHocVienAsync(loTrinh);
        }
    }

    // Gọi sau khi đã ghi việc rời đi: hai người cuối cùng rời cùng lúc thì request đọc sau vẫn thấy không còn ai.
    // TODO(DB): ghi việc rời đi và đóng lộ trình chưa chung transaction; lỗi giữa hai bước thì lộ trình còn chạy mà không còn ai.
    public async Task BLDongNeuKhongConHocVienAsync(lo_trinh loTrinh)
    {
        var conNguoi = (await loTrinhs.DLFindThanhVienAsync([loTrinh.Id], CancellationToken.None))
            .Any(t => t.trang_thai is TrangThaiThanhVien.cho_chap_nhan or TrangThaiThanhVien.tham_gia);
        if (conNguoi)
        {
            return;
        }

        var daDong = await DongLoTrinhService.GhiDongAsync(
            loTrinhs, loTrinh, TrangThaiLoTrinh.that_bai, LyDoKhongConHocVien, null, currentUser.UserName,
            timeProvider.GetUtcNow().UtcDateTime, CancellationToken.None);
        if (daDong is not null)
        {
            await thongBao.BLBaoTuDongAsync(loTrinh);
        }
    }
}
