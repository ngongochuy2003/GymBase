using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using GymBase.DLBiz.Contract.DLChanTaiKhoan;
using GymBase.BLBiz.BLLoTrinh;
using GymBase.BLBiz.BLNguoiDung;
using GymBase.BLBiz.BLNhanTin;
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
    TenNguoiDungService tenNguoiDung,
    IThongBaoTao thongBaoTao,
    ICuocGoiDongKhiChan cuocGoiDongKhiChan,
    DongLoTrinhTrongService dongLoTrinhTrong,
    HoiThoaiDoiService hoiThoaiDoi,
    IGiaoDich giaoDich,
    ICurrentUser currentUser,
    TimeProvider timeProvider)
{
    /// <summary>Thông báo kết bạn mở hồ sơ người kia: <c>doi_tuong_id</c> là Id tài khoản của họ, không phải Id lời mời.</summary>
    private const string LoaiDoiTuongTaiKhoan = "tai_khoan";

    private DateTime UtcNow => timeProvider.GetUtcNow().UtcDateTime;

    private Guid TaiKhoanIdHienTai() => currentUser.UserId ?? throw new UnauthorizedException();

    public async Task<TrangThaiKetNoiDto> BLXemTrangThaiAsync(Guid doiPhuongId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        return await LayTrangThaiGiuaHaiNguoiAsync(userId, doiPhuongId, cancellationToken);
    }

    public async Task<TongQuanKetNoiDto> BLXemTongQuanAsync(Guid? taiKhoanId, CancellationToken cancellationToken)
    {
        var userId = await LayChuHoSoAsync(TaiKhoanIdHienTai(), taiKhoanId, cancellationToken);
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

        var hoSoNhan = await LayHoSoConDungAsync(nguoiNhanId, cancellationToken);

        var tenGui = await tenNguoiDung.BLDocTenAsync(userId, cancellationToken);

        var moi = new ket_ban
        {
            Id = Guid.CreateVersion7(),
            nguoi_gui_id = userId,
            nguoi_nhan_id = nguoiNhanId,
            trang_thai = TrangThaiKetBan.cho_phan_hoi,
            ngay_gui = UtcNow,
        };
        await giaoDich.ExecuteKhoaTaiKhoanAsync(
            [userId, nguoiNhanId],
            async ct =>
            {
                if (await chanRepository.DLExistsHaiChieuAsync(userId, nguoiNhanId, ct))
                {
                    throw new ForbiddenException("Không thể gửi lời mời vì một trong hai tài khoản đã chặn bên kia.", BizErrorCodes.UserBlocked);
                }

                if (!hoSoNhan.cho_phep_ket_ban)
                {
                    throw new BusinessRuleException("Người dùng này hiện không nhận lời mời kết bạn.", BizErrorCodes.ConnectionNotAllowed);
                }

                var hienTai = await ketBanRepository.DLFindHieuLucAsync(userId, nguoiNhanId, ct);
                if (hienTai is not null)
                {
                    var msg = hienTai.trang_thai == TrangThaiKetBan.da_chap_nhan
                        ? "Hai tài khoản đã là bạn bè."
                        : "Đã có lời mời kết bạn đang chờ phản hồi.";
                    throw new ConflictException(msg, BizErrorCodes.FriendRequestConflict);
                }

                await ketBanRepository.DLInsertAsync(moi, ct);
            },
            cancellationToken);

        await thongBaoTao.BLTaoAsync(
            new TaoThongBaoRequest(
                nguoiNhanId,
                nameof(LoaiThongBao.loi_moi_ket_ban),
                "Lời mời kết bạn mới",
                $"{tenGui} đã gửi lời mời kết bạn cho bạn.",
                LoaiDoiTuongTaiKhoan,
                userId,
                $"loi_moi_ket_ban:{moi.Id}"),
            cancellationToken);

        return await LayTrangThaiGiuaHaiNguoiAsync(userId, nguoiNhanId, cancellationToken);
    }

    /// <exception cref="NotFoundException">Chưa có hồ sơ, hoặc tài khoản đã xóa (kiểm tra chặn coi như bị chặn nên phải báo trước).</exception>
    private async Task<ho_so_nguoi_dung> LayHoSoConDungAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        var hoSo = await hoSoRepository.DLFindByTaiKhoanIdAsync(taiKhoanId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hồ sơ người dùng.", BizErrorCodes.ProfileNotFound);
        return hoSo.ngay_xoa is null
            ? hoSo
            : throw new NotFoundException("Tài khoản này không còn tồn tại.", BizErrorCodes.ProfileNotFound);
    }

    public async Task<TrangThaiKetNoiDto> BLChapNhanKetBanAsync(Guid loiMoiId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var loiMoi = await LayLoiMoiAsync(loiMoiId, cancellationToken);

        if (loiMoi.nguoi_nhan_id != userId)
        {
            throw new ForbiddenException("Bạn không có quyền chấp nhận lời mời này.");
        }

        var nguoiGuiId = loiMoi.nguoi_gui_id;
        var now = UtcNow;
        var ketQua = await giaoDich.ExecuteKhoaTaiKhoanAsync(
            [userId, nguoiGuiId], ct => GhiChapNhanAsync(loiMoiId, userId, nguoiGuiId, now, ct), cancellationToken);
        if (!ketQua.VuaChapNhan)
        {
            return await LayTrangThaiGiuaHaiNguoiAsync(userId, nguoiGuiId, cancellationToken);
        }

        if (ketQua.HoiThoaiMoKhoaId is { } cuocTroChuyenId)
        {
            await hoiThoaiDoi.BLPhatDoiTrangThaiAsync(cuocTroChuyenId, [userId, nguoiGuiId], cancellationToken);
        }

        var tenNhan = await tenNguoiDung.BLDocTenAsync(userId, cancellationToken);
        await thongBaoTao.BLTaoAsync(
            new TaoThongBaoRequest(
                nguoiGuiId,
                nameof(LoaiThongBao.chap_nhan_ket_ban),
                "Lời mời kết bạn được chấp nhận",
                $"{tenNhan} đã đồng ý kết bạn với bạn.",
                LoaiDoiTuongTaiKhoan,
                userId,
                $"chap_nhan_ket_ban:{loiMoiId}"),
            cancellationToken);

        return await LayTrangThaiGiuaHaiNguoiAsync(userId, nguoiGuiId, cancellationToken);
    }

    /// <summary>Gọi khi đã khóa hai tài khoản. Lời mời đã được chấp nhận từ trước (bấm nhiều lần) thì không ghi gì thêm.</summary>
    private async Task<(bool VuaChapNhan, Guid? HoiThoaiMoKhoaId)> GhiChapNhanAsync(
        Guid loiMoiId, Guid userId, Guid nguoiGuiId, DateTime now, CancellationToken cancellationToken)
    {
        var loiMoi = await LayLoiMoiAsync(loiMoiId, cancellationToken);
        if (loiMoi.trang_thai == TrangThaiKetBan.da_chap_nhan)
        {
            return (false, null);
        }

        KiemTraConCho(loiMoi);
        if (await chanRepository.DLExistsHaiChieuAsync(userId, nguoiGuiId, cancellationToken))
        {
            throw new ForbiddenException("Không thể chấp nhận vì một trong hai tài khoản đã chặn bên kia.", BizErrorCodes.UserBlocked);
        }

        loiMoi.trang_thai = TrangThaiKetBan.da_chap_nhan;
        loiMoi.ngay_phan_hoi = now;
        await ketBanRepository.DLUpdateAsync(loiMoi, cancellationToken);

        // Quy tắc cốt lõi: chấp nhận kết bạn tự động tạo quan hệ theo dõi hai chiều.
        await theoDoiRepository.DLInsertIfNotExistsAsync(userId, nguoiGuiId, now, cancellationToken);
        await theoDoiRepository.DLInsertIfNotExistsAsync(nguoiGuiId, userId, now, cancellationToken);

        return (true, await hoiThoaiDoi.BLMoKhoaKhiKetBanAsync(userId, nguoiGuiId, now, cancellationToken));
    }

    private async Task<ket_ban> LayLoiMoiAsync(Guid loiMoiId, CancellationToken cancellationToken) =>
        await ketBanRepository.DLGetByIdAsync(loiMoiId, cancellationToken)
        ?? throw new NotFoundException("Không tìm thấy lời mời kết bạn.");

    private static void KiemTraConCho(ket_ban loiMoi)
    {
        if (loiMoi.trang_thai != TrangThaiKetBan.cho_phan_hoi)
        {
            throw new BusinessRuleException("Lời mời kết bạn không còn ở trạng thái chờ phản hồi.", BizErrorCodes.InvalidFriendRequestState);
        }
    }

    /// <summary>
    /// Từ chối hoặc hủy một lời mời còn chờ. Khóa hai tài khoản rồi đọc lại, để không đè lên lần chấp nhận vừa ghi.
    /// </summary>
    private Task DongLoiMoiAsync(ket_ban loiMoi, TrangThaiKetBan trangThai, CancellationToken cancellationToken) =>
        giaoDich.ExecuteKhoaTaiKhoanAsync(
            [loiMoi.nguoi_gui_id, loiMoi.nguoi_nhan_id],
            async ct =>
            {
                var hienTai = await LayLoiMoiAsync(loiMoi.Id, ct);
                KiemTraConCho(hienTai);
                hienTai.trang_thai = trangThai;
                hienTai.ngay_phan_hoi = UtcNow;
                await ketBanRepository.DLUpdateAsync(hienTai, ct);
            },
            cancellationToken);

    public async Task<TrangThaiKetNoiDto> BLTuChoiKetBanAsync(Guid loiMoiId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var loiMoi = await LayLoiMoiAsync(loiMoiId, cancellationToken);

        if (loiMoi.nguoi_nhan_id != userId)
        {
            throw new ForbiddenException("Bạn không có quyền từ chối lời mời này.");
        }

        await DongLoiMoiAsync(loiMoi, TrangThaiKetBan.tu_choi, cancellationToken);

        return await LayTrangThaiGiuaHaiNguoiAsync(userId, loiMoi.nguoi_gui_id, cancellationToken);
    }

    public async Task<TrangThaiKetNoiDto> BLHuyLoiMoiKetBanAsync(Guid loiMoiId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var loiMoi = await LayLoiMoiAsync(loiMoiId, cancellationToken);

        if (loiMoi.nguoi_gui_id != userId)
        {
            throw new ForbiddenException("Bạn không có quyền hủy lời mời này.");
        }

        await DongLoiMoiAsync(loiMoi, TrangThaiKetBan.da_huy, cancellationToken);

        return await LayTrangThaiGiuaHaiNguoiAsync(userId, loiMoi.nguoi_nhan_id, cancellationToken);
    }

    public async Task<TrangThaiKetNoiDto> BLHuyKetBanAsync(Guid doiPhuongId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var now = UtcNow;
        await giaoDich.ExecuteKhoaTaiKhoanAsync(
            [userId, doiPhuongId],
            async ct =>
            {
                var ketBan = await ketBanRepository.DLFindHieuLucAsync(userId, doiPhuongId, ct);
                if (ketBan is null || ketBan.trang_thai != TrangThaiKetBan.da_chap_nhan)
                {
                    throw new NotFoundException("Hai tài khoản hiện không phải bạn bè.");
                }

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

        var hoSo = await LayHoSoConDungAsync(mucTieuId, cancellationToken);

        await giaoDich.ExecuteKhoaTaiKhoanAsync(
            [userId, mucTieuId],
            async ct =>
            {
                if (await chanRepository.DLExistsHaiChieuAsync(userId, mucTieuId, ct))
                {
                    throw new ForbiddenException("Không thể theo dõi vì một trong hai tài khoản đã chặn bên kia.", BizErrorCodes.UserBlocked);
                }

                if (!hoSo.cho_phep_theo_doi)
                {
                    throw new BusinessRuleException("Người dùng này hiện không cho phép theo dõi.", BizErrorCodes.ConnectionNotAllowed);
                }

                await theoDoiRepository.DLInsertIfNotExistsAsync(userId, mucTieuId, UtcNow, ct);
            },
            cancellationToken);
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
        IReadOnlyList<Guid> loTrinhMatNguoi = [];
        await giaoDich.ExecuteKhoaTaiKhoanAsync(
            [userId, mucTieuId],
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
                loTrinhMatNguoi = await loTrinhThanhVienRepository.DLChamDutGiuaHaiTaiKhoanAsync(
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

        foreach (var loTrinhId in loTrinhMatNguoi)
        {
            await dongLoTrinhTrong.BLDongNeuKhongConHocVienAsync(loTrinhId);
        }

        // Sau COMMIT: cuộc gọi đang có giữa hai người bị đóng, người bị chặn bị đuổi khỏi phòng.
        await cuocGoiDongKhiChan.BLDongKhiChanAsync(userId, mucTieuId, cancellationToken);
        foreach (var nguoi in nguoiVuaRoiNhom)
        {
            await cuocGoiDongKhiChan.BLDuoiKhiRoiNhomAsync(nguoi.CuocTroChuyenId, nguoi.TaiKhoanId, cancellationToken);
        }

        foreach (var nhomId in nguoiVuaRoiNhom.Select(n => n.CuocTroChuyenId).Distinct())
        {
            await hoiThoaiDoi.BLPhatNguoiRoiNhomAsync(nhomId, cancellationToken);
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
        var targetId = await LayChuHoSoAsync(viewerId, taiKhoanId, cancellationToken);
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
        var targetId = await LayChuHoSoAsync(viewerId, taiKhoanId, cancellationToken);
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
        var targetId = await LayChuHoSoAsync(viewerId, taiKhoanId, cancellationToken);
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

    /// <summary>Người có danh sách đang xem, không chỉ định thì là <paramref name="nguoiXemId"/>.</summary>
    /// <exception cref="ForbiddenException">Hai người đã chặn nhau, như khi mở hồ sơ.</exception>
    private async Task<Guid> LayChuHoSoAsync(Guid nguoiXemId, Guid? taiKhoanId, CancellationToken cancellationToken)
    {
        if (taiKhoanId is not { } chuHoSo || chuHoSo == nguoiXemId)
        {
            return nguoiXemId;
        }

        return await chanRepository.DLExistsHaiChieuAsync(nguoiXemId, chuHoSo, cancellationToken)
            ? throw new ForbiddenException("Không thể xem hồ sơ này.", BizErrorCodes.UserBlocked)
            : chuHoSo;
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

        var chanNhauIds = await chanRepository.DLGetBiChanTrongAsync(viewerId, targetIds, cancellationToken);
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
            if (chanNhauIds.Contains(id) || !hoSoById.TryGetValue(id, out var hoSo))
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
