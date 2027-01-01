using GymBase.Base.Entities;
using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.Base.Validation;
using GymBase.BLAuth.BLTaiKhoan;
using GymBase.BLAuth.BLXacThuc;
using GymBase.DLAuth.Contract.DLKhangCao;
using GymBase.DLAuth.Contract.DLTaiKhoan;
using GymBase.Entities.Auth;
using GymBase.Entities.Auth.Enums;
using GymBase.ModuleContracts.QuanTri;

namespace GymBase.BLAuth.BLKhangCao;

/// <summary>Kháng cáo khóa tài khoản: người bị khóa gửi từ app, Admin duyệt (mở khóa) hoặc từ chối.</summary>
public sealed class KhangCaoService(
    IKhangCaoRepository khangCaos,
    ITaiKhoanRepository users,
    KhoaTaiKhoanService khoaService,
    MaKhangCao maKhangCao,
    ICurrentUser currentUser,
    TimeProvider timeProvider,
    INhatKyQuanTri nhatKy,
    IGiaoDich giaoDich,
    IValidator<KhangCaoGuiDto> guiValidator,
    IValidator<KhangCaoTuChoiDto> tuChoiValidator)
{
    private DateTime UtcNow => timeProvider.GetUtcNow().UtcDateTime;

    public async Task<TinhTrangKhoaDto> BLXemTinhTrangAsync(MaKhangCaoDto dto, CancellationToken cancellationToken)
    {
        var user = await LayNguoiGuiAsync(dto.ma_khang_cao, cancellationToken);
        var moiNhat = await khangCaos.DLFindMoiNhatAsync(user.Id, cancellationToken);
        return new TinhTrangKhoaDto(
            !user.dang_hoat_dong,
            user.ly_do_khoa,
            user.ngay_khoa,
            moiNhat is null
                ? null
                : new KhangCaoCuaToiDto(
                    moiNhat.noi_dung, moiNhat.trang_thai.ToString(), moiNhat.phan_hoi, moiNhat.ngay_tao, moiNhat.ngay_xu_ly));
    }

    /// <exception cref="BusinessRuleException">Tài khoản không còn bị khóa, hoặc đang có yêu cầu chờ duyệt.</exception>
    public async Task BLGuiAsync(KhangCaoGuiDto dto, CancellationToken cancellationToken)
    {
        await guiValidator.ValidateOrThrowAsync(dto, cancellationToken);
        var user = await LayNguoiGuiAsync(dto.ma_khang_cao, cancellationToken);
        if (user.dang_hoat_dong)
        {
            throw new BusinessRuleException("Tài khoản đã được mở khóa, hãy đăng nhập lại.", AuthErrorCodes.AppealNotAllowed);
        }

        var moiNhat = await khangCaos.DLFindMoiNhatAsync(user.Id, cancellationToken);
        if (moiNhat is { trang_thai: TrangThaiKhangCao.cho_duyet })
        {
            throw new BusinessRuleException("Yêu cầu trước của bạn đang chờ duyệt.", AuthErrorCodes.AppealNotAllowed);
        }

        var don = new khang_cao
        {
            tai_khoan_id = user.Id,
            noi_dung = dto.noi_dung!.Trim(),
            trang_thai = TrangThaiKhangCao.cho_duyet,
        };
        don.MarkCreated(user.email, UtcNow);
        await khangCaos.DLInsertAsync(don, cancellationToken);
    }

    public async Task<PagingResult<KhangCaoDto>> BLLayDanhSachAsync(
        string? trangThai, PagingRequest trang, CancellationToken cancellationToken)
    {
        TrangThaiKhangCao? loc = Enum.TryParse<TrangThaiKhangCao>(trangThai, out var gia) && Enum.IsDefined(gia) ? gia : null;
        var ketQua = await khangCaos.DLGetPageByTrangThaiAsync(loc, trang.Normalize(), cancellationToken);
        var nguoiGui = (await users.DLFindByIdsAsync(
                ketQua.data.Select(k => k.tai_khoan_id).Distinct().ToList(), cancellationToken))
            .ToDictionary(u => u.Id);
        return ketQua.Map(k =>
        {
            var user = nguoiGui.GetValueOrDefault(k.tai_khoan_id);
            return new KhangCaoDto(
                k.Id, k.tai_khoan_id, user?.ho_ten ?? string.Empty, user?.email, user?.ly_do_khoa, k.noi_dung,
                k.trang_thai.ToString(), k.phan_hoi, k.ngay_tao, k.ngay_xu_ly);
        });
    }

    /// <summary>Chấp nhận là mở khóa; việc mở khóa tự đóng yêu cầu đang chờ.</summary>
    public async Task BLDuyetAsync(Guid id, CancellationToken cancellationToken)
    {
        var don = await LayDonChoDuyetAsync(id, cancellationToken);
        await khoaService.BLMoKhoaAsync(don.tai_khoan_id, cancellationToken);
    }

    public async Task BLTuChoiAsync(Guid id, KhangCaoTuChoiDto dto, CancellationToken cancellationToken)
    {
        await tuChoiValidator.ValidateOrThrowAsync(dto, cancellationToken);
        var don = await LayDonChoDuyetAsync(id, cancellationToken);
        var now = UtcNow;
        don.trang_thai = TrangThaiKhangCao.tu_choi;
        don.phan_hoi = dto.phan_hoi!.Trim();
        don.nguoi_xu_ly_id = currentUser.UserId;
        don.ngay_xu_ly = now;
        don.MarkUpdated(currentUser.UserName, now);

        await giaoDich.ExecuteAsync(
            async ct =>
            {
                await khangCaos.DLUpdateAsync(don, ct);
                await nhatKy.BLGhiAsync(
                    new MucNhatKy("tai_khoan", don.tai_khoan_id, "tu_choi", Sau: new { phan_hoi = don.phan_hoi }), ct);
            },
            cancellationToken);
    }

    private async Task<tai_khoan> LayNguoiGuiAsync(string? ma, CancellationToken cancellationToken) =>
        maKhangCao.Doc(ma) is { } id && await users.DLGetByIdAsync(id, cancellationToken) is { ngay_xoa: null } user
            ? user
            : throw new UnauthorizedException("Phiên gửi yêu cầu đã hết hạn. Hãy đăng nhập lại.");

    private async Task<khang_cao> LayDonChoDuyetAsync(Guid id, CancellationToken cancellationToken) =>
        await khangCaos.DLGetByIdAsync(id, cancellationToken) switch
        {
            null => throw new NotFoundException("Không tìm thấy yêu cầu."),
            { trang_thai: TrangThaiKhangCao.cho_duyet } don => don,
            _ => throw new BusinessRuleException("Yêu cầu này đã được xử lý.", AuthErrorCodes.AppealNotAllowed),
        };
}
