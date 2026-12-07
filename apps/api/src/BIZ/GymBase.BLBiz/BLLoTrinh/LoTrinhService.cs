using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Entities;
using GymBase.Base.Exceptions;
using GymBase.Base.Validation;
using GymBase.DLBiz.Contract.DLChanTaiKhoan;
using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.DLBiz.Contract.DLKetBan;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.ThongBao;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>
/// Quản lý lộ trình, mời học viên (bạn bè đủ vai trò), chấp nhận kèm phạm vi chia sẻ và rời/đóng lộ trình (OD-07).
/// </summary>
public sealed class LoTrinhService(
    ILoTrinhRepository loTrinhRepository,
    ILoTrinhThanhVienRepository thanhVienRepository,
    IKetBanRepository ketBanRepository,
    IChanTaiKhoanRepository chanRepository,
    IHoSoNguoiDungRepository hoSoRepository,
    IThongBaoTao thongBaoTao,
    IGiaoDich giaoDich,
    ICurrentUser currentUser,
    TimeProvider timeProvider,
    IValidator<TaoLoTrinhDto> taoValidator)
{
    private static readonly string[] PhamViMacDinh =
    [
        "lich_tap",
        "bua_an",
        "can_nang",
        "anh_co_the",
    ];

    private DateTime UtcNow => timeProvider.GetUtcNow().UtcDateTime;

    private Guid TaiKhoanIdHienTai() => currentUser.UserId ?? throw new UnauthorizedException();

    public async Task<IReadOnlyList<HocVienDuDieuKienDto>> BLLayBanBeDuDieuKienAsync(
        CancellationToken cancellationToken)
    {
        var ptId = TaiKhoanIdHienTai();
        await KiemTraQuyenPtAsync(ptId, cancellationToken);

        var banBeIds = await ketBanRepository.DLGetBanBeIdsAsync(ptId, cancellationToken);
        if (banBeIds.Count == 0)
        {
            return [];
        }

        var hoSos = await hoSoRepository.DLGetByTaiKhoanIdsAsync(banBeIds, cancellationToken);
        var daChanIds = (await chanRepository.DLGetDaChanIdsAsync(ptId, cancellationToken)).ToHashSet();

        return hoSos
            .Where(h => !daChanIds.Contains(h.tai_khoan_id)
                && h.loai_nguoi_dung is LoaiNguoiDung.hoc_vien or LoaiNguoiDung.ca_hai)
            .OrderBy(h => h.ten_hien_thi)
            .Select(h => new HocVienDuDieuKienDto(
                h.tai_khoan_id,
                h.ten_hien_thi,
                h.ten_nguoi_dung,
                h.loai_nguoi_dung,
                h.anh_dai_dien_tep_tin_id))
            .ToList();
    }

    public async Task<IReadOnlyList<LoTrinhDto>> BLLayLoTrinhQuanLyAsync(CancellationToken cancellationToken)
    {
        var ptId = TaiKhoanIdHienTai();
        var list = await loTrinhRepository.DLGetCuaPtAsync(ptId, cancellationToken);
        var result = new List<LoTrinhDto>(list.Count);
        foreach (var lt in list)
        {
            result.Add(await DungLoTrinhDtoAsync(lt, cancellationToken));
        }

        return result;
    }

    public async Task<IReadOnlyList<LoTrinhDto>> BLLayLoTrinhCuaToiAsync(CancellationToken cancellationToken)
    {
        var hocVienId = TaiKhoanIdHienTai();
        var thanhViens = await thanhVienRepository.DLGetCuaHocVienAsync(hocVienId, cancellationToken);
        var loTrinhIds = thanhViens
            .Where(tv => tv.trang_thai is TrangThaiThanhVien.tham_gia or TrangThaiThanhVien.da_ket_thuc)
            .Select(tv => tv.lo_trinh_id)
            .Distinct()
            .ToList();

        var loTrinhs = await loTrinhRepository.DLGetTheoIdsAsync(loTrinhIds, cancellationToken);
        var result = new List<LoTrinhDto>(loTrinhs.Count);
        foreach (var lt in loTrinhs)
        {
            result.Add(await DungLoTrinhDtoAsync(lt, cancellationToken));
        }

        return result;
    }

    public async Task<IReadOnlyList<LoiMoiLoTrinhDto>> BLLayLoiMoiLoTrinhAsync(CancellationToken cancellationToken)
    {
        var hocVienId = TaiKhoanIdHienTai();
        var thanhViens = await thanhVienRepository.DLGetCuaHocVienAsync(hocVienId, cancellationToken);
        var choList = thanhViens.Where(tv => tv.trang_thai == TrangThaiThanhVien.cho_chap_nhan).ToList();
        if (choList.Count == 0)
        {
            return [];
        }

        var loTrinhs = (await loTrinhRepository.DLGetTheoIdsAsync(
                choList.Select(tv => tv.lo_trinh_id).Distinct().ToList(),
                cancellationToken))
            .ToDictionary(lt => lt.Id);

        var ptIds = loTrinhs.Values
            .Select(lt => lt.pt_id ?? lt.nguoi_tao_id)
            .Distinct()
            .ToList();
        var ptHoSos = (await hoSoRepository.DLGetByTaiKhoanIdsAsync(ptIds, cancellationToken))
            .ToDictionary(h => h.tai_khoan_id);

        var ketQua = new List<LoiMoiLoTrinhDto>();
        foreach (var tv in choList)
        {
            if (!loTrinhs.TryGetValue(tv.lo_trinh_id, out var lt))
            {
                continue;
            }

            var ptId = lt.pt_id ?? lt.nguoi_tao_id;
            var ptTen = ptHoSos.TryGetValue(ptId, out var hoSoPt) ? hoSoPt.ten_hien_thi : "PT";
            ketQua.Add(new LoiMoiLoTrinhDto(
                tv.Id,
                lt.Id,
                lt.ten_lo_trinh,
                lt.loai_lo_trinh,
                lt.mo_ta,
                lt.ngay_bat_dau,
                lt.ngay_ket_thuc,
                ptId,
                ptTen,
                tv.loi_nhan,
                tv.pham_vi_chia_se,
                tv.trang_thai,
                tv.ngay_moi));
        }

        return ketQua;
    }

    public async Task<LoTrinhDto> BLXemChiTietLoTrinhAsync(Guid loTrinhId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var loTrinh = await loTrinhRepository.DLGetByIdAsync(loTrinhId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lộ trình.");

        var laQuanLy = loTrinh.pt_id == userId || loTrinh.nguoi_tao_id == userId;
        var thanhVien = await thanhVienRepository.DLFindByLoTrinhVaHocVienAsync(loTrinhId, userId, cancellationToken);
        if (!laQuanLy && thanhVien is null)
        {
            throw new ForbiddenException("Bạn không có quyền xem lộ trình này.");
        }

        return await DungLoTrinhDtoAsync(loTrinh, cancellationToken);
    }

    public async Task<LoTrinhDto> BLTaoLoTrinhAsync(TaoLoTrinhDto dto, CancellationToken cancellationToken)
    {
        var ptId = TaiKhoanIdHienTai();
        await taoValidator.ValidateOrThrowAsync(dto, cancellationToken);
        await KiemTraQuyenPtAsync(ptId, cancellationToken);

        var hocVienIds = dto.hoc_vien_ids?.Distinct().ToList() ?? [];
        foreach (var hvId in hocVienIds)
        {
            await KiemTraDieuKienMoiHocVienAsync(ptId, hvId, cancellationToken);
        }

        var now = UtcNow;
        var loTrinh = new lo_trinh
        {
            Id = Guid.CreateVersion7(),
            pt_id = ptId,
            nguoi_tao_id = ptId,
            loai_lo_trinh = dto.loai_lo_trinh,
            ten_lo_trinh = dto.ten_lo_trinh.Trim(),
            mo_ta = string.IsNullOrWhiteSpace(dto.mo_ta) ? null : dto.mo_ta.Trim(),
            ngay_bat_dau = dto.ngay_bat_dau,
            ngay_ket_thuc = dto.ngay_ket_thuc,
            phien_ban = 1,
            trang_thai = TrangThaiLoTrinh.dang_hoat_dong,
        };
        loTrinh.MarkCreated(currentUser.UserName, now);

        var loiMois = new List<lo_trinh_thanh_vien>(hocVienIds.Count);
        var phamVi = ChuanHoaPhamVi(dto.pham_vi_chia_se);

        await giaoDich.ExecuteAsync(
            async ct =>
            {
                await loTrinhRepository.DLInsertAsync(loTrinh, ct);
                foreach (var hvId in hocVienIds)
                {
                    var tv = new lo_trinh_thanh_vien
                    {
                        Id = Guid.CreateVersion7(),
                        lo_trinh_id = loTrinh.Id,
                        hoc_vien_id = hvId,
                        trang_thai = TrangThaiThanhVien.cho_chap_nhan,
                        pham_vi_chia_se = phamVi,
                        loi_nhan = string.IsNullOrWhiteSpace(dto.loi_nhan) ? null : dto.loi_nhan.Trim(),
                        ngay_moi = now,
                    };
                    tv.MarkCreated(currentUser.UserName, now);
                    await thanhVienRepository.DLInsertAsync(tv, ct);
                    loiMois.Add(tv);
                }
            },
            cancellationToken);

        var hoSoPt = await hoSoRepository.DLFindByTaiKhoanIdAsync(ptId, cancellationToken);
        var tenPt = hoSoPt?.ten_hien_thi ?? "PT";
        foreach (var tv in loiMois)
        {
            await thongBaoTao.BLTaoAsync(
                new TaoThongBaoRequest(
                    tv.hoc_vien_id,
                    nameof(LoaiThongBao.loi_moi_lo_trinh),
                    "Lời mời tham gia lộ trình",
                    $"{tenPt} đã mời bạn tham gia lộ trình \"{loTrinh.ten_lo_trinh}\".",
                    "lo_trinh",
                    tv.Id,
                    $"loi_moi_lo_trinh:{tv.Id}"),
                cancellationToken);
        }

        return await DungLoTrinhDtoAsync(loTrinh, cancellationToken);
    }

    public async Task<ThanhVienLoTrinhDto> BLMoiHocVienAsync(
        Guid loTrinhId,
        MoiHocVienLoTrinhDto dto,
        CancellationToken cancellationToken)
    {
        var ptId = TaiKhoanIdHienTai();
        await KiemTraQuyenPtAsync(ptId, cancellationToken);

        var loTrinh = await loTrinhRepository.DLGetByIdAsync(loTrinhId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lộ trình.");

        if (loTrinh.pt_id != ptId && loTrinh.nguoi_tao_id != ptId)
        {
            throw new ForbiddenException("Bạn không sở hữu lộ trình này.");
        }

        if (loTrinh.trang_thai != TrangThaiLoTrinh.dang_hoat_dong)
        {
            throw new BusinessRuleException("Lộ trình không còn hoạt động.", BizErrorCodes.RoadmapMemberInvalidState);
        }

        await KiemTraDieuKienMoiHocVienAsync(ptId, dto.hoc_vien_id, cancellationToken);

        var daCo = await thanhVienRepository.DLFindByLoTrinhVaHocVienAsync(loTrinhId, dto.hoc_vien_id, cancellationToken);
        if (daCo is { trang_thai: TrangThaiThanhVien.cho_chap_nhan or TrangThaiThanhVien.tham_gia })
        {
            throw new ConflictException("Học viên đã được mời hoặc đang tham gia lộ trình này.");
        }

        var now = UtcNow;
        var tv = new lo_trinh_thanh_vien
        {
            Id = Guid.CreateVersion7(),
            lo_trinh_id = loTrinhId,
            hoc_vien_id = dto.hoc_vien_id,
            trang_thai = TrangThaiThanhVien.cho_chap_nhan,
            pham_vi_chia_se = ChuanHoaPhamVi(dto.pham_vi_chia_se),
            chi_so_muc_tieu = dto.chi_so_muc_tieu,
            gia_tri_bat_dau = dto.gia_tri_bat_dau,
            gia_tri_muc_tieu = dto.gia_tri_muc_tieu,
            loi_nhan = string.IsNullOrWhiteSpace(dto.loi_nhan) ? null : dto.loi_nhan.Trim(),
            ngay_moi = now,
        };
        tv.MarkCreated(currentUser.UserName, now);
        await thanhVienRepository.DLInsertAsync(tv, cancellationToken);

        var hoSoPt = await hoSoRepository.DLFindByTaiKhoanIdAsync(ptId, cancellationToken);
        var tenPt = hoSoPt?.ten_hien_thi ?? "PT";
        await thongBaoTao.BLTaoAsync(
            new TaoThongBaoRequest(
                dto.hoc_vien_id,
                nameof(LoaiThongBao.loi_moi_lo_trinh),
                "Lời mời tham gia lộ trình",
                $"{tenPt} đã mời bạn tham gia lộ trình \"{loTrinh.ten_lo_trinh}\".",
                "lo_trinh",
                tv.Id,
                $"loi_moi_lo_trinh:{tv.Id}"),
            cancellationToken);

        var hoSoHv = await hoSoRepository.DLFindByTaiKhoanIdAsync(dto.hoc_vien_id, cancellationToken);
        return ToThanhVienDto(tv, hoSoHv);
    }

    public async Task<ThanhVienLoTrinhDto> BLChapNhanLoiMoiAsync(
        Guid thanhVienId,
        PhanHoiLoiMoiLoTrinhDto? dto,
        CancellationToken cancellationToken)
    {
        var hocVienId = TaiKhoanIdHienTai();
        var tv = await thanhVienRepository.DLFindByIdAsync(thanhVienId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lời mời lộ trình.");

        if (tv.hoc_vien_id != hocVienId)
        {
            throw new ForbiddenException("Bạn không có quyền phản hồi lời mời này.");
        }

        if (tv.trang_thai != TrangThaiThanhVien.cho_chap_nhan)
        {
            throw new BusinessRuleException("Lời mời không còn ở trạng thái chờ.", BizErrorCodes.RoadmapMemberInvalidState);
        }

        var loTrinh = await loTrinhRepository.DLGetByIdAsync(tv.lo_trinh_id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lộ trình.");
        if (loTrinh.trang_thai != TrangThaiLoTrinh.dang_hoat_dong)
        {
            throw new BusinessRuleException("Lộ trình đã kết thúc.", BizErrorCodes.RoadmapMemberInvalidState);
        }

        var ptId = loTrinh.pt_id ?? loTrinh.nguoi_tao_id;
        await KiemTraDieuKienMoiHocVienAsync(ptId, hocVienId, cancellationToken);

        var now = UtcNow;
        if (dto?.pham_vi_chia_se is { Count: > 0 })
        {
            tv.pham_vi_chia_se = ChuanHoaPhamVi(dto.pham_vi_chia_se);
        }

        tv.trang_thai = TrangThaiThanhVien.tham_gia;
        tv.ngay_phan_hoi = now;
        tv.ngay_bat_dau = now;
        tv.MarkUpdated(currentUser.UserName, now);
        await thanhVienRepository.DLUpdateAsync(tv, cancellationToken);

        var hoSoHv = await hoSoRepository.DLFindByTaiKhoanIdAsync(hocVienId, cancellationToken);
        return ToThanhVienDto(tv, hoSoHv);
    }

    public async Task<ThanhVienLoTrinhDto> BLTuChoiLoiMoiAsync(
        Guid thanhVienId,
        PhanHoiLoiMoiLoTrinhDto? dto,
        CancellationToken cancellationToken)
    {
        var hocVienId = TaiKhoanIdHienTai();
        var tv = await thanhVienRepository.DLFindByIdAsync(thanhVienId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lời mời lộ trình.");

        if (tv.hoc_vien_id != hocVienId)
        {
            throw new ForbiddenException("Bạn không có quyền phản hồi lời mời này.");
        }

        if (tv.trang_thai != TrangThaiThanhVien.cho_chap_nhan)
        {
            throw new BusinessRuleException("Lời mời không còn ở trạng thái chờ.", BizErrorCodes.RoadmapMemberInvalidState);
        }

        var now = UtcNow;
        tv.trang_thai = TrangThaiThanhVien.tu_choi;
        tv.ngay_phan_hoi = now;
        tv.ly_do_ket_thuc = string.IsNullOrWhiteSpace(dto?.ly_do) ? null : dto!.ly_do!.Trim();
        tv.MarkUpdated(currentUser.UserName, now);
        await thanhVienRepository.DLUpdateAsync(tv, cancellationToken);

        var hoSoHv = await hoSoRepository.DLFindByTaiKhoanIdAsync(hocVienId, cancellationToken);
        return ToThanhVienDto(tv, hoSoHv);
    }

    public async Task<ThanhVienLoTrinhDto> BLRoiLoTrinhAsync(
        Guid loTrinhId,
        string? lyDo,
        CancellationToken cancellationToken)
    {
        var hocVienId = TaiKhoanIdHienTai();
        var tv = await thanhVienRepository.DLFindByLoTrinhVaHocVienAsync(loTrinhId, hocVienId, cancellationToken)
            ?? throw new NotFoundException("Bạn không tham gia lộ trình này.");

        if (tv.trang_thai != TrangThaiThanhVien.tham_gia)
        {
            throw new BusinessRuleException("Thành viên không ở trạng thái đang tham gia.", BizErrorCodes.RoadmapMemberInvalidState);
        }

        var now = UtcNow;
        tv.trang_thai = TrangThaiThanhVien.da_ket_thuc;
        tv.ngay_ket_thuc = now;
        tv.ly_do_ket_thuc = string.IsNullOrWhiteSpace(lyDo) ? "Học viên rời lộ trình" : lyDo.Trim();
        tv.MarkUpdated(currentUser.UserName, now);
        await thanhVienRepository.DLUpdateAsync(tv, cancellationToken);

        var hoSoHv = await hoSoRepository.DLFindByTaiKhoanIdAsync(hocVienId, cancellationToken);
        return ToThanhVienDto(tv, hoSoHv);
    }

    public async Task<LoTrinhDto> BLDongLoTrinhAsync(
        Guid loTrinhId,
        DongLoTrinhDto dto,
        CancellationToken cancellationToken)
    {
        var ptId = TaiKhoanIdHienTai();
        var loTrinh = await loTrinhRepository.DLGetByIdAsync(loTrinhId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lộ trình.");

        if (loTrinh.pt_id != ptId && loTrinh.nguoi_tao_id != ptId)
        {
            throw new ForbiddenException("Bạn không sở hữu lộ trình này.");
        }

        if (dto.trang_thai is not (TrangThaiLoTrinh.hoan_thanh or TrangThaiLoTrinh.that_bai))
        {
            throw new BusinessRuleException("Trạng thái đóng lộ trình không hợp lệ.", BizErrorCodes.RoadmapMemberInvalidState);
        }

        var now = UtcNow;
        var thanhViens = await thanhVienRepository.DLGetByLoTrinhAsync(loTrinhId, cancellationToken);

        await giaoDich.ExecuteAsync(
            async ct =>
            {
                loTrinh.trang_thai = dto.trang_thai;
                loTrinh.ly_do_dong = string.IsNullOrWhiteSpace(dto.ly_do) ? null : dto.ly_do.Trim();
                loTrinh.nguoi_dong_id = ptId;
                loTrinh.ngay_dong = now;
                loTrinh.MarkUpdated(currentUser.UserName, now);
                await loTrinhRepository.DLUpdateAsync(loTrinh, ct);

                foreach (var tv in thanhViens)
                {
                    if (tv.trang_thai == TrangThaiThanhVien.tham_gia)
                    {
                        tv.trang_thai = TrangThaiThanhVien.da_ket_thuc;
                        tv.ngay_ket_thuc = now;
                        tv.ly_do_ket_thuc = loTrinh.ly_do_dong ?? "PT đóng lộ trình";
                        tv.MarkUpdated(currentUser.UserName, now);
                        await thanhVienRepository.DLUpdateAsync(tv, ct);
                    }
                    else if (tv.trang_thai == TrangThaiThanhVien.cho_chap_nhan)
                    {
                        tv.trang_thai = TrangThaiThanhVien.da_huy;
                        tv.ngay_ket_thuc = now;
                        tv.ly_do_ket_thuc = "Lộ trình đã đóng";
                        tv.MarkUpdated(currentUser.UserName, now);
                        await thanhVienRepository.DLUpdateAsync(tv, ct);
                    }
                }
            },
            cancellationToken);

        return await DungLoTrinhDtoAsync(loTrinh, cancellationToken);
    }

    private async Task KiemTraQuyenPtAsync(Guid ptId, CancellationToken cancellationToken)
    {
        var hoSo = await hoSoRepository.DLFindByTaiKhoanIdAsync(ptId, cancellationToken)
            ?? throw new ForbiddenException("Bạn chưa thiết lập hồ sơ.", BizErrorCodes.ProfileRequired);

        if (hoSo.loai_nguoi_dung is not (LoaiNguoiDung.pt or LoaiNguoiDung.ca_hai))
        {
            throw new ForbiddenException("Chỉ tài khoản PT mới được thực hiện thao tác này.", BizErrorCodes.RoleInvalid);
        }
    }

    private async Task KiemTraDieuKienMoiHocVienAsync(
        Guid ptId,
        Guid hocVienId,
        CancellationToken cancellationToken)
    {
        if (ptId == hocVienId)
        {
            throw new BusinessRuleException("Không thể tự mời chính mình làm học viên.", BizErrorCodes.StudentNotEligible);
        }

        if (await chanRepository.DLExistsHaiChieuAsync(ptId, hocVienId, cancellationToken))
        {
            throw new ForbiddenException("Không thể mời học viên vì có tài khoản đã chặn.", BizErrorCodes.UserBlocked);
        }

        var ketBan = await ketBanRepository.DLFindHieuLucAsync(ptId, hocVienId, cancellationToken);
        if (ketBan is not { trang_thai: TrangThaiKetBan.da_chap_nhan })
        {
            throw new BusinessRuleException(
                "Chỉ có thể mời tài khoản đã là bạn bè vào lộ trình.",
                BizErrorCodes.StudentNotEligible);
        }

        var hoSoHv = await hoSoRepository.DLFindByTaiKhoanIdAsync(hocVienId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hồ sơ học viên.", BizErrorCodes.ProfileNotFound);

        if (hoSoHv.loai_nguoi_dung is not (LoaiNguoiDung.hoc_vien or LoaiNguoiDung.ca_hai))
        {
            throw new BusinessRuleException(
                "Tài khoản được mời phải có vai trò Học viên hoặc Cả hai.",
                BizErrorCodes.StudentNotEligible);
        }
    }

    private async Task<LoTrinhDto> DungLoTrinhDtoAsync(lo_trinh lt, CancellationToken cancellationToken)
    {
        var thanhViens = await thanhVienRepository.DLGetByLoTrinhAsync(lt.Id, cancellationToken);
        var ids = thanhViens.Select(tv => tv.hoc_vien_id).ToList();
        if (lt.pt_id.HasValue)
        {
            ids.Add(lt.pt_id.Value);
        }

        var hoSos = (await hoSoRepository.DLGetByTaiKhoanIdsAsync(ids.Distinct().ToList(), cancellationToken))
            .ToDictionary(h => h.tai_khoan_id);

        string? ptTen = lt.pt_id.HasValue && hoSos.TryGetValue(lt.pt_id.Value, out var hoSoPt)
            ? hoSoPt.ten_hien_thi
            : null;

        var tvDtos = thanhViens
            .Select(tv => ToThanhVienDto(tv, hoSos.GetValueOrDefault(tv.hoc_vien_id)))
            .ToList();

        return new LoTrinhDto(
            lt.Id,
            lt.pt_id,
            ptTen,
            lt.nguoi_tao_id,
            lt.loai_lo_trinh,
            lt.ten_lo_trinh,
            lt.mo_ta,
            lt.ngay_bat_dau,
            lt.ngay_ket_thuc,
            lt.trang_thai,
            lt.ly_do_dong,
            tvDtos);
    }

    private static ThanhVienLoTrinhDto ToThanhVienDto(lo_trinh_thanh_vien tv, ho_so_nguoi_dung? hoSo) =>
        new(
            tv.Id,
            tv.hoc_vien_id,
            hoSo?.ten_hien_thi ?? "Học viên",
            hoSo?.ten_nguoi_dung,
            hoSo?.anh_dai_dien_tep_tin_id,
            tv.trang_thai,
            tv.pham_vi_chia_se,
            tv.ngay_moi,
            tv.ngay_phan_hoi,
            tv.ngay_bat_dau,
            tv.ngay_ket_thuc);

    private static List<string> ChuanHoaPhamVi(IReadOnlyList<string>? phamVi) =>
        phamVi is { Count: > 0 }
            ? phamVi.Select(x => x.Trim()).Where(x => x.Length > 0).Distinct().ToList()
            : [.. PhamViMacDinh];
}
