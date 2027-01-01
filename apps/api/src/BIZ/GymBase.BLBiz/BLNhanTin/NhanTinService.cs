using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using GymBase.Base.Validation;
using GymBase.DLBiz.Contract.DLChanTaiKhoan;
using GymBase.BLBiz.BLNguoiDung;
using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.DLBiz.Contract.DLKetBan;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.Realtime;
using GymBase.ModuleContracts.TepTin;
using GymBase.ModuleContracts.ThongBao;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.BLBiz.BLNhanTin;

/// <summary>
/// Quản lý hội thoại trực tiếp, Nhóm chat của Lộ trình nhóm, tin nhắn chờ và quyền liên hệ theo OD-03–06.
/// </summary>
public sealed class NhanTinService(
    ICuocTroChuyenRepository cuocTroChuyenRepository,
    ITinNhanRepository tinNhanRepository,
    IKetBanRepository ketBanRepository,
    IChanTaiKhoanRepository chanRepository,
    IHoSoNguoiDungRepository hoSoRepository,
    TenNguoiDungService tenNguoiDung,
    ILoTrinhRepository loTrinhRepository,
    IThongBaoTao thongBaoTao,
    IFileLienKet fileLienKet,
    IRealtimePublisher realtimePublisher,
    IGiaoDich giaoDich,
    ICurrentUser currentUser,
    TimeProvider timeProvider,
    IValidator<GuiTinNhanDto> guiTinNhanValidator,
    IValidator<ThaCamXucDto> thaCamXucValidator,
    IOptions<NhanTinOptions> options,
    ILogger<NhanTinService> logger)
{
    private DateTime UtcNow => timeProvider.GetUtcNow().UtcDateTime;

    private Guid TaiKhoanIdHienTai() => currentUser.UserId ?? throw new UnauthorizedException();

    /// <summary><c>tep_tin.muc_dich</c> được đính kèm vào tin nhắn, và loại tệp tương ứng.</summary>
    private static readonly IReadOnlyDictionary<string, LoaiTepTinNhan> LoaiTheoMucDich = new Dictionary<string, LoaiTepTinNhan>
    {
        ["tin_nhan_anh"] = LoaiTepTinNhan.anh,
        ["tin_nhan_video"] = LoaiTepTinNhan.video,
        ["tin_nhan_ghi_am"] = LoaiTepTinNhan.ghi_am,
    };

    private const int SoHoiThoaiMacDinh = 50;
    private const int SoTinMacDinh = 30;
    private const int SoThayDoiMacDinh = 100;
    private const int SoThayDoiToiDa = 100;

    private const int NoiDungPushToiDa = 200;
    internal const int TieuDePushToiDa = 160;
    private const string NoiDungPushTinCho = "Đã gửi cho bạn một tin nhắn chờ.";
    private const string NoiDungPushTepDinhKem = "Đã gửi một tệp đính kèm.";

    /// <summary>Nội dung hiện ở danh sách hội thoại khi tin cuối đã bị thu hồi (không lộ nội dung gốc).</summary>
    private const string NoiDungDaThuHoi = "Tin nhắn đã được thu hồi";

    public async Task<IReadOnlyList<CuocTroChuyenDto>> BLLayDanhSachHoiThoaiAsync(
        string? nhom,
        int limit,
        DateTime? truocNgay,
        Guid? truocId,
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

        var trang = await cuocTroChuyenRepository.DLGetHoiThoaiAsync(
            userId,
            trangThai,
            limit <= 0 ? SoHoiThoaiMacDinh : limit,
            truocNgay,
            truocId,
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
        var trucTiep = trang.Where(h => h.loai_cuoc_tro_chuyen == LoaiCuocTroChuyen.truc_tiep).ToList();
        var doiPhuongIds = trucTiep
            .SelectMany(h => thanhViens.GetValueOrDefault(h.Id) ?? [])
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
        var loTrinhs = (await loTrinhRepository.DLFindByIdsAsync(
                trang.Select(h => h.lo_trinh_id).OfType<Guid>().ToList(), cancellationToken))
            .ToDictionary(l => l.Id);

        var ketQua = new List<CuocTroChuyenDto>(trang.Count);
        foreach (var hoiThoai in trang)
        {
            var thanhVienCua = thanhViens.GetValueOrDefault(hoiThoai.Id) ?? [];
            var toi = thanhVienCua.FirstOrDefault(tv => tv.tai_khoan_id == userId);
            var tinCuoi = TinCuoiHienThi(tinCuois.GetValueOrDefault(hoiThoai.Id), toi);
            if (hoiThoai.loai_cuoc_tro_chuyen == LoaiCuocTroChuyen.nhom)
            {
                ketQua.Add(ToNhomDto(
                    hoiThoai,
                    userId,
                    toi,
                    thanhVienCua.Count,
                    hoiThoai.lo_trinh_id is { } ltId ? loTrinhs.GetValueOrDefault(ltId) : null,
                    NoiDungTinCuoi(tinCuoi),
                    chuaDocs.GetValueOrDefault(hoiThoai.Id)));
                continue;
            }

            var doiPhuong = thanhVienCua.FirstOrDefault(tv => tv.tai_khoan_id != userId);
            if (doiPhuong is null || !hoSos.TryGetValue(doiPhuong.tai_khoan_id, out var hoSo))
            {
                continue;
            }

            ketQua.Add(ToCuocTroChuyenDto(
                hoiThoai,
                userId,
                doiPhuong.tai_khoan_id,
                hoSo,
                NoiDungTinCuoi(tinCuoi),
                chuaDocs.GetValueOrDefault(hoiThoai.Id),
                biChans.Contains(doiPhuong.tai_khoan_id),
                banBeIds.Contains(doiPhuong.tai_khoan_id),
                doiPhuong.ngay_doc_den,
                toi?.tat_chuong ?? false));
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

    /// <summary>Nhóm chat của một lộ trình, cho nút "Nhắn tin" ở màn lộ trình nhóm; chỉ thành viên nhóm xem được.</summary>
    public async Task<CuocTroChuyenDto> BLXemNhomChatCuaLoTrinhAsync(Guid loTrinhId, CancellationToken cancellationToken)
    {
        var nhom = await cuocTroChuyenRepository.DLFindByLoTrinhIdAsync(loTrinhId, cancellationToken)
            ?? throw new NotFoundException("Lộ trình chưa có nhóm chat.");
        return await BLXemHoiThoaiAsync(nhom.Id, cancellationToken);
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

        var maDoi = HoiThoaiDoiService.TaoMa(userId, nguoiNhanId);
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

        try
        {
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
        }
        catch (ConflictException)
        {
            // Hai bên cùng mở: người kia vừa tạo xong thì vào hội thoại đó.
            moi = await cuocTroChuyenRepository.DLFindByMaHoiThoaiDoiAsync(maDoi, cancellationToken)
                ?? throw new NotFoundException("Không thể khởi tạo cuộc trò chuyện.");
        }

        var banBeIds = (await ketBanRepository.DLGetBanBeIdsAsync(userId, cancellationToken)).ToHashSet();
        return await DungCuocTroChuyenDtoAsync(userId, moi, banBeIds, cancellationToken)
            ?? throw new NotFoundException("Không thể khởi tạo cuộc trò chuyện.");
    }

    public async Task<IReadOnlyList<TinNhanDto>> BLLayTinNhanAsync(
        Guid cuocTroChuyenId,
        int limit,
        long? truocThuTu,
        CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var thanhVien = await cuocTroChuyenRepository.DLFindThanhVienAsync(cuocTroChuyenId, userId, cancellationToken)
            ?? throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");

        var rows = await tinNhanRepository.DLGetTheoCuocTroChuyenAsync(
            cuocTroChuyenId,
            limit <= 0 ? SoTinMacDinh : limit,
            truocThuTu,
            thanhVien.thu_tu_vao,
            cancellationToken);

        return await ThanhDtoAsync(rows, userId, cancellationToken);
    }

    /// <summary>Ảnh và video của cuộc trò chuyện, mới nhất trước, phân trang theo <c>thu_tu</c>.</summary>
    public async Task<IReadOnlyList<TinNhanDto>> BLLayTepTinAsync(
        Guid cuocTroChuyenId,
        int limit,
        long? truocThuTu,
        CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var thanhVien = await cuocTroChuyenRepository.DLFindThanhVienAsync(cuocTroChuyenId, userId, cancellationToken)
            ?? throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");

        var rows = await tinNhanRepository.DLGetTepAnhVideoAsync(
            cuocTroChuyenId,
            limit <= 0 ? SoTinMacDinh : limit,
            truocThuTu,
            thanhVien.thu_tu_vao,
            cancellationToken);

        return await ThanhDtoAsync(rows, userId, cancellationToken);
    }

    public async Task<ThayDoiTinNhanDto> BLTaiBuTinNhanAsync(
        Guid cuocTroChuyenId,
        long sau,
        int gioiHan,
        CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var thanhVien = await cuocTroChuyenRepository.DLFindThanhVienAsync(cuocTroChuyenId, userId, cancellationToken)
            ?? throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");

        var soTin = gioiHan <= 0 ? SoThayDoiMacDinh : Math.Min(gioiHan, SoThayDoiToiDa);
        var rows = await tinNhanRepository.DLGetThayDoiAsync(
            cuocTroChuyenId, Math.Max(sau, 0), thanhVien.thu_tu_vao, soTin + 1, cancellationToken);
        return new ThayDoiTinNhanDto(
            await ThanhDtoAsync(rows.Take(soTin).ToList(), userId, cancellationToken),
            rows.Count > soTin);
    }

    public Task<TinNhanDto> BLGuiTinNhanAsync(GuiTinNhanDto dto, CancellationToken cancellationToken) =>
        GuiTinNhanAsync(dto, daThuLai: false, cancellationToken);

    /// <param name="daThuLai">
    /// Đã chạy lại một lần vì thua cuộc đua tạo hội thoại đôi (hai tin đầu tiên khác mã gửi cùng lúc). Lần chạy lại thấy hội thoại
    /// vừa được tạo nên đi đường gửi vào hội thoại có sẵn.
    /// </param>
    private async Task<TinNhanDto> GuiTinNhanAsync(GuiTinNhanDto dto, bool daThuLai, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        await guiTinNhanValidator.ValidateOrThrowAsync(dto, cancellationToken);

        var daTonTai = await tinNhanRepository.DLFindByClientKeyAsync(userId, dto.ma_tin_nhan_client, cancellationToken);
        if (daTonTai is not null)
        {
            return (await ThanhDtoAsync([daTonTai], userId, cancellationToken))[0];
        }

        await KiemTraTocDoGuiAsync(userId, cancellationToken);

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

            if (hoiThoai.loai_cuoc_tro_chuyen == LoaiCuocTroChuyen.nhom)
            {
                return await GuiTinNhomAsync(userId, dto, hoiThoai, cancellationToken);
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
                HoiThoaiDoiService.TaoMa(userId, doiPhuongId),
                cancellationToken);
        }

        if (await chanRepository.DLExistsHaiChieuAsync(userId, doiPhuongId, cancellationToken))
        {
            throw new ForbiddenException("Không thể liên hệ vì một trong hai tài khoản đã chặn bên kia.", BizErrorCodes.UserBlocked);
        }

        var laBan = await LaBanBeAsync(userId, doiPhuongId, cancellationToken);
        var now = UtcNow;
        var kiemGioiHanTinCho = false;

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

                    // Đếm sau khi khóa dòng hội thoại (trong giao dịch) để hai request khác mã không cùng qua.
                    kiemGioiHanTinCho = true;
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

        var tenGui = await tenNguoiDung.BLDocTenAsync(userId, cancellationToken);

        tin_nhan tinMoi;
        bool vuaDocTinCu;
        var taoHoiThoaiMoi = hoiThoai is null;
        try
        {
            (tinMoi, vuaDocTinCu) = await giaoDich.ExecuteAsync(
                async ct =>
                {
                    long thuTu;
                    var daDoiMoc = false;
                    var hoiThoaiDaCo = hoiThoai is not null;
                    if (hoiThoai is not null)
                    {
                        // Cấp số khóa dòng hội thoại; kiểm trùng sau khóa để request cùng mã đến sau thấy tin của request trước.
                        thuTu = await cuocTroChuyenRepository.DLCapSoThuTuAsync(hoiThoai.Id, 1, ct);
                        if (await tinNhanRepository.DLFindByClientKeyAsync(userId, dto.ma_tin_nhan_client, ct) is not null)
                        {
                            // Ném để rollback (trả lại số vừa cấp, không tạo khoảng trống); catch bên ngoài trả tin cũ.
                            throw new ConflictException();
                        }

                        if (kiemGioiHanTinCho
                            && await tinNhanRepository.DLCountCuaNguoiGuiAsync(hoiThoai.Id, userId, ct) >= 1)
                        {
                            throw new BusinessRuleException(
                                "Bạn chỉ được gửi một tin nhắn văn bản vào tin nhắn chờ cho đến khi được chấp nhận.",
                                BizErrorCodes.MessageRequestLimitReached);
                        }
                    }
                    else
                    {
                        thuTu = 1;
                        hoiThoai = new cuoc_tro_chuyen
                        {
                            Id = Guid.CreateVersion7(),
                            loai_cuoc_tro_chuyen = LoaiCuocTroChuyen.truc_tiep,
                            ma_hoi_thoai_doi = HoiThoaiDoiService.TaoMa(userId, doiPhuongId),
                            trang_thai_hoi_thoai = laBan ? TrangThaiHoiThoai.da_chap_nhan : TrangThaiHoiThoai.dang_cho,
                            nguoi_khoi_tao_id = userId,
                            ngay_chap_nhan = laBan ? now : null,
                            thu_tu_cuoi = thuTu,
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

                    if (hoiThoaiDaCo)
                    {
                        hoiThoai.ngay_cap_nhat = now;
                        await cuocTroChuyenRepository.DLUpdateAsync(hoiThoai, ct);
                        daDoiMoc = await DoiMocDocNeuCoTinMoiAsync(hoiThoai.Id, userId, now, ct);
                    }

                    var tinId = Guid.CreateVersion7();
                    var loaiTep = await GanTepAsync(userId, dto.tep_tin_id, tinId, ct);
                    var tin = DungTinMoi(tinId, hoiThoai.Id, userId, dto, loaiTep, thuTu, now);
                    await tinNhanRepository.DLInsertAsync(tin, ct);

                    // Outbox: dòng push ghi cùng transaction với tin, nên không có tin mà mất push hay ngược lại.
                    await TaoPushTinNhanAsync(tin, hoiThoai, doiPhuongId, tenGui, ct);
                    return (tin, daDoiMoc);
                },
                cancellationToken);
        }
        catch (ConflictException)
        {
            // Hai request cùng mã chạy đồng thời (hội thoại mới hoặc unique index chặn): trả tin đã được ghi.
            var daCo = await tinNhanRepository.DLFindByClientKeyAsync(userId, dto.ma_tin_nhan_client, cancellationToken);
            if (daCo is null)
            {
                if (taoHoiThoaiMoi && !daThuLai)
                {
                    // Tin khác mã của một trong hai người vừa tạo hội thoại đôi trước (unique index ma_hoi_thoai_doi): gửi vào hội thoại đó.
                    return await GuiTinNhanAsync(dto, daThuLai: true, cancellationToken);
                }

                throw;
            }

            return ToTinNhanDto(daCo, userId);
        }

        // Phát ngay sau COMMIT; dữ liệu đã nằm trong DB nên lỗi phát chỉ ghi log (người nhận tải bù hoặc nhận push).
        await PhatSuKienAsync(
            doiPhuongId, SuKienRealtime.TinNhanMoi, ToTinNhanDto(tinMoi, doiPhuongId), cancellationToken);
        // Máy khác của chính người gửi cũng phải thấy tin vừa gửi.
        await PhatSuKienAsync(userId, SuKienRealtime.TinNhanMoi, ToTinNhanDto(tinMoi, userId), cancellationToken);

        if (vuaDocTinCu)
        {
            await PhatSuKienAsync(
                doiPhuongId, SuKienRealtime.DaDoc, new DaDocSuKien(tinMoi.cuoc_tro_chuyen_id, userId, now), cancellationToken);
        }

        return ToTinNhanDto(tinMoi, userId);
    }

    /// <summary>
    /// Gắn tệp đính kèm vào tin trước khi lưu: tệp không phải của người gửi, chưa tải xong, sai mục đích hoặc đã gắn nơi khác thì
    /// lỗi và giao dịch hoàn tác, không để lại tin dở.
    /// </summary>
    private async Task<LoaiTepTinNhan?> GanTepAsync(Guid userId, Guid? tepId, Guid tinId, CancellationToken ct)
    {
        if (tepId is not { } id)
        {
            return null;
        }

        var doiTuong = new DoiTuongTep(nameof(LoaiDoiTuongTepTin.tin_nhan), tinId);
        await fileLienKet.BLGanAsync(userId, [id], doiTuong.Loai, tinId, [.. LoaiTheoMucDich.Keys], ct);
        foreach (var (mucDich, loai) in LoaiTheoMucDich)
        {
            if ((await fileLienKet.BLLayTepAsync(doiTuong, mucDich, ct)).Contains(id))
            {
                return loai;
            }
        }

        return LoaiTepTinNhan.anh;
    }

    private static tin_nhan DungTinMoi(
        Guid tinId,
        Guid cuocTroChuyenId,
        Guid nguoiGuiId,
        GuiTinNhanDto dto,
        LoaiTepTinNhan? loaiTep,
        long thuTu,
        DateTime now) =>
        new()
        {
            Id = tinId,
            cuoc_tro_chuyen_id = cuocTroChuyenId,
            nguoi_gui_id = nguoiGuiId,
            ma_tin_nhan_client = dto.ma_tin_nhan_client,
            loai_tin_nhan = dto.tep_tin_id.HasValue
                ? (string.IsNullOrWhiteSpace(dto.noi_dung) ? LoaiTinNhan.tep_tin : LoaiTinNhan.hon_hop)
                : LoaiTinNhan.van_ban,
            noi_dung = dto.noi_dung?.Trim(),
            tep_tin_id = dto.tep_tin_id,
            loai_tep = loaiTep,
            thu_tu = thuTu,
            thu_tu_thay_doi = thuTu,
            ngay_gui = now,
        };

    /// <summary>
    /// Gửi tin vào Nhóm chat. Không có tin chờ, bạn bè hay chặn giữa các thành viên (hai học viên chặn nhau vẫn ở chung nhóm
    /// và thấy tin của nhau). Lộ trình đã đóng thì từ chối. Thành viên và trạng thái lộ trình được đọc lại sau khi khóa dòng
    /// hội thoại, nên người vừa bị đưa khỏi nhóm không chen tin được.
    /// </summary>
    private async Task<TinNhanDto> GuiTinNhomAsync(
        Guid userId,
        GuiTinNhanDto dto,
        cuoc_tro_chuyen hoiThoai,
        CancellationToken cancellationToken)
    {
        await KiemTraNhomConGhiAsync(hoiThoai, cancellationToken);

        var tenGui = await tenNguoiDung.BLDocTenAsync(userId, cancellationToken);
        var now = UtcNow;
        IReadOnlyList<thanh_vien_cuoc_tro_chuyen> nguoiNhans;
        tin_nhan tinMoi;
        bool vuaDocTinCu;
        try
        {
            (tinMoi, nguoiNhans, vuaDocTinCu) = await giaoDich.ExecuteAsync(
                async ct =>
                {
                    var thuTu = await cuocTroChuyenRepository.DLCapSoThuTuAsync(hoiThoai.Id, 1, ct);
                    if (await tinNhanRepository.DLFindByClientKeyAsync(userId, dto.ma_tin_nhan_client, ct) is not null)
                    {
                        throw new ConflictException();
                    }

                    var thanhViens = await cuocTroChuyenRepository.DLGetThanhVienAsync(hoiThoai.Id, ct);
                    if (thanhViens.All(tv => tv.tai_khoan_id != userId))
                    {
                        throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");
                    }

                    // Tên nhóm đi theo tên lộ trình hiện tại; `ten_nhom` chỉ là tên lúc tạo nhóm.
                    var tenNhom = (await KiemTraNhomConGhiAsync(hoiThoai, ct))?.ten_lo_trinh ?? hoiThoai.ten_nhom;

                    hoiThoai.ngay_cap_nhat = now;
                    await cuocTroChuyenRepository.DLUpdateAsync(hoiThoai, ct);
                    var daDoiMoc = await DoiMocDocNeuCoTinMoiAsync(hoiThoai.Id, userId, now, ct);

                    var tinId = Guid.CreateVersion7();
                    var loaiTep = await GanTepAsync(userId, dto.tep_tin_id, tinId, ct);
                    var tin = DungTinMoi(tinId, hoiThoai.Id, userId, dto, loaiTep, thuTu, now);
                    await tinNhanRepository.DLInsertAsync(tin, ct);

                    var nguoiNhan = thanhViens.Where(tv => tv.tai_khoan_id != userId).ToList();
                    foreach (var tv in nguoiNhan.Where(tv => !tv.tat_chuong))
                    {
                        await TaoPushNhomAsync(tin, hoiThoai.Id, tenNhom, tv.tai_khoan_id, tenGui, ct);
                    }

                    return (tin, (IReadOnlyList<thanh_vien_cuoc_tro_chuyen>)nguoiNhan, daDoiMoc);
                },
                cancellationToken);
        }
        catch (ConflictException)
        {
            var daCo = await tinNhanRepository.DLFindByClientKeyAsync(userId, dto.ma_tin_nhan_client, cancellationToken);
            if (daCo is null)
            {
                throw;
            }

            return ToTinNhanDto(daCo, userId);
        }

        foreach (var tv in nguoiNhans)
        {
            await PhatSuKienAsync(tv.tai_khoan_id, SuKienRealtime.TinNhanMoi, ToTinNhanDto(tinMoi, tv.tai_khoan_id), cancellationToken);
            if (vuaDocTinCu)
            {
                await PhatSuKienAsync(tv.tai_khoan_id, SuKienRealtime.DaDoc, new DaDocSuKien(hoiThoai.Id, userId, now), cancellationToken);
            }
        }

        // Máy khác của chính người gửi cũng phải thấy tin vừa gửi.
        await PhatSuKienAsync(userId, SuKienRealtime.TinNhanMoi, ToTinNhanDto(tinMoi, userId), cancellationToken);

        return ToTinNhanDto(tinMoi, userId);
    }

    /// <summary>Push của Nhóm chat: tiêu đề là tên người gửi kèm tên nhóm, thân là nội dung cắt ngắn (ADR-6).</summary>
    private async Task TaoPushNhomAsync(
        tin_nhan tin, Guid hoiThoaiId, string? tenNhom, Guid nguoiNhanId, string tenGui, CancellationToken ct)
    {
        var tieuDe = string.IsNullOrWhiteSpace(tenNhom) ? tenGui : $"{tenGui} · {tenNhom}";
        await thongBaoTao.BLTaoAsync(
            new TaoThongBaoRequest(
                nguoiNhanId,
                nameof(LoaiThongBao.tin_nhan),
                tieuDe.Length > TieuDePushToiDa ? tieuDe[..TieuDePushToiDa] : tieuDe,
                CatNoiDungPush(tin.noi_dung),
                "tin_nhan",
                hoiThoaiId,
                MaChongTrungPush(tin.Id)),
            ct);
    }

    /// <summary>Nhóm chat của lộ trình đã đóng (hoặc không còn lộ trình) thì chỉ đọc: từ chối gửi và thu hồi.</summary>
    /// <returns>Lộ trình của nhóm; null khi là chat 1-1.</returns>
    private async Task<lo_trinh?> KiemTraNhomConGhiAsync(cuoc_tro_chuyen hoiThoai, CancellationToken ct)
    {
        if (hoiThoai.loai_cuoc_tro_chuyen != LoaiCuocTroChuyen.nhom)
        {
            return null;
        }

        var loTrinh = hoiThoai.lo_trinh_id is { } id ? await loTrinhRepository.DLGetByIdAsync(id, ct) : null;
        if (loTrinh is not { trang_thai: TrangThaiLoTrinh.dang_hoat_dong })
        {
            throw new BusinessRuleException(
                "Lộ trình đã đóng nên Nhóm chat chỉ còn để đọc.", BizErrorCodes.GroupChatReadOnly);
        }

        return loTrinh;
    }

    /// <summary>
    /// Ghi dòng push cho người nhận (ADR-6): tên người gửi làm tiêu đề, nội dung cắt ngắn làm thân; tin chờ chưa được chấp nhận
    /// thì không lộ nội dung; người nhận đã tắt chuông hoặc đã rời hội thoại thì không ghi dòng nào.
    /// </summary>
    private async Task TaoPushTinNhanAsync(
        tin_nhan tin,
        cuoc_tro_chuyen hoiThoai,
        Guid nguoiNhanId,
        string tenGui,
        CancellationToken ct)
    {
        var nguoiNhan = await cuocTroChuyenRepository.DLFindThanhVienAsync(hoiThoai.Id, nguoiNhanId, ct);
        // Null: đã rời hội thoại (hoặc không còn là thành viên), không có ai để báo.
        if (nguoiNhan is null or { tat_chuong: true })
        {
            return;
        }

        var noiDung = hoiThoai.trang_thai_hoi_thoai == TrangThaiHoiThoai.da_chap_nhan
            ? CatNoiDungPush(tin.noi_dung)
            : NoiDungPushTinCho;
        await thongBaoTao.BLTaoAsync(
            new TaoThongBaoRequest(
                nguoiNhanId,
                nameof(LoaiThongBao.tin_nhan),
                tenGui.Length > TieuDePushToiDa ? tenGui[..TieuDePushToiDa] : tenGui,
                noiDung,
                "tin_nhan",
                hoiThoai.Id,
                MaChongTrungPush(tin.Id)),
            ct);
    }

    private static string MaChongTrungPush(Guid tinId) => $"tin_nhan:{tinId}";

    private static string CatNoiDungPush(string? noiDung)
    {
        var nd = noiDung?.Trim();
        if (string.IsNullOrEmpty(nd))
        {
            return NoiDungPushTepDinhKem;
        }

        if (nd.Length <= NoiDungPushToiDa)
        {
            return nd;
        }

        // Không cắt giữa cặp surrogate (emoji).
        var cat = char.IsHighSurrogate(nd[NoiDungPushToiDa - 1]) ? NoiDungPushToiDa - 1 : NoiDungPushToiDa;
        return nd[..cat] + "…";
    }

    /// <summary>
    /// Thành viên còn ở trong Nhóm chat kèm mốc mỗi người đã xem đến, để hiện tin đã tới những ai. Chỉ thành viên xem được.
    /// </summary>
    public async Task<IReadOnlyList<ThanhVienNhomDto>> BLLayThanhVienNhomAsync(
        Guid cuocTroChuyenId,
        CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var hoiThoai = await cuocTroChuyenRepository.DLGetByIdAsync(cuocTroChuyenId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cuộc trò chuyện.");
        _ = await cuocTroChuyenRepository.DLFindThanhVienAsync(cuocTroChuyenId, userId, cancellationToken)
            ?? throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");
        if (hoiThoai.loai_cuoc_tro_chuyen != LoaiCuocTroChuyen.nhom)
        {
            throw new BusinessRuleException("Chỉ Nhóm chat mới có danh sách thành viên.", BizErrorCodes.MessageRequestInvalidState);
        }

        var thanhViens = await cuocTroChuyenRepository.DLGetThanhVienAsync(cuocTroChuyenId, cancellationToken);
        var hoSos = (await hoSoRepository.DLFindByTaiKhoanIdsAsync(thanhViens.Select(tv => tv.tai_khoan_id).ToList(), cancellationToken))
            .ToDictionary(h => h.tai_khoan_id);
        var ptId = hoiThoai.lo_trinh_id is { } ltId ? (await loTrinhRepository.DLGetByIdAsync(ltId, cancellationToken))?.pt_id : null;

        return thanhViens
            .OrderBy(tv => tv.tai_khoan_id == ptId ? 0 : 1)
            .ThenBy(tv => tv.ngay_tham_gia)
            .ThenBy(tv => tv.tai_khoan_id)
            .Select(tv =>
            {
                hoSos.TryGetValue(tv.tai_khoan_id, out var hoSo);
                return new ThanhVienNhomDto(
                    tv.tai_khoan_id,
                    hoSo?.ten_hien_thi ?? string.Empty,
                    hoSo?.anh_dai_dien_tep_tin_id,
                    tv.tai_khoan_id == userId,
                    tv.tai_khoan_id == ptId,
                    tv.ngay_doc_den);
            })
            .ToList();
    }

    /// <summary>Bật hoặc tắt chuông của hội thoại cho người dùng hiện tại; gọi lại với cùng giá trị là an toàn.</summary>
    public async Task BLDatTatThongBaoAsync(Guid cuocTroChuyenId, bool tat, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        if (!await cuocTroChuyenRepository.DLDatTatChuongAsync(cuocTroChuyenId, userId, tat, cancellationToken))
        {
            throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");
        }
    }

    /// <summary>Nhóm chat không có tin nhắn chờ để chấp nhận hay từ chối.</summary>
    private static void KiemTraKhongPhaiNhom(cuoc_tro_chuyen hoiThoai)
    {
        if (hoiThoai.loai_cuoc_tro_chuyen == LoaiCuocTroChuyen.nhom)
        {
            throw new BusinessRuleException(
                "Nhóm chat không có tin nhắn chờ.", BizErrorCodes.MessageRequestInvalidState);
        }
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

        KiemTraKhongPhaiNhom(hoiThoai);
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
            await PhatDoiTrangThaiAsync(cuocTroChuyenId, cancellationToken);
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

        KiemTraKhongPhaiNhom(hoiThoai);
        if (hoiThoai.nguoi_khoi_tao_id == userId)
        {
            throw new ForbiddenException("Chỉ người nhận tin nhắn chờ mới có quyền từ chối.");
        }

        if (hoiThoai.trang_thai_hoi_thoai == TrangThaiHoiThoai.dang_cho)
        {
            hoiThoai.trang_thai_hoi_thoai = TrangThaiHoiThoai.tu_choi;
            hoiThoai.ngay_cap_nhat = UtcNow;
            await cuocTroChuyenRepository.DLUpdateAsync(hoiThoai, cancellationToken);
            await PhatDoiTrangThaiAsync(cuocTroChuyenId, cancellationToken);
        }

        var banBeIds = (await ketBanRepository.DLGetBanBeIdsAsync(userId, cancellationToken)).ToHashSet();
        return await DungCuocTroChuyenDtoAsync(userId, hoiThoai, banBeIds, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy thông tin đối phương.");
    }

    /// <summary>Tin nhắn chờ vừa được chấp nhận hoặc từ chối: mọi máy của hai bên tải lại hội thoại.</summary>
    private Task PhatDoiTrangThaiAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken) =>
        PhatChoThanhVienAsync(
            cuocTroChuyenId,
            _ => true,
            SuKienRealtime.HoiThoaiThayDoi,
            new HoiThoaiThayDoiSuKien(cuocTroChuyenId, HoiThoaiThayDoiSuKien.TrangThai),
            cancellationToken);

    /// <summary>
    /// Dời mốc đã xem đến <paramref name="now"/> khi còn tin chưa đọc. Không có thì giữ nguyên: mốc là giờ "Đã xem" người kia thấy,
    /// mở lại chat cũ không được làm nó đổi. Trả true khi mốc thật sự dời.
    /// </summary>
    private async Task<bool> DoiMocDocNeuCoTinMoiAsync(Guid cuocTroChuyenId, Guid userId, DateTime now, CancellationToken ct)
    {
        var chuaDoc = await tinNhanRepository.DLCountChuaDocNhieuAsync(userId, [cuocTroChuyenId], ct);
        return chuaDoc.GetValueOrDefault(cuocTroChuyenId) > 0
            && await cuocTroChuyenRepository.DLCapNhatNgayDocDenAsync(cuocTroChuyenId, userId, now, ct);
    }

    public async Task BLDanhDauDaDocAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        _ = await cuocTroChuyenRepository.DLFindThanhVienAsync(cuocTroChuyenId, userId, cancellationToken)
            ?? throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");

        // Không gộp theo thời gian: app chỉ gửi một lần cho tin mới, bỏ qua thì số chưa đọc kẹt lại.
        var now = UtcNow;
        if (!await DoiMocDocNeuCoTinMoiAsync(cuocTroChuyenId, userId, now, cancellationToken))
        {
            return;
        }

        await PhatChoThanhVienAsync(
            cuocTroChuyenId,
            tvId => tvId != userId,
            SuKienRealtime.DaDoc,
            new DaDocSuKien(cuocTroChuyenId, userId, now),
            cancellationToken);
    }

    /// <summary>
    /// Thu hồi tin của chính mình: đặt <c>ngay_xoa</c>, lấy số thay đổi mới (khóa dòng hội thoại như lúc gửi) rồi phát
    /// <c>TinNhanThayDoi</c> cho mọi thành viên sau COMMIT. Thu hồi lại tin đã thu hồi trả nguyên kết quả cũ.
    /// </summary>
    public async Task<TinNhanDto> BLThuHoiTinNhanAsync(Guid tinNhanId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var tin = await tinNhanRepository.DLGetByIdAsync(tinNhanId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tin nhắn.");
        _ = await cuocTroChuyenRepository.DLFindThanhVienAsync(tin.cuoc_tro_chuyen_id, userId, cancellationToken)
            ?? throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");
        if (tin.nguoi_gui_id != userId)
        {
            throw new ForbiddenException("Chỉ thu hồi được tin nhắn của chính mình.");
        }

        if (tin.loai_tin_nhan == LoaiTinNhan.cuoc_goi)
        {
            throw new BusinessRuleException("Không thu hồi được dòng cuộc gọi.", BizErrorCodes.MessageRequestInvalidState);
        }

        if (tin.ngay_xoa is not null)
        {
            return ToTinNhanDto(tin, userId);
        }

        var hoiThoaiCuaTin = await cuocTroChuyenRepository.DLGetByIdAsync(tin.cuoc_tro_chuyen_id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cuộc trò chuyện.");
        await KiemTraNhomConGhiAsync(hoiThoaiCuaTin, cancellationToken);

        try
        {
            tin = await giaoDich.ExecuteAsync(
                async ct =>
                {
                    var thuTuMoi = await cuocTroChuyenRepository.DLCapSoThuTuAsync(tin.cuoc_tro_chuyen_id, 1, ct);

                    // Đọc lại sau khi khóa: request thu hồi đồng thời đến sau phải thấy kết quả của request trước.
                    var hienTai = await tinNhanRepository.DLGetByIdAsync(tinNhanId, ct)
                        ?? throw new NotFoundException("Không tìm thấy tin nhắn.");
                    if (hienTai.ngay_xoa is not null)
                    {
                        throw new ConflictException();
                    }

                    hienTai.ngay_xoa = UtcNow;
                    hienTai.thu_tu_thay_doi = thuTuMoi;
                    await tinNhanRepository.DLUpdateAsync(hienTai, ct);

                    // Hủy push chưa gửi cùng transaction; push worker đã giành hoặc đã gửi thì không gỡ được (ADR-6).
                    var thanhViens = await cuocTroChuyenRepository.DLGetThanhVienAsync(hienTai.cuoc_tro_chuyen_id, ct);
                    var nguoiNhans = thanhViens
                        .Where(tv => tv.tai_khoan_id != userId && tv.ngay_roi == null)
                        .Select(tv => tv.tai_khoan_id)
                        .ToList();
                    await thongBaoTao.BLHuyChoGuiAsync(nguoiNhans, MaChongTrungPush(tinNhanId), ct);

                    return hienTai;
                },
                cancellationToken);
        }
        catch (ConflictException)
        {
            var daThuHoi = await tinNhanRepository.DLGetByIdAsync(tinNhanId, cancellationToken);
            if (daThuHoi?.ngay_xoa is null)
            {
                throw;
            }

            return ToTinNhanDto(daThuHoi, userId);
        }

        await PhatChoThanhVienAsync(
            tin.cuoc_tro_chuyen_id,
            _ => true,
            SuKienRealtime.TinNhanThayDoi,
            new TinNhanThayDoiSuKien(tin.Id, tin.cuoc_tro_chuyen_id, tin.thu_tu_thay_doi),
            cancellationToken);

        return ToTinNhanDto(tin, userId);
    }

    /// <summary>
    /// Thả, đổi hoặc bỏ cảm xúc của mình trên một tin. Cùng điều kiện như nhắn tin: còn trong cuộc trò chuyện, nhóm còn mở,
    /// chat riêng đã được chấp nhận và không chặn nhau. Đổi thì tin lấy số thay đổi mới để máy khác nhận khi tải bù.
    /// </summary>
    public async Task<TinNhanDto> BLThaCamXucAsync(Guid tinNhanId, ThaCamXucDto dto, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        await thaCamXucValidator.ValidateOrThrowAsync(dto, cancellationToken);

        var tin = await tinNhanRepository.DLGetByIdAsync(tinNhanId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy tin nhắn.");
        var thanhVien = await cuocTroChuyenRepository.DLFindThanhVienAsync(tin.cuoc_tro_chuyen_id, userId, cancellationToken)
            ?? throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");
        if (tin.thu_tu <= thanhVien.thu_tu_vao)
        {
            throw new NotFoundException("Không tìm thấy tin nhắn.");
        }

        var hoiThoai = await cuocTroChuyenRepository.DLGetByIdAsync(tin.cuoc_tro_chuyen_id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cuộc trò chuyện.");
        await KiemTraDuocThaCamXucAsync(hoiThoai, userId, cancellationToken);

        var daDoi = false;
        tin = await giaoDich.ExecuteAsync(
            async ct =>
            {
                // Khóa dòng hội thoại, chưa lấy số: thả lại đúng cảm xúc đang có thì không đổi gì.
                await cuocTroChuyenRepository.DLCapSoThuTuAsync(hoiThoai.Id, 0, ct);

                // Đọc lại sau khi khóa: tin có thể vừa bị thu hồi.
                var hienTai = await tinNhanRepository.DLGetByIdAsync(tinNhanId, ct)
                    ?? throw new NotFoundException("Không tìm thấy tin nhắn.");
                if (hienTai.ngay_xoa is not null || hienTai.loai_tin_nhan == LoaiTinNhan.cuoc_goi)
                {
                    throw new BusinessRuleException("Không thả được cảm xúc vào tin này.", BizErrorCodes.MessageRequestInvalidState);
                }

                var daTha = (await tinNhanRepository.DLGetCamXucAsync([tinNhanId], ct))
                    .FirstOrDefault(c => c.tai_khoan_id == userId)?.cam_xuc;
                if (daTha == dto.cam_xuc)
                {
                    return hienTai;
                }

                await tinNhanRepository.DLSetCamXucAsync(tinNhanId, userId, dto.cam_xuc, UtcNow, ct);
                hienTai.thu_tu_thay_doi = await cuocTroChuyenRepository.DLCapSoThuTuAsync(hoiThoai.Id, 1, ct);
                await tinNhanRepository.DLUpdateAsync(hienTai, ct);
                daDoi = true;
                return hienTai;
            },
            cancellationToken);

        var cacCamXuc = await tinNhanRepository.DLGetCamXucAsync([tinNhanId], cancellationToken);
        if (daDoi)
        {
            var thanhViens = await cuocTroChuyenRepository.DLGetThanhVienAsync(hoiThoai.Id, cancellationToken);
            foreach (var tv in thanhViens.Where(tv => tv.ngay_roi == null && tin.thu_tu > tv.thu_tu_vao))
            {
                await PhatSuKienAsync(
                    tv.tai_khoan_id,
                    SuKienRealtime.CamXucThayDoi,
                    new CamXucThayDoiSuKien(tin.Id, hoiThoai.Id, tin.thu_tu_thay_doi, TongHopCamXuc(cacCamXuc, tv.tai_khoan_id)),
                    cancellationToken);
            }
        }

        return ToTinNhanDto(tin, userId) with { cam_xuc = TongHopCamXuc(cacCamXuc, userId) };
    }

    private async Task KiemTraDuocThaCamXucAsync(cuoc_tro_chuyen hoiThoai, Guid userId, CancellationToken ct)
    {
        if (hoiThoai.loai_cuoc_tro_chuyen == LoaiCuocTroChuyen.nhom)
        {
            await KiemTraNhomConGhiAsync(hoiThoai, ct);
            return;
        }

        if (hoiThoai.trang_thai_hoi_thoai != TrangThaiHoiThoai.da_chap_nhan)
        {
            throw new BusinessRuleException(
                "Chỉ thả cảm xúc được khi tin nhắn chờ đã được chấp nhận.", BizErrorCodes.MessageRequestInvalidState);
        }

        var thanhViens = await cuocTroChuyenRepository.DLGetThanhVienAsync(hoiThoai.Id, ct);
        var doiPhuong = thanhViens.FirstOrDefault(tv => tv.tai_khoan_id != userId);
        if (doiPhuong is not null && await chanRepository.DLExistsHaiChieuAsync(userId, doiPhuong.tai_khoan_id, ct))
        {
            throw new ForbiddenException("Không thể liên hệ vì một trong hai tài khoản đã chặn bên kia.", BizErrorCodes.UserBlocked);
        }
    }

    /// <summary>DTO của một loạt tin kèm cảm xúc; tin đã thu hồi không kèm.</summary>
    private async Task<List<TinNhanDto>> ThanhDtoAsync(
        IReadOnlyList<tin_nhan> tins, Guid userId, CancellationToken ct)
    {
        var cacCamXuc = (await tinNhanRepository.DLGetCamXucAsync(tins.Select(t => t.Id).ToList(), ct))
            .ToLookup(c => c.tin_nhan_id);
        return tins
            .Select(t => ToTinNhanDto(t, userId) with
            {
                cam_xuc = t.ngay_xoa is null ? TongHopCamXuc(cacCamXuc[t.Id], userId) : [],
            })
            .ToList();
    }

    private static List<CamXucDto> TongHopCamXuc(IEnumerable<cam_xuc_tin_nhan> cacCamXuc, Guid userId) =>
        cacCamXuc
            .GroupBy(c => c.cam_xuc)
            .OrderBy(nhom => Array.IndexOf(ThaCamXucValidator.CamXucChoPhep, nhom.Key))
            .Select(nhom => new CamXucDto(nhom.Key, nhom.Count(), nhom.Any(c => c.tai_khoan_id == userId)))
            .ToList();

    /// <summary>Phát một sự kiện cho từng thành viên hội thoại thỏa điều kiện; lỗi phát không ném (xem <see cref="PhatSuKienAsync"/>).</summary>
    private async Task PhatChoThanhVienAsync(
        Guid cuocTroChuyenId,
        Func<Guid, bool> chonThanhVien,
        string suKien,
        object duLieu,
        CancellationToken cancellationToken)
    {
        var thanhViens = await cuocTroChuyenRepository.DLGetThanhVienAsync(cuocTroChuyenId, cancellationToken);
        foreach (var tv in thanhViens.Where(tv => chonThanhVien(tv.tai_khoan_id)))
        {
            await PhatSuKienAsync(tv.tai_khoan_id, suKien, duLieu, cancellationToken);
        }
    }

    /// <summary>Tin cuối mà thành viên được thấy: tin trước lúc người đó vào nhóm (<c>thu_tu_vao</c>) không tính.</summary>
    private static tin_nhan? TinCuoiHienThi(tin_nhan? tin, thanh_vien_cuoc_tro_chuyen? thanhVien) =>
        tin is not null && tin.thu_tu > (thanhVien?.thu_tu_vao ?? 0) ? tin : null;

    /// <summary>Tin cuối tính cả tin đã thu hồi; tin thu hồi không lộ nội dung gốc.</summary>
    private static string? NoiDungTinCuoi(tin_nhan? tin) =>
        tin is null ? null
        : tin.ngay_xoa is not null ? NoiDungDaThuHoi
        : !string.IsNullOrWhiteSpace(tin.noi_dung) ? tin.noi_dung
        : tin.loai_tep switch
        {
            LoaiTepTinNhan.anh => "Ảnh",
            LoaiTepTinNhan.video => "Video",
            LoaiTepTinNhan.ghi_am => "Tin nhắn thoại",
            _ => tin.noi_dung,
        };

    /// <summary>Dữ liệu đã nằm trong DB nên lỗi phát chỉ ghi log (người nhận tải bù).</summary>
    private async Task PhatSuKienAsync(Guid taiKhoanId, string suKien, object duLieu, CancellationToken cancellationToken)
    {
        try
        {
            await realtimePublisher.PhatAsync(taiKhoanId, suKien, duLieu, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Không phát được {SuKien} cho tài khoản {TaiKhoanId}.", suKien, taiKhoanId);
        }
    }

    /// <summary>
    /// Từ chối khi tài khoản đã gửi đủ số tin tối đa trong cửa sổ trượt (tính cả tin đã xóa, nên xóa rồi gửi lại không né được).
    /// Gửi lại cùng mã client được trả tin cũ trước bước này nên không bị tính thêm.
    /// </summary>
    private async Task KiemTraTocDoGuiAsync(Guid userId, CancellationToken cancellationToken)
    {
        var cauHinh = options.Value;
        var tuNgay = UtcNow.AddSeconds(-cauHinh.CuaSoGiay);
        if (await tinNhanRepository.DLCountGuiTuAsync(userId, tuNgay, cancellationToken) >= cauHinh.GioiHanTinMoiCuaSo)
        {
            throw new TooManyRequestsException(
                "Bạn gửi tin quá nhanh. Vui lòng thử lại sau ít phút.",
                BizErrorCodes.MessageRateLimited,
                cauHinh.CuaSoGiay);
        }
    }

    private async Task<bool> LaBanBeAsync(Guid userA, Guid userB, CancellationToken cancellationToken)
    {
        var kb = await ketBanRepository.DLFindHieuLucAsync(userA, userB, cancellationToken);
        return kb is { trang_thai: TrangThaiKetBan.da_chap_nhan };
    }

    private async Task<CuocTroChuyenDto?> DungCuocTroChuyenDtoAsync(
        Guid userId,
        cuoc_tro_chuyen hoiThoai,
        HashSet<Guid> banBeIds,
        CancellationToken cancellationToken)
    {
        var thanhViens = await cuocTroChuyenRepository.DLGetThanhVienAsync(hoiThoai.Id, cancellationToken);
        var toi = thanhViens.FirstOrDefault(tv => tv.tai_khoan_id == userId);
        if (hoiThoai.loai_cuoc_tro_chuyen == LoaiCuocTroChuyen.nhom)
        {
            var loTrinh = hoiThoai.lo_trinh_id is { } ltId ? await loTrinhRepository.DLGetByIdAsync(ltId, cancellationToken) : null;
            var tinCuoiNhom = TinCuoiHienThi(await tinNhanRepository.DLFindTinCuoiAsync(hoiThoai.Id, cancellationToken), toi);
            var chuaDocNhom = await tinNhanRepository.DLCountChuaDocAsync(
                hoiThoai.Id, userId, toi?.ngay_doc_den, toi?.thu_tu_vao ?? 0, cancellationToken);
            return ToNhomDto(hoiThoai, userId, toi, thanhViens.Count, loTrinh, NoiDungTinCuoi(tinCuoiNhom), chuaDocNhom);
        }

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
            toi?.thu_tu_vao ?? 0,
            cancellationToken);
        var biChan = await chanRepository.DLExistsHaiChieuAsync(userId, doiPhuong.tai_khoan_id, cancellationToken);

        return ToCuocTroChuyenDto(
            hoiThoai,
            userId,
            doiPhuong.tai_khoan_id,
            hoSoDoiPhuong,
            NoiDungTinCuoi(tinCuoi),
            soChuaDoc,
            biChan,
            banBeIds.Contains(doiPhuong.tai_khoan_id),
            doiPhuong.ngay_doc_den,
            toi?.tat_chuong ?? false);
    }

    private static CuocTroChuyenDto ToCuocTroChuyenDto(
        cuoc_tro_chuyen hoiThoai,
        Guid userId,
        Guid doiPhuongId,
        ho_so_nguoi_dung hoSoDoiPhuong,
        string? tinNhanCuoi,
        int soChuaDoc,
        bool biChan,
        bool laBanBe,
        DateTime? doiPhuongDocDen,
        bool tatThongBao) =>
        new(
            hoiThoai.Id,
            hoiThoai.trang_thai_hoi_thoai,
            hoiThoai.nguoi_khoi_tao_id == userId,
            doiPhuongId,
            hoSoDoiPhuong.ten_hien_thi,
            hoSoDoiPhuong.ten_nguoi_dung,
            hoSoDoiPhuong.loai_nguoi_dung,
            hoSoDoiPhuong.anh_dai_dien_tep_tin_id,
            tinNhanCuoi,
            hoiThoai.ngay_cap_nhat,
            soChuaDoc,
            biChan,
            laBanBe,
            hoiThoai.thu_tu_cuoi,
            doiPhuongDocDen,
            tatThongBao);

    private static CuocTroChuyenDto ToNhomDto(
        cuoc_tro_chuyen hoiThoai,
        Guid userId,
        thanh_vien_cuoc_tro_chuyen? toi,
        int soThanhVien,
        lo_trinh? loTrinh,
        string? tinNhanCuoi,
        int soChuaDoc) =>
        new(
            hoiThoai.Id,
            hoiThoai.trang_thai_hoi_thoai,
            hoiThoai.nguoi_khoi_tao_id == userId,
            null,
            null,
            null,
            null,
            null,
            tinNhanCuoi,
            hoiThoai.ngay_cap_nhat,
            soChuaDoc,
            false,
            false,
            hoiThoai.thu_tu_cuoi,
            null,
            toi?.tat_chuong ?? false,
            nameof(LoaiCuocTroChuyen.nhom),
            loTrinh?.ten_lo_trinh ?? hoiThoai.ten_nhom,
            hoiThoai.lo_trinh_id,
            soThanhVien,
            loTrinh is not { trang_thai: TrangThaiLoTrinh.dang_hoat_dong });

    internal static TinNhanDto ToTinNhanDto(tin_nhan tin, Guid userId) =>
        new(
            tin.Id,
            tin.cuoc_tro_chuyen_id,
            tin.nguoi_gui_id,
            tin.loai_tin_nhan,
            tin.ngay_xoa is null ? tin.noi_dung : null,
            tin.ngay_gui,
            tin.nguoi_gui_id == userId,
            tin.thu_tu,
            tin.thu_tu_thay_doi,
            tin.ngay_xoa is not null,
            tin.cuoc_goi_id,
            tin.ngay_xoa is null ? tin.tep_tin_id : null,
            tin.ngay_xoa is null ? tin.loai_tep : null,
            ma_tin_nhan_client: tin.nguoi_gui_id == userId ? tin.ma_tin_nhan_client : null);
}