using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using GymBase.DLBiz.Contract.DLChanTaiKhoan;
using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.DLBiz.Contract.DLKetBan;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.DLBiz.Contract.DLTheoDoi;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.CuocGoi;
using GymBase.ModuleContracts.ThongBao;

namespace GymBase.BLBiz.BLKetNoi;

/// <summary>
/// Quản lý kết bạn, theo dõi, chặn tài khoản và các danh sách kết nối theo quy tắc OD-03–06.
/// </summary>
public sealed class KetNoiService(
    IKetBanRepository ketBanRepository,
    ITheoDoiRepository theoDoiRepository,
    IChanTaiKhoanRepository chanRepository,
    ILoTrinhThanhVienRepository loTrinhThanhVienRepository,
    ICuocTroChuyenRepository cuocTroChuyenRepository,
    IHoSoNguoiDungRepository hoSoRepository,
    IThongBaoTao thongBaoTao,
    ICuocGoiDongKhiChan cuocGoiDongKhiChan,
    IGiaoDich giaoDich,
    ICurrentUser currentUser,
    TimeProvider timeProvider)
{
    private DateTime UtcNow => timeProvider.GetUtcNow().UtcDateTime;

    private Guid TaiKhoanIdHienTai() => currentUser.UserId ?? throw new UnauthorizedException();

    public async Task<TrangThaiKetNoiDto> BLXemTrangThaiAsync(Guid doiPhuongId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        return await LayTrangThaiGiuaHaiNguoiAsync(userId, doiPhuongId, cancellationToken);
    }

    public async Task<TongQuanKetNoiDto> BLXemTongQuanAsync(Guid? taiKhoanId, CancellationToken cancellationToken)
    {
        var userId = taiKhoanId ?? TaiKhoanIdHienTai();
        var banBeIds = await ketBanRepository.DLGetBanBeIdsAsync(userId, cancellationToken);
        var dangTheoDoiIds = await theoDoiRepository.DLGetDangTheoDoiIdsAsync(userId, cancellationToken);
        var nguoiTheoDoiIds = await theoDoiRepository.DLGetNguoiTheoDoiIdsAsync(userId, cancellationToken);
        return new TongQuanKetNoiDto(banBeIds.Count, dangTheoDoiIds.Count, nguoiTheoDoiIds.Count);
    }

    public async Task<TrangThaiKetNoiDto> BLGuiLoiMoiKetBanAsync(Guid nguoiNhanId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        if (userId == nguoiNhanId)
        {
            throw new BusinessRuleException("Không thể gửi lời mời kết bạn cho chính mình.", BizErrorCodes.ConnectionNotAllowed);
        }

        var hoSoNhan = await hoSoRepository.DLFindByTaiKhoanIdAsync(nguoiNhanId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hồ sơ người dùng.", BizErrorCodes.ProfileNotFound);

        if (await chanRepository.DLExistsHaiChieuAsync(userId, nguoiNhanId, cancellationToken))
        {
            throw new ForbiddenException("Không thể gửi lời mời vì một trong hai tài khoản đã chặn bên kia.", BizErrorCodes.UserBlocked);
        }

        if (!hoSoNhan.cho_phep_ket_ban)
        {
            throw new BusinessRuleException("Người dùng này hiện không nhận lời mời kết bạn.", BizErrorCodes.ConnectionNotAllowed);
        }

        var hienTai = await ketBanRepository.DLFindHieuLucAsync(userId, nguoiNhanId, cancellationToken);
        if (hienTai is not null)
        {
            var msg = hienTai.trang_thai == TrangThaiKetBan.da_chap_nhan
                ? "Hai tài khoản đã là bạn bè."
                : "Đã có lời mời kết bạn đang chờ phản hồi.";
            throw new ConflictException(msg, BizErrorCodes.FriendRequestConflict);
        }

        var hoSoGui = await hoSoRepository.DLFindByTaiKhoanIdAsync(userId, cancellationToken);
        var tenGui = hoSoGui?.ten_hien_thi ?? "Một người dùng";

        var moi = new ket_ban
        {
            Id = Guid.CreateVersion7(),
            nguoi_gui_id = userId,
            nguoi_nhan_id = nguoiNhanId,
            trang_thai = TrangThaiKetBan.cho_phan_hoi,
            ngay_gui = UtcNow,
        };
        await ketBanRepository.DLInsertAsync(moi, cancellationToken);

        await thongBaoTao.BLTaoAsync(
            new TaoThongBaoRequest(
                nguoiNhanId,
                nameof(LoaiThongBao.loi_moi_ket_ban),
                "Lời mời kết bạn mới",
                $"{tenGui} đã gửi lời mời kết bạn cho bạn.",
                "ket_ban",
                moi.Id,
                $"loi_moi_ket_ban:{moi.Id}"),
            cancellationToken);

        return await LayTrangThaiGiuaHaiNguoiAsync(userId, nguoiNhanId, cancellationToken);
    }

    public async Task<TrangThaiKetNoiDto> BLChapNhanKetBanAsync(Guid loiMoiId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var loiMoi = await ketBanRepository.DLGetByIdAsync(loiMoiId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lời mời kết bạn.");

        if (loiMoi.nguoi_nhan_id != userId)
        {
            throw new ForbiddenException("Bạn không có quyền chấp nhận lời mời này.");
        }

        if (loiMoi.trang_thai == TrangThaiKetBan.da_chap_nhan)
        {
            return await LayTrangThaiGiuaHaiNguoiAsync(userId, loiMoi.nguoi_gui_id, cancellationToken);
        }

        if (loiMoi.trang_thai != TrangThaiKetBan.cho_phan_hoi)
        {
            throw new BusinessRuleException("Lời mời kết bạn không còn ở trạng thái chờ phản hồi.", BizErrorCodes.InvalidFriendRequestState);
        }

        if (await chanRepository.DLExistsHaiChieuAsync(userId, loiMoi.nguoi_gui_id, cancellationToken))
        {
            throw new ForbiddenException("Không thể chấp nhận vì một trong hai tài khoản đã chặn bên kia.", BizErrorCodes.UserBlocked);
        }

        var now = UtcNow;
        await giaoDich.ExecuteAsync(
            async ct =>
            {
                loiMoi.trang_thai = TrangThaiKetBan.da_chap_nhan;
                loiMoi.ngay_phan_hoi = now;
                await ketBanRepository.DLUpdateAsync(loiMoi, ct);

                // Quy tắc cốt lõi: chấp nhận kết bạn tự động tạo quan hệ theo dõi hai chiều.
                await theoDoiRepository.DLInsertIfNotExistsAsync(userId, loiMoi.nguoi_gui_id, now, ct);
                await theoDoiRepository.DLInsertIfNotExistsAsync(loiMoi.nguoi_gui_id, userId, now, ct);
            },
            cancellationToken);

        var hoSoNhan = await hoSoRepository.DLFindByTaiKhoanIdAsync(userId, cancellationToken);
        var tenNhan = hoSoNhan?.ten_hien_thi ?? "Một người dùng";
        await thongBaoTao.BLTaoAsync(
            new TaoThongBaoRequest(
                loiMoi.nguoi_gui_id,
                nameof(LoaiThongBao.chap_nhan_ket_ban),
                "Lời mời kết bạn được chấp nhận",
                $"{tenNhan} đã đồng ý kết bạn với bạn.",
                "ket_ban",
                loiMoi.Id,
                $"chap_nhan_ket_ban:{loiMoi.Id}"),
            cancellationToken);

        return await LayTrangThaiGiuaHaiNguoiAsync(userId, loiMoi.nguoi_gui_id, cancellationToken);
    }

    public async Task<TrangThaiKetNoiDto> BLTuChoiKetBanAsync(Guid loiMoiId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var loiMoi = await ketBanRepository.DLGetByIdAsync(loiMoiId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lời mời kết bạn.");

        if (loiMoi.nguoi_nhan_id != userId)
        {
            throw new ForbiddenException("Bạn không có quyền từ chối lời mời này.");
        }

        if (loiMoi.trang_thai != TrangThaiKetBan.cho_phan_hoi)
        {
            throw new BusinessRuleException("Lời mời kết bạn không còn ở trạng thái chờ phản hồi.", BizErrorCodes.InvalidFriendRequestState);
        }

        loiMoi.trang_thai = TrangThaiKetBan.tu_choi;
        loiMoi.ngay_phan_hoi = UtcNow;
        await ketBanRepository.DLUpdateAsync(loiMoi, cancellationToken);

        return await LayTrangThaiGiuaHaiNguoiAsync(userId, loiMoi.nguoi_gui_id, cancellationToken);
    }

    public async Task<TrangThaiKetNoiDto> BLHuyLoiMoiKetBanAsync(Guid loiMoiId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var loiMoi = await ketBanRepository.DLGetByIdAsync(loiMoiId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lời mời kết bạn.");

        if (loiMoi.nguoi_gui_id != userId)
        {
            throw new ForbiddenException("Bạn không có quyền hủy lời mời này.");
        }

        if (loiMoi.trang_thai != TrangThaiKetBan.cho_phan_hoi)
        {
            throw new BusinessRuleException("Lời mời kết bạn không còn ở trạng thái chờ phản hồi.", BizErrorCodes.InvalidFriendRequestState);
        }

        loiMoi.trang_thai = TrangThaiKetBan.da_huy;
        loiMoi.ngay_phan_hoi = UtcNow;
        await ketBanRepository.DLUpdateAsync(loiMoi, cancellationToken);

        return await LayTrangThaiGiuaHaiNguoiAsync(userId, loiMoi.nguoi_nhan_id, cancellationToken);
    }

    public async Task<TrangThaiKetNoiDto> BLHuyKetBanAsync(Guid doiPhuongId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var ketBan = await ketBanRepository.DLFindHieuLucAsync(userId, doiPhuongId, cancellationToken);
        if (ketBan is null || ketBan.trang_thai != TrangThaiKetBan.da_chap_nhan)
        {
            throw new NotFoundException("Hai tài khoản hiện không phải bạn bè.");
        }

        var now = UtcNow;
        await giaoDich.ExecuteAsync(
            async ct =>
            {
                ketBan.trang_thai = TrangThaiKetBan.da_huy_ket_ban;
                ketBan.ngay_huy_ket_ban = now;
                await ketBanRepository.DLUpdateAsync(ketBan, ct);

                // OD-03-06: Hủy kết bạn giữ nguyên theo dõi và lộ trình đang chạy; hủy lời mời lộ trình chưa chấp nhận.
                await loTrinhThanhVienRepository.DLHuyLoiMoiChoGiuaHaiTaiKhoanAsync(
                    userId,
                    doiPhuongId,
                    now,
                    "Hủy kết bạn",
                    ct);
            },
            cancellationToken);

        return await LayTrangThaiGiuaHaiNguoiAsync(userId, doiPhuongId, cancellationToken);
    }

    public async Task<TrangThaiKetNoiDto> BLTheoDoiAsync(Guid mucTieuId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        if (userId == mucTieuId)
        {
            throw new BusinessRuleException("Không thể tự theo dõi chính mình.", BizErrorCodes.ConnectionNotAllowed);
        }

        var hoSo = await hoSoRepository.DLFindByTaiKhoanIdAsync(mucTieuId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hồ sơ người dùng.", BizErrorCodes.ProfileNotFound);

        if (await chanRepository.DLExistsHaiChieuAsync(userId, mucTieuId, cancellationToken))
        {
            throw new ForbiddenException("Không thể theo dõi vì một trong hai tài khoản đã chặn bên kia.", BizErrorCodes.UserBlocked);
        }

        if (!hoSo.cho_phep_theo_doi)
        {
            throw new BusinessRuleException("Người dùng này hiện không cho phép theo dõi.", BizErrorCodes.ConnectionNotAllowed);
        }

        await theoDoiRepository.DLInsertIfNotExistsAsync(userId, mucTieuId, UtcNow, cancellationToken);
        return await LayTrangThaiGiuaHaiNguoiAsync(userId, mucTieuId, cancellationToken);
    }

    public async Task<TrangThaiKetNoiDto> BLBoTheoDoiAsync(Guid mucTieuId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        await theoDoiRepository.DLDeleteAsync(userId, mucTieuId, cancellationToken);
        return await LayTrangThaiGiuaHaiNguoiAsync(userId, mucTieuId, cancellationToken);
    }

    public async Task<TrangThaiKetNoiDto> BLChanTaiKhoanAsync(Guid mucTieuId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        if (userId == mucTieuId)
        {
            throw new BusinessRuleException("Không thể tự chặn chính mình.", BizErrorCodes.ConnectionNotAllowed);
        }

        _ = await hoSoRepository.DLFindByTaiKhoanIdAsync(mucTieuId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hồ sơ người dùng.", BizErrorCodes.ProfileNotFound);

        var now = UtcNow;
        IReadOnlyList<ThanhVienVuaRoi> nguoiVuaRoiNhom = [];
        await giaoDich.ExecuteAsync(
            async ct =>
            {
                await chanRepository.DLInsertIfNotExistsAsync(userId, mucTieuId, now, ct);

                var ketBan = await ketBanRepository.DLFindHieuLucAsync(userId, mucTieuId, ct);
                if (ketBan is not null)
                {
                    if (ketBan.trang_thai == TrangThaiKetBan.cho_phan_hoi)
                    {
                        ketBan.trang_thai = TrangThaiKetBan.da_huy;
                        ketBan.ngay_phan_hoi = now;
                    }
                    else
                    {
                        ketBan.trang_thai = TrangThaiKetBan.da_huy_ket_ban;
                        ketBan.ngay_huy_ket_ban = now;
                    }

                    await ketBanRepository.DLUpdateAsync(ketBan, ct);
                }

                await theoDoiRepository.DLDeleteHaiChieuAsync(userId, mucTieuId, ct);
                await loTrinhThanhVienRepository.DLChamDutGiuaHaiTaiKhoanAsync(
                    userId,
                    mucTieuId,
                    now,
                    "Chặn tài khoản",
                    ct);

                // Bị chấm dứt khỏi lộ trình thì cũng mất Nhóm chat của lộ trình đó: không xem, không nhắn, không nhận push.
                var daRoi = await cuocTroChuyenRepository.DLRoiNhomGiuaHaiTaiKhoanAsync(userId, mucTieuId, now, ct);
                nguoiVuaRoiNhom = daRoi;
                foreach (var nguoi in daRoi)
                {
                    await thongBaoTao.BLHuyChoGuiTheoDoiTuongAsync(nguoi.TaiKhoanId, "tin_nhan", nguoi.CuocTroChuyenId, ct);
                }
            },
            cancellationToken);

        // Sau COMMIT: cuộc gọi đang có giữa hai người bị đóng, người bị chặn bị đuổi khỏi phòng.
        await cuocGoiDongKhiChan.BLDongKhiChanAsync(userId, mucTieuId, cancellationToken);
        foreach (var nguoi in nguoiVuaRoiNhom)
        {
            await cuocGoiDongKhiChan.BLDuoiKhiRoiNhomAsync(nguoi.CuocTroChuyenId, nguoi.TaiKhoanId, cancellationToken);
        }

        return await LayTrangThaiGiuaHaiNguoiAsync(userId, mucTieuId, cancellationToken);
    }

    public async Task<TrangThaiKetNoiDto> BLBoChanTaiKhoanAsync(Guid mucTieuId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        await chanRepository.DLDeleteAsync(userId, mucTieuId, cancellationToken);
        return await LayTrangThaiGiuaHaiNguoiAsync(userId, mucTieuId, cancellationToken);
    }

    /// <summary>Những người mình đã chặn (không gồm người chặn mình), mới chặn trước.</summary>
    public async Task<IReadOnlyList<NguoiDaChanDto>> BLLayDanhSachDaChanAsync(CancellationToken cancellationToken)
    {
        var ids = await chanRepository.DLGetDaChanIdsAsync(TaiKhoanIdHienTai(), cancellationToken);
        if (ids.Count == 0)
        {
            return [];
        }

        var hoSoById = (await hoSoRepository.DLFindByTaiKhoanIdsAsync(ids, cancellationToken))
            .ToDictionary(h => h.tai_khoan_id);

        // Tài khoản không còn hồ sơ vẫn phải liệt kê để bỏ chặn được.
        return ids
            .Select(id => hoSoById.TryGetValue(id, out var hoSo)
                ? new NguoiDaChanDto(id, hoSo.ten_hien_thi, hoSo.anh_dai_dien_tep_tin_id)
                : new NguoiDaChanDto(id, "Người dùng GymBase", null))
            .ToList();
    }

    public async Task<IReadOnlyList<NguoiKetNoiDto>> BLLayDanhSachBanBeAsync(
        Guid? taiKhoanId,
        string? vaiTro,
        string? search,
        CancellationToken cancellationToken)
    {
        var viewerId = TaiKhoanIdHienTai();
        var targetId = taiKhoanId ?? viewerId;
        var ids = await ketBanRepository.DLGetBanBeIdsAsync(targetId, cancellationToken);
        return await DungDanhSachNguoiKetNoiAsync(viewerId, ids, vaiTro, search, cancellationToken);
    }

    public async Task<IReadOnlyList<NguoiKetNoiDto>> BLLayDanhSachDangTheoDoiAsync(
        Guid? taiKhoanId,
        string? vaiTro,
        string? search,
        CancellationToken cancellationToken)
    {
        var viewerId = TaiKhoanIdHienTai();
        var targetId = taiKhoanId ?? viewerId;
        var ids = await theoDoiRepository.DLGetDangTheoDoiIdsAsync(targetId, cancellationToken);
        return await DungDanhSachNguoiKetNoiAsync(viewerId, ids, vaiTro, search, cancellationToken);
    }

    public async Task<IReadOnlyList<NguoiKetNoiDto>> BLLayDanhSachNguoiTheoDoiAsync(
        Guid? taiKhoanId,
        string? vaiTro,
        string? search,
        CancellationToken cancellationToken)
    {
        var viewerId = TaiKhoanIdHienTai();
        var targetId = taiKhoanId ?? viewerId;
        var ids = await theoDoiRepository.DLGetNguoiTheoDoiIdsAsync(targetId, cancellationToken);
        return await DungDanhSachNguoiKetNoiAsync(viewerId, ids, vaiTro, search, cancellationToken);
    }

    public async Task<IReadOnlyList<NguoiKetNoiDto>> BLLayLoiMoiNhanAsync(CancellationToken cancellationToken)
    {
        var viewerId = TaiKhoanIdHienTai();
        var loiMois = await ketBanRepository.DLGetLoiMoiNhanAsync(viewerId, cancellationToken);
        var ids = loiMois.Select(l => l.nguoi_gui_id).Distinct().ToList();
        return await DungDanhSachNguoiKetNoiAsync(viewerId, ids, null, null, cancellationToken);
    }

    public async Task<IReadOnlyList<NguoiKetNoiDto>> BLLayLoiMoiDaGuiAsync(CancellationToken cancellationToken)
    {
        var viewerId = TaiKhoanIdHienTai();
        var loiMois = await ketBanRepository.DLGetLoiMoiDaGuiAsync(viewerId, cancellationToken);
        var ids = loiMois.Select(l => l.nguoi_nhan_id).Distinct().ToList();
        return await DungDanhSachNguoiKetNoiAsync(viewerId, ids, null, null, cancellationToken);
    }

    private async Task<TrangThaiKetNoiDto> LayTrangThaiGiuaHaiNguoiAsync(
        Guid userId,
        Guid doiPhuongId,
        CancellationToken cancellationToken)
    {
        if (userId == doiPhuongId)
        {
            return new TrangThaiKetNoiDto(
                doiPhuongId,
                TrangThaiKetNoiText.ChuaKetBan,
                null,
                false,
                false,
                false,
                false);
        }

        var ketBan = await ketBanRepository.DLFindHieuLucAsync(userId, doiPhuongId, cancellationToken);
        var (trangThai, loiMoiId) = ketBan switch
        {
            null => (TrangThaiKetNoiText.ChuaKetBan, (Guid?)null),
            { trang_thai: TrangThaiKetBan.da_chap_nhan } => (TrangThaiKetNoiText.BanBe, ketBan.Id),
            { trang_thai: TrangThaiKetBan.cho_phan_hoi } when ketBan.nguoi_gui_id == userId =>
                (TrangThaiKetNoiText.DaGuiLoiMoi, ketBan.Id),
            { trang_thai: TrangThaiKetBan.cho_phan_hoi } => (TrangThaiKetNoiText.NhanLoiMoi, ketBan.Id),
            _ => (TrangThaiKetNoiText.ChuaKetBan, (Guid?)null),
        };

        var dangTheoDoi = await theoDoiRepository.DLExistsAsync(userId, doiPhuongId, cancellationToken);
        var duocTheoDoi = await theoDoiRepository.DLExistsAsync(doiPhuongId, userId, cancellationToken);
        var daChan = await chanRepository.DLExistsAsync(userId, doiPhuongId, cancellationToken);
        var biChan = await chanRepository.DLExistsAsync(doiPhuongId, userId, cancellationToken);

        return new TrangThaiKetNoiDto(doiPhuongId, trangThai, loiMoiId, dangTheoDoi, duocTheoDoi, daChan, biChan);
    }

    private async Task<IReadOnlyList<NguoiKetNoiDto>> DungDanhSachNguoiKetNoiAsync(
        Guid viewerId,
        IReadOnlyList<Guid> targetIds,
        string? vaiTro,
        string? search,
        CancellationToken cancellationToken)
    {
        if (targetIds.Count == 0)
        {
            return [];
        }

        var hoSos = await hoSoRepository.DLFindByTaiKhoanIdsAsync(targetIds, cancellationToken);
        var hoSoById = hoSos.ToDictionary(h => h.tai_khoan_id);

        var daChanIds = (await chanRepository.DLGetDaChanIdsAsync(viewerId, cancellationToken)).ToHashSet();
        var banBeIds = (await ketBanRepository.DLGetBanBeIdsAsync(viewerId, cancellationToken)).ToHashSet();
        var loiMoiNhanByGui = (await ketBanRepository.DLGetLoiMoiNhanAsync(viewerId, cancellationToken))
            .ToDictionary(k => k.nguoi_gui_id, k => k.Id);
        var loiMoiGuiByNhan = (await ketBanRepository.DLGetLoiMoiDaGuiAsync(viewerId, cancellationToken))
            .ToDictionary(k => k.nguoi_nhan_id, k => k.Id);
        var dangTheoDoiIds = (await theoDoiRepository.DLGetDangTheoDoiIdsAsync(viewerId, cancellationToken)).ToHashSet();
        var nguoiTheoDoiIds = (await theoDoiRepository.DLGetNguoiTheoDoiIdsAsync(viewerId, cancellationToken)).ToHashSet();

        var keyword = search?.Trim();
        var roleFilter = vaiTro?.Trim().ToLowerInvariant();
        var ketQua = new List<NguoiKetNoiDto>(targetIds.Count);

        foreach (var id in targetIds)
        {
            if (daChanIds.Contains(id) || !hoSoById.TryGetValue(id, out var hoSo))
            {
                continue;
            }

            if (roleFilter is "pt" && hoSo.loai_nguoi_dung is not (LoaiNguoiDung.pt or LoaiNguoiDung.ca_hai))
            {
                continue;
            }

            if (roleFilter is "hoc_vien" && hoSo.loai_nguoi_dung is not LoaiNguoiDung.hoc_vien)
            {
                continue;
            }

            if (!string.IsNullOrEmpty(keyword))
            {
                var matchName = hoSo.ten_hien_thi.Contains(keyword, StringComparison.OrdinalIgnoreCase);
                var matchUsername = hoSo.ten_nguoi_dung is not null
                    && hoSo.ten_nguoi_dung.Contains(keyword, StringComparison.OrdinalIgnoreCase);
                if (!matchName && !matchUsername)
                {
                    continue;
                }
            }

            string trangThaiKetBan;
            Guid? loiMoiId = null;
            if (id == viewerId)
            {
                trangThaiKetBan = TrangThaiKetNoiText.ChuaKetBan;
            }
            else if (banBeIds.Contains(id))
            {
                trangThaiKetBan = TrangThaiKetNoiText.BanBe;
            }
            else if (loiMoiGuiByNhan.TryGetValue(id, out var sentId))
            {
                trangThaiKetBan = TrangThaiKetNoiText.DaGuiLoiMoi;
                loiMoiId = sentId;
            }
            else if (loiMoiNhanByGui.TryGetValue(id, out var recvId))
            {
                trangThaiKetBan = TrangThaiKetNoiText.NhanLoiMoi;
                loiMoiId = recvId;
            }
            else
            {
                trangThaiKetBan = TrangThaiKetNoiText.ChuaKetBan;
            }

            ketQua.Add(new NguoiKetNoiDto(
                id,
                hoSo.ten_hien_thi,
                hoSo.ten_nguoi_dung,
                hoSo.loai_nguoi_dung.ToString(),
                hoSo.anh_dai_dien_tep_tin_id,
                trangThaiKetBan,
                loiMoiId,
                dangTheoDoiIds.Contains(id),
                nguoiTheoDoiIds.Contains(id)));
        }

        return ketQua;
    }
}
