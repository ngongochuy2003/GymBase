using GymBase.Base.Auth;
using GymBase.Base.Entities;
using GymBase.Base.Exceptions;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>Học viên trả lời lời mời; lộ trình không còn ai thì tự thất bại.</summary>
public sealed class LoiMoiService(
    ILoTrinhRepository loTrinhs,
    LoTrinhThongBaoService thongBao,
    NhomChatDongBoService nhomChat,
    ICurrentUser currentUser,
    TimeProvider timeProvider)
{
    private const string LyDoKhongConHocVien = "Không còn học viên tham gia";

    /// <summary>Nhiệm vụ của người tham gia tính từ lúc này.</summary>
    /// <exception cref="ForbiddenException">Người gọi không được mời vào lộ trình.</exception>
    /// <exception cref="BusinessRuleException">
    /// <see cref="BizErrorCodes.RoadmapClosed"/>, hoặc <see cref="BizErrorCodes.RoadmapAlreadyActive"/> khi chấp nhận mà đang
    /// tham gia lộ trình khác.
    /// </exception>
    /// <exception cref="ConcurrencyException">Lời mời đã được trả lời.</exception>
    public Task BLThamGiaAsync(Guid loTrinhId, CancellationToken cancellationToken) =>
        TraLoiAsync(loTrinhId, TrangThaiThanhVien.tham_gia, cancellationToken);

    /// <inheritdoc cref="BLThamGiaAsync"/>
    public Task BLTuChoiAsync(Guid loTrinhId, CancellationToken cancellationToken) =>
        TraLoiAsync(loTrinhId, TrangThaiThanhVien.tu_choi, cancellationToken);

    private async Task TraLoiAsync(Guid loTrinhId, TrangThaiThanhVien traLoi, CancellationToken cancellationToken)
    {
        var taiKhoanId = currentUser.UserId ?? throw new UnauthorizedException();
        var loTrinh = await loTrinhs.DLGetByIdAsync(loTrinhId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lộ trình.");
        var thanhVien = (await loTrinhs.DLFindThanhVienAsync([loTrinhId], cancellationToken))
            .FirstOrDefault(t => t.hoc_vien_id == taiKhoanId)
            ?? throw new ForbiddenException("Bạn không được mời vào lộ trình này.");
        if (loTrinh.trang_thai != TrangThaiLoTrinh.dang_hoat_dong)
        {
            throw new BusinessRuleException("Lộ trình đã đóng nên không trả lời được nữa.", BizErrorCodes.RoadmapClosed);
        }

        if (traLoi == TrangThaiThanhVien.tham_gia && thanhVien.trang_thai == TrangThaiThanhVien.cho_chap_nhan)
        {
            await LoTrinhService.KiemTraChuaThamGiaLoTrinhNaoAsync(loTrinhs, taiKhoanId, cancellationToken);
        }

        var now = timeProvider.GetUtcNow().UtcDateTime;
        // Lần từ chối trước có thể đã ghi câu trả lời mà chưa kịp đóng lộ trình; bấm lại thì làm nốt.
        if (thanhVien.trang_thai == TrangThaiThanhVien.tu_choi)
        {
            await DongNeuKhongConHocVienAsync(loTrinh, now);
        }

        var dangCho = thanhVien.trang_thai == TrangThaiThanhVien.cho_chap_nhan;
        thanhVien.trang_thai = traLoi;
        thanhVien.ngay_phan_hoi = now;
        thanhVien.ngay_bat_dau = traLoi == TrangThaiThanhVien.tham_gia ? now : null;
        thanhVien.MarkUpdated(currentUser.UserName, now);
        // DL chỉ ghi khi dòng còn chờ, nên hai request trả lời cùng lúc chỉ một cái được.
        if (!dangCho || !await loTrinhs.DLUpdatePhanHoiAsync(thanhVien, cancellationToken))
        {
            throw new ConcurrencyException("Lời mời này đã được trả lời.");
        }

        // Nhận lời thì vào Nhóm chat (chỉ thấy tin từ lúc vào); từ chối hoặc chưa trả lời thì chưa ở trong nhóm.
        if (traLoi == TrangThaiThanhVien.tham_gia)
        {
            await nhomChat.BLDongBoAsync(loTrinh.Id);
        }

        await thongBao.BLBaoTraLoiAsync(loTrinh, thanhVien);
        if (traLoi == TrangThaiThanhVien.tu_choi)
        {
            await DongNeuKhongConHocVienAsync(loTrinh, now);
        }
    }

    // Đọc lại sau khi đã ghi câu trả lời: hai người cuối cùng từ chối cùng lúc thì request đọc sau vẫn thấy không còn ai.
    // TODO(DB): ghi câu trả lời và đóng lộ trình chưa chung transaction; lỗi giữa hai bước thì lộ trình còn chạy mà không
    //   còn ai cho tới khi người đó gửi từ chối lần nữa.
    // TODO(ROUTE): chấm dứt thành viên vì chặn tài khoản (chưa có API) cũng phải gọi bước này (adr.md, N71).
    private async Task DongNeuKhongConHocVienAsync(lo_trinh loTrinh, DateTime now)
    {
        var conNguoi = (await loTrinhs.DLFindThanhVienAsync([loTrinh.Id], CancellationToken.None))
            .Any(t => t.trang_thai is TrangThaiThanhVien.cho_chap_nhan or TrangThaiThanhVien.tham_gia);
        if (conNguoi)
        {
            return;
        }

        var daDong = await DongLoTrinhService.GhiDongAsync(
            loTrinhs, loTrinh, TrangThaiLoTrinh.that_bai, LyDoKhongConHocVien, null, currentUser.UserName, now,
            CancellationToken.None);
        if (daDong is not null)
        {
            await thongBao.BLBaoTuDongAsync(loTrinh);
        }
    }
}
