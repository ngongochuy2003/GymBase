using GymBase.Base.Auth;
using GymBase.Base.Crud;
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
    DongLoTrinhTrongService dongLoTrinhTrong,
    IGiaoDich giaoDich,
    ICurrentUser currentUser,
    TimeProvider timeProvider)
{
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

        var now = timeProvider.GetUtcNow().UtcDateTime;
        // Lần từ chối trước có thể đã ghi câu trả lời mà chưa kịp đóng lộ trình; bấm lại thì làm nốt.
        if (thanhVien.trang_thai == TrangThaiThanhVien.tu_choi)
        {
            await dongLoTrinhTrong.BLDongNeuKhongConHocVienAsync(loTrinh);
        }

        var dangCho = thanhVien.trang_thai == TrangThaiThanhVien.cho_chap_nhan;
        thanhVien.trang_thai = traLoi;
        thanhVien.ngay_phan_hoi = now;
        thanhVien.ngay_bat_dau = traLoi == TrangThaiThanhVien.tham_gia ? now : null;
        thanhVien.MarkUpdated(currentUser.UserName, now);
        if (!dangCho || !await GhiTraLoiAsync(thanhVien, cancellationToken))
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
            await dongLoTrinhTrong.BLDongNeuKhongConHocVienAsync(loTrinh);
        }
    }

    // Khóa tài khoản học viên: nhận hai lời mời, hoặc nhận lời và tự tạo cùng lúc, thì chỉ vào được một lộ trình.
    private Task<bool> GhiTraLoiAsync(lo_trinh_thanh_vien thanhVien, CancellationToken cancellationToken) =>
        giaoDich.ExecuteKhoaTaiKhoanAsync(
            [thanhVien.hoc_vien_id],
            async ct =>
            {
                var hienTai = (await loTrinhs.DLFindThanhVienAsync([thanhVien.lo_trinh_id], ct))
                    .First(t => t.Id == thanhVien.Id);
                // Bấm nhận hai lần: lần sau phải báo đã trả lời, không báo đang ở lộ trình khác.
                if (hienTai.trang_thai != TrangThaiThanhVien.cho_chap_nhan)
                {
                    return false;
                }

                if (thanhVien.trang_thai == TrangThaiThanhVien.tham_gia)
                {
                    await LoTrinhService.KiemTraChuaThamGiaLoTrinhNaoAsync(loTrinhs, thanhVien.hoc_vien_id, ct);
                }

                // DL chỉ ghi khi dòng còn chờ, nên hai request trả lời cùng lúc chỉ một cái được.
                return await loTrinhs.DLUpdatePhanHoiAsync(thanhVien, ct);
            },
            cancellationToken);
}
