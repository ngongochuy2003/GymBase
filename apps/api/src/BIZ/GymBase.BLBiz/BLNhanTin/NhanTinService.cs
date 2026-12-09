using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using GymBase.Base.Validation;
using GymBase.DLBiz.Contract.DLChanTaiKhoan;
using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.DLBiz.Contract.DLKetBan;
using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.ThongBao;

namespace GymBase.BLBiz.BLNhanTin;

/// <summary>
/// Quản lý hội thoại trực tiếp, tin nhắn chờ và quyền liên hệ theo OD-03–06.
/// </summary>
public sealed class NhanTinService(
    ICuocTroChuyenRepository cuocTroChuyenRepository,
    ITinNhanRepository tinNhanRepository,
    IKetBanRepository ketBanRepository,
    IChanTaiKhoanRepository chanRepository,
    IHoSoNguoiDungRepository hoSoRepository,
    IThongBaoTao thongBaoTao,
    IGiaoDich giaoDich,
    ICurrentUser currentUser,
    TimeProvider timeProvider,
    IValidator<GuiTinNhanDto> guiTinNhanValidator)
{
    private DateTime UtcNow => timeProvider.GetUtcNow().UtcDateTime;

    private Guid TaiKhoanIdHienTai() => currentUser.UserId ?? throw new UnauthorizedException();

    private const int SoHoiThoaiMacDinh = 50;

    public async Task<IReadOnlyList<CuocTroChuyenDto>> BLLayDanhSachHoiThoaiAsync(
        string? nhom,
        int limit,
        DateTime? truocNgay,
        CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var filter = nhom?.Trim().ToLowerInvariant();
        TrangThaiHoiThoai? trangThai = filter switch
        {
            "chinh" => TrangThaiHoiThoai.da_chap_nhan,
            "cho" => TrangThaiHoiThoai.dang_cho,
            _ => null,
        };

        var trang = await cuocTroChuyenRepository.DLGetHoiThoaiTrucTiepAsync(
            userId,
            trangThai,
            limit <= 0 ? SoHoiThoaiMacDinh : limit,
            truocNgay,
            cancellationToken);
        if (trang.Count == 0)
        {
            return [];
        }

        // Số truy vấn cố định, không tăng theo số hội thoại trong trang.
        var ids = trang.Select(h => h.Id).ToList();
        var thanhViens = (await cuocTroChuyenRepository.DLGetThanhVienNhieuAsync(ids, cancellationToken))
            .GroupBy(tv => tv.cuoc_tro_chuyen_id)
            .ToDictionary(g => g.Key, g => g.ToList());
        var doiPhuongIds = thanhViens.Values
            .SelectMany(v => v)
            .Where(tv => tv.tai_khoan_id != userId)
            .Select(tv => tv.tai_khoan_id)
            .Distinct()
            .ToList();

        var hoSos = (await hoSoRepository.DLFindByTaiKhoanIdsAsync(doiPhuongIds, cancellationToken))
            .ToDictionary(h => h.tai_khoan_id);
        var tinCuois = await tinNhanRepository.DLGetTinCuoiNhieuAsync(ids, cancellationToken);
        var chuaDocs = await tinNhanRepository.DLCountChuaDocNhieuAsync(userId, ids, cancellationToken);
        var biChans = await chanRepository.DLGetBiChanTrongAsync(userId, doiPhuongIds, cancellationToken);
        var banBeIds = (await ketBanRepository.DLGetBanBeIdsAsync(userId, cancellationToken)).ToHashSet();

        var ketQua = new List<CuocTroChuyenDto>(trang.Count);
        foreach (var hoiThoai in trang)
        {
            var doiPhuong = thanhViens.GetValueOrDefault(hoiThoai.Id)?.FirstOrDefault(tv => tv.tai_khoan_id != userId);
            if (doiPhuong is null || !hoSos.TryGetValue(doiPhuong.tai_khoan_id, out var hoSo))
            {
                continue;
            }

            ketQua.Add(new CuocTroChuyenDto(
                hoiThoai.Id,
                hoiThoai.trang_thai_hoi_thoai,
                hoiThoai.nguoi_khoi_tao_id == userId,
                doiPhuong.tai_khoan_id,
                hoSo.ten_hien_thi,
                hoSo.ten_nguoi_dung,
                hoSo.loai_nguoi_dung,
                hoSo.anh_dai_dien_tep_tin_id,
                tinCuois.GetValueOrDefault(hoiThoai.Id)?.noi_dung,
                hoiThoai.ngay_cap_nhat,
                chuaDocs.GetValueOrDefault(hoiThoai.Id),
                biChans.Contains(doiPhuong.tai_khoan_id),
                banBeIds.Contains(doiPhuong.tai_khoan_id)));
        }

        return ketQua;
    }

    public async Task<CuocTroChuyenDto> BLXemHoiThoaiAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var hoiThoai = await cuocTroChuyenRepository.DLGetByIdAsync(cuocTroChuyenId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cuộc trò chuyện.");

        _ = await cuocTroChuyenRepository.DLFindThanhVienAsync(cuocTroChuyenId, userId, cancellationToken)
            ?? throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");

        var banBeIds = (await ketBanRepository.DLGetBanBeIdsAsync(userId, cancellationToken)).ToHashSet();
        return await DungCuocTroChuyenDtoAsync(userId, hoiThoai, banBeIds, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy thông tin đối phương.");
    }

    public async Task<CuocTroChuyenDto> BLMoHoiThoaiVoiNguoiAsync(
        Guid nguoiNhanId,
        CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        if (userId == nguoiNhanId)
        {
            throw new BusinessRuleException("Không thể nhắn tin cho chính mình.", BizErrorCodes.ConnectionNotAllowed);
        }

        _ = await hoSoRepository.DLFindByTaiKhoanIdAsync(nguoiNhanId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hồ sơ người dùng.", BizErrorCodes.ProfileNotFound);

        var maDoi = TaoMaHoiThoaiDoi(userId, nguoiNhanId);
        var hienCo = await cuocTroChuyenRepository.DLFindByMaHoiThoaiDoiAsync(maDoi, cancellationToken);
        if (hienCo is not null)
        {
            var banBeSet = (await ketBanRepository.DLGetBanBeIdsAsync(userId, cancellationToken)).ToHashSet();
            return await DungCuocTroChuyenDtoAsync(userId, hienCo, banBeSet, cancellationToken)
                ?? throw new NotFoundException("Không tìm thấy cuộc trò chuyện.");
        }

        if (await chanRepository.DLExistsHaiChieuAsync(userId, nguoiNhanId, cancellationToken))
        {
            throw new ForbiddenException("Không thể liên hệ vì một trong hai tài khoản đã chặn bên kia.", BizErrorCodes.UserBlocked);
        }

        var laBan = await LaBanBeAsync(userId, nguoiNhanId, cancellationToken);
        var now = UtcNow;
        var moi = new cuoc_tro_chuyen
        {
            Id = Guid.CreateVersion7(),
            loai_cuoc_tro_chuyen = LoaiCuocTroChuyen.truc_tiep,
            ma_hoi_thoai_doi = maDoi,
            trang_thai_hoi_thoai = laBan ? TrangThaiHoiThoai.da_chap_nhan : TrangThaiHoiThoai.dang_cho,
            nguoi_khoi_tao_id = userId,
            ngay_chap_nhan = laBan ? now : null,
            ngay_tao = now,
            ngay_cap_nhat = now,
        };

        await giaoDich.ExecuteAsync(
            async ct =>
            {
                await cuocTroChuyenRepository.DLInsertAsync(moi, ct);
                await cuocTroChuyenRepository.DLThemThanhVienAsync(
                    new thanh_vien_cuoc_tro_chuyen { cuoc_tro_chuyen_id = moi.Id, tai_khoan_id = userId, ngay_tham_gia = now },
                    ct);
                await cuocTroChuyenRepository.DLThemThanhVienAsync(
                    new thanh_vien_cuoc_tro_chuyen { cuoc_tro_chuyen_id = moi.Id, tai_khoan_id = nguoiNhanId, ngay_tham_gia = now },
                    ct);
            },
            cancellationToken);

        var banBeIds = (await ketBanRepository.DLGetBanBeIdsAsync(userId, cancellationToken)).ToHashSet();
        return await DungCuocTroChuyenDtoAsync(userId, moi, banBeIds, cancellationToken)
            ?? throw new NotFoundException("Không thể khởi tạo cuộc trò chuyện.");
    }

    public async Task<IReadOnlyList<TinNhanDto>> BLLayTinNhanAsync(
        Guid cuocTroChuyenId,
        int limit,
        DateTime? truocNgay,
        CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        _ = await cuocTroChuyenRepository.DLFindThanhVienAsync(cuocTroChuyenId, userId, cancellationToken)
            ?? throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");

        var rows = await tinNhanRepository.DLGetTheoCuocTroChuyenAsync(
            cuocTroChuyenId,
            limit <= 0 ? 30 : limit,
            truocNgay,
            cancellationToken);

        return rows.Select(t => ToTinNhanDto(t, userId)).ToList();
    }

    public async Task<TinNhanDto> BLGuiTinNhanAsync(GuiTinNhanDto dto, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        await guiTinNhanValidator.ValidateOrThrowAsync(dto, cancellationToken);

        var daTonTai = await tinNhanRepository.DLFindByClientKeyAsync(userId, dto.ma_tin_nhan_client, cancellationToken);
        if (daTonTai is not null)
        {
            return ToTinNhanDto(daTonTai, userId);
        }

        cuoc_tro_chuyen? hoiThoai;
        Guid doiPhuongId;

        if (dto.cuoc_tro_chuyen_id.HasValue)
        {
            hoiThoai = await cuocTroChuyenRepository.DLGetByIdAsync(dto.cuoc_tro_chuyen_id.Value, cancellationToken)
                ?? throw new NotFoundException("Không tìm thấy cuộc trò chuyện.");
            var thanhViens = await cuocTroChuyenRepository.DLGetThanhVienAsync(hoiThoai.Id, cancellationToken);
            if (thanhViens.All(tv => tv.tai_khoan_id != userId))
            {
                throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");
            }

            doiPhuongId = thanhViens.FirstOrDefault(tv => tv.tai_khoan_id != userId)?.tai_khoan_id
                ?? throw new NotFoundException("Không tìm thấy người nhận.");
        }
        else
        {
            doiPhuongId = dto.nguoi_nhan_id!.Value;
            if (doiPhuongId == userId)
            {
                throw new BusinessRuleException("Không thể gửi tin nhắn cho chính mình.", BizErrorCodes.ConnectionNotAllowed);
            }

            _ = await hoSoRepository.DLFindByTaiKhoanIdAsync(doiPhuongId, cancellationToken)
                ?? throw new NotFoundException("Không tìm thấy hồ sơ người nhận.", BizErrorCodes.ProfileNotFound);

            hoiThoai = await cuocTroChuyenRepository.DLFindByMaHoiThoaiDoiAsync(
                TaoMaHoiThoaiDoi(userId, doiPhuongId),
                cancellationToken);
        }

        if (await chanRepository.DLExistsHaiChieuAsync(userId, doiPhuongId, cancellationToken))
        {
            throw new ForbiddenException("Không thể liên hệ vì một trong hai tài khoản đã chặn bên kia.", BizErrorCodes.UserBlocked);
        }

        var laBan = await LaBanBeAsync(userId, doiPhuongId, cancellationToken);
        var now = UtcNow;

        if (hoiThoai is not null)
        {
            if (hoiThoai.trang_thai_hoi_thoai != TrangThaiHoiThoai.da_chap_nhan)
            {
                if (laBan)
                {
                    hoiThoai.trang_thai_hoi_thoai = TrangThaiHoiThoai.da_chap_nhan;
                    hoiThoai.ngay_chap_nhan = now;
                }
                else if (hoiThoai.trang_thai_hoi_thoai == TrangThaiHoiThoai.tu_choi)
                {
                    throw new BusinessRuleException("Tin nhắn chờ đã bị từ chối.", BizErrorCodes.MessageRequestInvalidState);
                }
                else
                {
                    if (hoiThoai.nguoi_khoi_tao_id != userId)
                    {
                        throw new BusinessRuleException(
                            "Hãy chấp nhận tin nhắn chờ trước khi trả lời.",
                            BizErrorCodes.MessageRequestInvalidState);
                    }

                    if (dto.tep_tin_id.HasValue)
                    {
                        throw new BusinessRuleException(
                            "Chưa thể gửi ảnh, video hoặc tệp trước khi tin nhắn chờ được chấp nhận.",
                            BizErrorCodes.MessageMediaNotAllowed);
                    }

                    var soTinDaGui = await tinNhanRepository.DLCountCuaNguoiGuiAsync(hoiThoai.Id, userId, cancellationToken);
                    if (soTinDaGui >= 1)
                    {
                        throw new BusinessRuleException(
                            "Bạn chỉ được gửi một tin nhắn văn bản vào tin nhắn chờ cho đến khi được chấp nhận.",
                            BizErrorCodes.MessageRequestLimitReached);
                    }
                }
            }
        }
        else
        {
            if (!laBan && dto.tep_tin_id.HasValue)
            {
                throw new BusinessRuleException(
                    "Chưa thể gửi ảnh, video hoặc tệp trước khi tin nhắn chờ được chấp nhận.",
                    BizErrorCodes.MessageMediaNotAllowed);
            }
        }

        var tinMoi = await giaoDich.ExecuteAsync(
            async ct =>
            {
                var taoMoiHoiThoai = hoiThoai is null;
                if (hoiThoai is null)
                {
                    hoiThoai = new cuoc_tro_chuyen
                    {
                        Id = Guid.CreateVersion7(),
                        loai_cuoc_tro_chuyen = LoaiCuocTroChuyen.truc_tiep,
                        ma_hoi_thoai_doi = TaoMaHoiThoaiDoi(userId, doiPhuongId),
                        trang_thai_hoi_thoai = laBan ? TrangThaiHoiThoai.da_chap_nhan : TrangThaiHoiThoai.dang_cho,
                        nguoi_khoi_tao_id = userId,
                        ngay_chap_nhan = laBan ? now : null,
                        ngay_tao = now,
                        ngay_cap_nhat = now,
                    };
                    await cuocTroChuyenRepository.DLInsertAsync(hoiThoai, ct);
                    await cuocTroChuyenRepository.DLThemThanhVienAsync(
                        new thanh_vien_cuoc_tro_chuyen { cuoc_tro_chuyen_id = hoiThoai.Id, tai_khoan_id = userId, ngay_tham_gia = now, ngay_doc_den = now },
                        ct);
                    await cuocTroChuyenRepository.DLThemThanhVienAsync(
                        new thanh_vien_cuoc_tro_chuyen { cuoc_tro_chuyen_id = hoiThoai.Id, tai_khoan_id = doiPhuongId, ngay_tham_gia = now },
                        ct);
                }
                else
                {
                    hoiThoai.ngay_cap_nhat = now;
                    await cuocTroChuyenRepository.DLUpdateAsync(hoiThoai, ct);
                    await cuocTroChuyenRepository.DLCapNhatNgayDocDenAsync(hoiThoai.Id, userId, now, ct);
                }

                var tin = new tin_nhan
                {
                    Id = Guid.CreateVersion7(),
                    cuoc_tro_chuyen_id = hoiThoai.Id,
                    nguoi_gui_id = userId,
                    ma_tin_nhan_client = dto.ma_tin_nhan_client,
                    loai_tin_nhan = dto.tep_tin_id.HasValue
                        ? (string.IsNullOrWhiteSpace(dto.noi_dung) ? LoaiTinNhan.tep_tin : LoaiTinNhan.hon_hop)
                        : LoaiTinNhan.van_ban,
                    noi_dung = dto.noi_dung?.Trim(),
                    ngay_gui = now,
                };
                await tinNhanRepository.DLInsertAsync(tin, ct);
                return tin;
            },
            cancellationToken);

        var hoSoGui = await hoSoRepository.DLFindByTaiKhoanIdAsync(userId, cancellationToken);
        var tenGui = hoSoGui?.ten_hien_thi ?? "Một người dùng";
        await thongBaoTao.BLTaoAsync(
            new TaoThongBaoRequest(
                doiPhuongId,
                nameof(LoaiThongBao.tin_nhan),
                "Tin nhắn mới",
                $"{tenGui} đã gửi một tin nhắn cho bạn.",
                "tin_nhan",
                tinMoi.cuoc_tro_chuyen_id,
                $"tin_nhan:{tinMoi.Id}"),
            cancellationToken);

        return ToTinNhanDto(tinMoi, userId);
    }

    public async Task<CuocTroChuyenDto> BLChapNhanHoiThoaiAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var hoiThoai = await cuocTroChuyenRepository.DLGetByIdAsync(cuocTroChuyenId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cuộc trò chuyện.");

        var thanhViens = await cuocTroChuyenRepository.DLGetThanhVienAsync(cuocTroChuyenId, cancellationToken);
        if (thanhViens.All(tv => tv.tai_khoan_id != userId))
        {
            throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");
        }

        if (hoiThoai.nguoi_khoi_tao_id == userId)
        {
            throw new ForbiddenException("Chỉ người nhận tin nhắn chờ mới có quyền chấp nhận.");
        }

        var doiPhuongId = thanhViens.FirstOrDefault(tv => tv.tai_khoan_id != userId)?.tai_khoan_id;
        if (doiPhuongId.HasValue && await chanRepository.DLExistsHaiChieuAsync(userId, doiPhuongId.Value, cancellationToken))
        {
            throw new ForbiddenException("Không thể chấp nhận vì một trong hai tài khoản đã chặn bên kia.", BizErrorCodes.UserBlocked);
        }

        if (hoiThoai.trang_thai_hoi_thoai == TrangThaiHoiThoai.dang_cho)
        {
            var now = UtcNow;
            hoiThoai.trang_thai_hoi_thoai = TrangThaiHoiThoai.da_chap_nhan;
            hoiThoai.ngay_chap_nhan = now;
            hoiThoai.ngay_cap_nhat = now;
            await cuocTroChuyenRepository.DLUpdateAsync(hoiThoai, cancellationToken);
        }

        var banBeIds = (await ketBanRepository.DLGetBanBeIdsAsync(userId, cancellationToken)).ToHashSet();
        return await DungCuocTroChuyenDtoAsync(userId, hoiThoai, banBeIds, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy thông tin đối phương.");
    }

    public async Task<CuocTroChuyenDto> BLTuChoiHoiThoaiAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var hoiThoai = await cuocTroChuyenRepository.DLGetByIdAsync(cuocTroChuyenId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cuộc trò chuyện.");

        var thanhViens = await cuocTroChuyenRepository.DLGetThanhVienAsync(cuocTroChuyenId, cancellationToken);
        if (thanhViens.All(tv => tv.tai_khoan_id != userId))
        {
            throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");
        }

        if (hoiThoai.nguoi_khoi_tao_id == userId)
        {
            throw new ForbiddenException("Chỉ người nhận tin nhắn chờ mới có quyền từ chối.");
        }

        if (hoiThoai.trang_thai_hoi_thoai == TrangThaiHoiThoai.dang_cho)
        {
            hoiThoai.trang_thai_hoi_thoai = TrangThaiHoiThoai.tu_choi;
            hoiThoai.ngay_cap_nhat = UtcNow;
            await cuocTroChuyenRepository.DLUpdateAsync(hoiThoai, cancellationToken);
        }

        var banBeIds = (await ketBanRepository.DLGetBanBeIdsAsync(userId, cancellationToken)).ToHashSet();
        return await DungCuocTroChuyenDtoAsync(userId, hoiThoai, banBeIds, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy thông tin đối phương.");
    }

    public async Task BLDanhDauDaDocAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        _ = await cuocTroChuyenRepository.DLFindThanhVienAsync(cuocTroChuyenId, userId, cancellationToken)
            ?? throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");

        await cuocTroChuyenRepository.DLCapNhatNgayDocDenAsync(cuocTroChuyenId, userId, UtcNow, cancellationToken);
    }

    private async Task<bool> LaBanBeAsync(Guid userA, Guid userB, CancellationToken cancellationToken)
    {
        var kb = await ketBanRepository.DLFindHieuLucAsync(userA, userB, cancellationToken);
        return kb is { trang_thai: TrangThaiKetBan.da_chap_nhan };
    }

    private static string TaoMaHoiThoaiDoi(Guid a, Guid b) =>
        string.CompareOrdinal(a.ToString(), b.ToString()) <= 0
            ? $"{a}|{b}"
            : $"{b}|{a}";

    private async Task<CuocTroChuyenDto?> DungCuocTroChuyenDtoAsync(
        Guid userId,
        cuoc_tro_chuyen hoiThoai,
        HashSet<Guid> banBeIds,
        CancellationToken cancellationToken)
    {
        var thanhViens = await cuocTroChuyenRepository.DLGetThanhVienAsync(hoiThoai.Id, cancellationToken);
        var toi = thanhViens.FirstOrDefault(tv => tv.tai_khoan_id == userId);
        var doiPhuong = thanhViens.FirstOrDefault(tv => tv.tai_khoan_id != userId);
        if (doiPhuong is null)
        {
            return null;
        }

        var hoSoDoiPhuong = await hoSoRepository.DLFindByTaiKhoanIdAsync(doiPhuong.tai_khoan_id, cancellationToken);
        if (hoSoDoiPhuong is null)
        {
            return null;
        }

        var tinCuoi = await tinNhanRepository.DLFindTinCuoiAsync(hoiThoai.Id, cancellationToken);
        var soChuaDoc = await tinNhanRepository.DLCountChuaDocAsync(
            hoiThoai.Id,
            userId,
            toi?.ngay_doc_den,
            cancellationToken);
        var biChan = await chanRepository.DLExistsHaiChieuAsync(userId, doiPhuong.tai_khoan_id, cancellationToken);

        return new CuocTroChuyenDto(
            hoiThoai.Id,
            hoiThoai.trang_thai_hoi_thoai,
            hoiThoai.nguoi_khoi_tao_id == userId,
            doiPhuong.tai_khoan_id,
            hoSoDoiPhuong.ten_hien_thi,
            hoSoDoiPhuong.ten_nguoi_dung,
            hoSoDoiPhuong.loai_nguoi_dung,
            hoSoDoiPhuong.anh_dai_dien_tep_tin_id,
            tinCuoi?.noi_dung,
            hoiThoai.ngay_cap_nhat,
            soChuaDoc,
            biChan,
            banBeIds.Contains(doiPhuong.tai_khoan_id));
    }

    private static TinNhanDto ToTinNhanDto(tin_nhan tin, Guid userId) =>
        new(
            tin.Id,
            tin.cuoc_tro_chuyen_id,
            tin.nguoi_gui_id,
            tin.loai_tin_nhan,
            tin.noi_dung,
            tin.ngay_gui,
            tin.nguoi_gui_id == userId);
}
