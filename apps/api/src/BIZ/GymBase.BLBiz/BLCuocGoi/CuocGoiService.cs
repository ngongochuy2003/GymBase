using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using GymBase.BLBiz.BLNguoiDung;
using GymBase.BLBiz.BLNhanTin;
using GymBase.Base.Validation;
using GymBase.DLBiz.Contract.DLChanTaiKhoan;
using GymBase.DLBiz.Contract.DLCuocGoi;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.CuocGoi;
using GymBase.ModuleContracts.Realtime;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;

namespace GymBase.BLBiz.BLCuocGoi;

/// <summary>
/// Cuộc gọi 1-1 và cuộc gọi nhóm (docs/architecture/nhan-tin-goi-dien.md, mục 1.7, 1.8 và 2.10). Máy trạng thái đổ chuông, đang gọi, kết thúc (cuộc gọi nhóm ở <c>CuocGoiService.Nhom.cs</c>); mỗi
/// chuyển trạng thái là một câu UPDATE có điều kiện nên hai bên cùng thao tác thì chỉ một bên thắng. Mọi thay đổi trạng thái
/// khóa dòng hội thoại trước (cùng khóa với việc gửi tin), nên hai người gọi nhau cùng lúc thành một cuộc và dòng ghi vào
/// khung chat không tranh số thứ tự.
/// </summary>
public sealed partial class CuocGoiService(
    ICuocGoiRepository cuocGoiRepository,
    ICuocTroChuyenRepository cuocTroChuyenRepository,
    ILoTrinhRepository loTrinhRepository,
    IChanTaiKhoanRepository chanRepository,
    IPhongGoi phongGoi,
    IChuongGoi chuongGoi,
    IRealtimePublisher realtimePublisher,
    TenNguoiDungService tenNguoiDung,
    TinNhanCuocGoiService tinNhanCuocGoiService,
    IGiaoDich giaoDich,
    ICurrentUser currentUser,
    TimeProvider timeProvider,
    IOptions<CuocGoiOptions> options,
    ILogger<CuocGoiService> logger) : ICuocGoiDongKhiChan
{
    private const int SoQuaHanMoiLuot = 50;

    private DateTime UtcNow => timeProvider.GetUtcNow().UtcDateTime;

    private Guid TaiKhoanIdHienTai() => currentUser.UserId ?? throw new UnauthorizedException();

    /// <summary>
    /// Bắt đầu gọi. Cùng <c>ma_client</c> thì trả cuộc đã tạo. Bên kia đang gọi mình (đổ chuông) thì không tạo cuộc thứ hai
    /// mà nghe luôn cuộc đó. Bên kia bận thì ghi cuộc gọi kết thúc với <c>ban</c> (có dòng trong khung chat, không có phòng).
    /// </summary>
    public async Task<CuocGoiDto> BLBatDauAsync(BatDauCuocGoiDto dto, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        if (!EnumTheoTen.Doc<LoaiCuocGoi>(dto.loai, ignoreCase: false, out var loai))
        {
            throw new ValidationFailedException("loai", "Loại cuộc gọi phải là thoai hoặc video.");
        }

        if (await cuocGoiRepository.DLFindByClientKeyAsync(userId, dto.ma_client, cancellationToken) is { } daCo
            && await VanConODuocAsync(userId, daCo, cancellationToken))
        {
            return await DungDtoChoNguoiGoiAsync(userId, daCo, cancellationToken);
        }

        var hoiThoai = await cuocTroChuyenRepository.DLGetByIdAsync(dto.cuoc_tro_chuyen_id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy cuộc trò chuyện.");
        var thanhViens = await cuocTroChuyenRepository.DLGetThanhVienAsync(hoiThoai.Id, cancellationToken);
        if (thanhViens.All(tv => tv.tai_khoan_id != userId))
        {
            throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");
        }

        if (hoiThoai.loai_cuoc_tro_chuyen == LoaiCuocTroChuyen.nhom)
        {
            return await BatDauNhomAsync(userId, dto, loai, hoiThoai, thanhViens, cancellationToken);
        }

        if (hoiThoai.loai_cuoc_tro_chuyen != LoaiCuocTroChuyen.truc_tiep
            || hoiThoai.trang_thai_hoi_thoai != TrangThaiHoiThoai.da_chap_nhan)
        {
            throw new BusinessRuleException(
                "Chỉ gọi được khi hai người đã trò chuyện bình thường.", BizErrorCodes.CallNotAllowed);
        }

        var nguoiNhanId = thanhViens.FirstOrDefault(tv => tv.tai_khoan_id != userId)?.tai_khoan_id
            ?? throw new NotFoundException("Không tìm thấy người nhận.");
        if (await chanRepository.DLExistsHaiChieuAsync(userId, nguoiNhanId, cancellationToken))
        {
            throw new ForbiddenException("Không thể gọi vì một trong hai tài khoản đã chặn bên kia.", BizErrorCodes.UserBlocked);
        }

        await KiemTraGioiHanGoiAsync(userId, cancellationToken);

        var now = UtcNow;
        var cauHinh = options.Value;
        var dongChats = new List<tin_nhan>();
        var daDongQuaHan = new List<cuoc_goi>();
        var daGop = false;
        var moiDoChuong = false;
        cuoc_goi ketQua;
        try
        {
            ketQua = await giaoDich.ExecuteAsync(
                async ct =>
                {
                    // Câu đầu tiên của transaction: khóa dòng hội thoại. Hai người gọi nhau cùng lúc xếp hàng ở đây.
                    await cuocTroChuyenRepository.DLCapSoThuTuAsync(hoiThoai.Id, 0, ct);

                    if (await cuocGoiRepository.DLFindByClientKeyAsync(userId, dto.ma_client, ct) is { } trung)
                    {
                        return trung;
                    }

                    var dangSong = await cuocGoiRepository.DLFindSongAsync(hoiThoai.Id, ct);
                    if (dangSong is { trang_thai: TrangThaiCuocGoi.do_chuong } quaHan && quaHan.ngay_het_han <= now)
                    {
                        // Cuộc gọi cũ hết hạn đổ chuông mà worker chưa kịp đóng: đóng thành nhỡ ngay rồi gọi mới, không bắt người dùng chờ.
                        if (await cuocGoiRepository.DLKetThucAsync(quaHan.Id, TrangThaiCuocGoi.do_chuong, KetQuaCuocGoi.nho, now, ct))
                        {
                            await cuocGoiRepository.DLKetThucThanhVienAsync(quaHan.Id, TrangThaiThanhVienCuocGoi.nho, now, ct);
                            var daNho = await cuocGoiRepository.DLGetByIdAsync(quaHan.Id, ct) ?? quaHan;
                            daDongQuaHan.Add(daNho);
                            dongChats.Add(await tinNhanCuocGoiService.BLGhiDongCuocGoiAsync(daNho, now, ct));
                        }

                        dangSong = null;
                    }

                    if (dangSong is not null)
                    {
                        var truoc = dangSong.trang_thai;
                        var ketQuaGop = await GopVaoCuocDangSongAsync(userId, dangSong, now, ct);
                        daGop = ketQuaGop.trang_thai != truoc;
                        return ketQuaGop;
                    }

                    if (await cuocGoiRepository.DLExistsDangBanAsync(userId, ct))
                    {
                        throw new ConflictException("Bạn đang có cuộc gọi khác.", BizErrorCodes.CallBusy);
                    }

                    var banRoi = await cuocGoiRepository.DLExistsDangBanAsync(nguoiNhanId, ct);
                    var moi = new cuoc_goi
                    {
                        Id = Guid.CreateVersion7(),
                        cuoc_tro_chuyen_id = hoiThoai.Id,
                        nguoi_goi_id = userId,
                        ma_client = dto.ma_client,
                        loai = loai,
                        trang_thai = banRoi ? TrangThaiCuocGoi.ket_thuc : TrangThaiCuocGoi.do_chuong,
                        ket_qua = banRoi ? KetQuaCuocGoi.ban : null,
                        ngay_tao = now,
                        ngay_het_han = now.AddSeconds(cauHinh.HanDoChuongGiay),
                        ngay_ket_thuc = banRoi ? now : null,
                    };
                    await cuocGoiRepository.DLInsertAsync(moi, ct);
                    await cuocGoiRepository.DLThemThanhVienAsync(
                        new cuoc_goi_thanh_vien
                        {
                            cuoc_goi_id = moi.Id,
                            tai_khoan_id = userId,
                            trang_thai = banRoi ? TrangThaiThanhVienCuocGoi.da_roi : TrangThaiThanhVienCuocGoi.da_vao,
                            ngay_vao = now,
                            ngay_roi = banRoi ? now : null,
                        },
                        ct);
                    await cuocGoiRepository.DLThemThanhVienAsync(
                        new cuoc_goi_thanh_vien
                        {
                            cuoc_goi_id = moi.Id,
                            tai_khoan_id = nguoiNhanId,
                            trang_thai = banRoi ? TrangThaiThanhVienCuocGoi.nho : TrangThaiThanhVienCuocGoi.dang_do_chuong,
                            ngay_roi = banRoi ? now : null,
                        },
                        ct);
                    if (banRoi)
                    {
                        dongChats.Add(await tinNhanCuocGoiService.BLGhiDongCuocGoiAsync(moi, now, ct));
                    }

                    moiDoChuong = !banRoi;
                    return moi;
                },
                cancellationToken);
        }
        catch (ConflictException ex) when (ex.Code is not (BizErrorCodes.CallBusy or BizErrorCodes.CallStateConflict))
        {
            // Hai request cùng mã chạy đồng thời: unique index chặn, trả cuộc gọi đã được ghi.
            var daGhi = await cuocGoiRepository.DLFindByClientKeyAsync(userId, dto.ma_client, cancellationToken);
            if (daGhi is null)
            {
                // Không phải trùng mã: người gọi vừa vào một cuộc gọi khác (unique index tai_khoan_dang_noi).
                throw new ConflictException("Bạn đang có cuộc gọi khác.", BizErrorCodes.CallBusy);
            }

            return await DungDtoChoNguoiGoiAsync(userId, daGhi, cancellationToken);
        }

        foreach (var dong in dongChats)
        {
            await tinNhanCuocGoiService.BLPhatDongCuocGoiAsync(dong, cancellationToken);
        }

        foreach (var cu in daDongQuaHan)
        {
            await PhatThayDoiAsync(cu, cancellationToken);
        }

        if (ketQua.trang_thai == TrangThaiCuocGoi.ket_thuc)
        {
            return ToDto(userId, ketQua, null);
        }

        var phong = await CapPhongAsync(ketQua.Id, userId, cancellationToken);
        if (daGop)
        {
            await PhatThayDoiAsync(ketQua, cancellationToken);
        }
        else if (moiDoChuong)
        {
            // Sau khi người gọi đã có phòng: cuộc gọi lỗi ở bước cấp phòng thì không đổ chuông người nhận. Đọc lại trạng thái để
            // không đổ chuông cuộc đã bị hủy hoặc từ chối trong lúc cấp phòng (tin tắt chuông đã đi trước). Dữ liệu đã COMMIT nên
            // không để việc người gọi ngắt kết nối bỏ mất chuông.
            var hienTai = await cuocGoiRepository.DLGetByIdAsync(ketQua.Id, CancellationToken.None);
            if (hienTai is { trang_thai: TrangThaiCuocGoi.do_chuong })
            {
                await PhatDoChuongAsync(userId, hienTai, CancellationToken.None);
            }
        }

        return ToDto(userId, ketQua, phong);
    }

    /// <summary>
    /// Nghe máy (chỉ người nhận). Hai máy của cùng người nhận cùng bấm thì một máy thắng, máy kia nhận 409
    /// <c>CALL_STATE_CONFLICT</c>; đang ở cuộc gọi khác thì 409 <c>CALL_BUSY</c> và cuộc gọi vẫn đổ chuông.
    /// </summary>
    public async Task<CuocGoiDto> BLNgheAsync(Guid cuocGoiId, NgheCuocGoiDto? dto, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var (cuocGoi, toi, hoiThoai) = await LayCuocGoiCuaToiAsync(cuocGoiId, userId, cancellationToken);
        var thietBiId = dto?.thiet_bi_id;
        if (hoiThoai.loai_cuoc_tro_chuyen == LoaiCuocTroChuyen.nhom)
        {
            return await NgheNhomAsync(userId, cuocGoi, toi, thietBiId, dto?.ma_thiet_bi, cancellationToken);
        }

        if (cuocGoi.nguoi_goi_id == userId)
        {
            throw new BusinessRuleException("Người gọi không tự nghe máy được.", BizErrorCodes.CallNotAllowed);
        }

        if (cuocGoi.trang_thai == TrangThaiCuocGoi.dang_goi
            && toi is { trang_thai: TrangThaiThanhVienCuocGoi.da_vao }
            && thietBiId is not null
            && toi.thiet_bi_id == thietBiId)
        {
            // Cùng thiết bị bấm lại (mạng chậm): cấp lại token, không coi là máy khác.
            return ToDto(userId, cuocGoi, await CapPhongAsync(cuocGoi.Id, userId, cancellationToken));
        }

        var now = UtcNow;
        await giaoDich.ExecuteAsync(
            async ct =>
            {
                await cuocTroChuyenRepository.DLCapSoThuTuAsync(cuocGoi.cuoc_tro_chuyen_id, 0, ct);
                if (!await cuocGoiRepository.DLChuyenDangGoiAsync(cuocGoi.Id, now, ct))
                {
                    throw new ConflictException(
                        "Cuộc gọi đã được xử lý hoặc đã hết hạn đổ chuông.", BizErrorCodes.CallStateConflict);
                }

                await VaoPhongAsync(cuocGoi.Id, userId, thietBiId, now, ct);
            },
            cancellationToken);

        var moi = await cuocGoiRepository.DLGetByIdAsync(cuocGoi.Id, cancellationToken) ?? cuocGoi;
        await PhatThayDoiAsync(moi, cancellationToken, dto?.ma_thiet_bi);
        return ToDto(userId, moi, await CapPhongAsync(cuocGoi.Id, userId, cancellationToken));
    }

    /// <summary>Từ chối (chỉ người nhận, khi còn đổ chuông). Cuộc gọi đã kết thúc rồi thì trả nguyên trạng thái; đã có người nghe thì 409.</summary>
    public async Task<CuocGoiDto> BLTuChoiAsync(Guid cuocGoiId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var (cuocGoi, _, hoiThoai) = await LayCuocGoiCuaToiAsync(cuocGoiId, userId, cancellationToken);
        if (cuocGoi.nguoi_goi_id == userId)
        {
            throw new BusinessRuleException("Người gọi dùng thao tác hủy, không từ chối được.", BizErrorCodes.CallNotAllowed);
        }

        if (hoiThoai.loai_cuoc_tro_chuyen == LoaiCuocTroChuyen.nhom)
        {
            return await TuChoiNhomAsync(userId, cuocGoi, cancellationToken);
        }

        return await KetThucAsync(userId, cuocGoi, TrangThaiCuocGoi.do_chuong, KetQuaCuocGoi.tu_choi, cancellationToken);
    }

    /// <summary>
    /// Tắt cuộc gọi. Người gọi tắt khi còn đổ chuông là hủy; ai tắt khi đang nói là hoàn thành. Người nhận tắt khi còn đổ chuông
    /// phải dùng từ chối. Đã kết thúc rồi thì trả nguyên trạng thái (gọi lại an toàn).
    /// </summary>
    public async Task<CuocGoiDto> BLKetThucAsync(Guid cuocGoiId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var (cuocGoi, _, hoiThoai) = await LayCuocGoiCuaToiAsync(cuocGoiId, userId, cancellationToken);
        switch (cuocGoi.trang_thai)
        {
            case TrangThaiCuocGoi.ket_thuc:
                return ToDto(userId, cuocGoi, null);
            case TrangThaiCuocGoi.do_chuong when cuocGoi.nguoi_goi_id != userId:
                throw new BusinessRuleException("Người nhận dùng thao tác từ chối khi còn đổ chuông.", BizErrorCodes.CallNotAllowed);
            case TrangThaiCuocGoi.do_chuong:
                return await KetThucAsync(userId, cuocGoi, TrangThaiCuocGoi.do_chuong, KetQuaCuocGoi.huy, cancellationToken);
            case TrangThaiCuocGoi.dang_goi when hoiThoai.loai_cuoc_tro_chuyen == LoaiCuocTroChuyen.nhom:
                // Gọi nhóm: tắt máy là rời cuộc gọi; cuộc gọi chỉ kết thúc khi không còn ai ở trong.
                await RoiKhoiCuocNhomAsync(cuocGoi, userId, cancellationToken);
                return ToDto(userId, await cuocGoiRepository.DLGetByIdAsync(cuocGoi.Id, cancellationToken) ?? cuocGoi, null);
            default:
                return await KetThucAsync(userId, cuocGoi, TrangThaiCuocGoi.dang_goi, KetQuaCuocGoi.hoan_thanh, cancellationToken);
        }
    }

    /// <summary>Trạng thái hiện tại của một cuộc gọi (app gọi trước khi cho nghe khi mở từ push). Không cấp token.</summary>
    public async Task<CuocGoiDto> BLXemAsync(Guid cuocGoiId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        var (cuocGoi, _, _) = await LayCuocGoiCuaToiAsync(cuocGoiId, userId, cancellationToken);
        return ToDto(userId, cuocGoi, null);
    }

    /// <summary>
    /// Việc của worker: cuộc gọi quá hạn đổ chuông mà chưa ai nghe thành cuộc gọi nhỡ (người nhận thấy "nhỡ", có dòng trong khung
    /// chat). Cuộc vừa được nghe hoặc vừa bị hủy giữa chừng thì bỏ qua. Trả số cuộc đã chuyển thành nhỡ.
    /// </summary>
    public async Task<int> BLXuLyQuaHanAsync(CancellationToken cancellationToken)
    {
        var quaHan = await cuocGoiRepository.DLGetQuaHanAsync(UtcNow, SoQuaHanMoiLuot, cancellationToken);
        var soNho = 0;
        foreach (var cuocGoi in quaHan)
        {
            try
            {
                if (await KetThucNenAsync(cuocGoi, TrangThaiCuocGoi.do_chuong, KetQuaCuocGoi.nho, cancellationToken))
                {
                    soNho++;
                }
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                // Một cuộc lỗi không chặn các cuộc còn lại; lượt sau thử lại.
                logger.LogError(ex, "Không chuyển được cuộc gọi {CuocGoiId} quá hạn thành cuộc gọi nhỡ.", cuocGoi.Id);
            }
        }

        return soNho;
    }

    /// <summary>
    /// Việc của hệ thống (webhook, worker, chặn tài khoản): đóng cuộc gọi còn sống với <paramref name="ketQuaKhiDangGoi"/>. Cuộc còn
    /// đổ chuông thì <c>hoan_thanh</c> đổi thành <c>huy</c> (chưa ai nói). False là cuộc gọi không có hoặc đã kết thúc (webhook trùng
    /// hoặc đến muộn thì bỏ qua); hai bên cùng đóng thì chỉ một bên thắng nhờ UPDATE có điều kiện.
    /// </summary>
    public async Task<bool> BLKetThucHeThongAsync(Guid cuocGoiId, KetQuaCuocGoi ketQuaKhiDangGoi, CancellationToken cancellationToken)
    {
        var cuocGoi = await cuocGoiRepository.DLGetByIdAsync(cuocGoiId, cancellationToken);
        if (cuocGoi is null or { trang_thai: TrangThaiCuocGoi.ket_thuc })
        {
            return false;
        }

        var ketQua = cuocGoi.trang_thai == TrangThaiCuocGoi.do_chuong && ketQuaKhiDangGoi == KetQuaCuocGoi.hoan_thanh
            ? KetQuaCuocGoi.huy
            : ketQuaKhiDangGoi;
        return await KetThucNenAsync(cuocGoi, cuocGoi.trang_thai, ketQua, cancellationToken);
    }

    /// <summary>
    /// Chặn tài khoản thì cuộc gọi sống giữa hai người đóng lại và người bị chặn bị đuổi khỏi phòng. Việc chặn đã COMMIT nên lỗi ở đây
    /// chỉ ghi log, không làm hỏng thao tác chặn.
    /// </summary>
    public async Task BLDongKhiChanAsync(Guid nguoiChanId, Guid nguoiBiChanId, CancellationToken cancellationToken)
    {
        try
        {
            foreach (var cuocGoi in await cuocGoiRepository.DLGetSongGiuaAsync(nguoiChanId, nguoiBiChanId, cancellationToken))
            {
                // Cuộc gọi nhóm hai người cùng ở trong không đóng vì chặn: học viên chặn nhau vẫn ở chung nhóm. Chặn PT thì người bị
                // chặn rời nhóm và bị đuổi qua BLDuoiKhiRoiNhomAsync.
                var hoiThoai = await cuocTroChuyenRepository.DLGetByIdAsync(cuocGoi.cuoc_tro_chuyen_id, cancellationToken);
                if (hoiThoai is not { loai_cuoc_tro_chuyen: LoaiCuocTroChuyen.truc_tiep })
                {
                    continue;
                }

                try
                {
                    await phongGoi.DuoiKhoiPhongAsync(cuocGoi.Id, nguoiBiChanId, cancellationToken);
                }
                catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
                {
                    logger.LogWarning(ex, "Không đuổi được tài khoản {TaiKhoanId} khỏi phòng gọi {CuocGoiId}.", nguoiBiChanId, cuocGoi.Id);
                }

                await BLKetThucHeThongAsync(cuocGoi.Id, KetQuaCuocGoi.hoan_thanh, cancellationToken);
            }
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogError(ex, "Không đóng được cuộc gọi giữa {NguoiChanId} và {NguoiBiChanId} sau khi chặn.", nguoiChanId, nguoiBiChanId);
        }
    }

    private async Task<CuocGoiDto> KetThucAsync(
        Guid userId,
        cuoc_goi cuocGoi,
        TrangThaiCuocGoi tu,
        KetQuaCuocGoi ketQua,
        CancellationToken cancellationToken)
    {
        if (!await KetThucNenAsync(cuocGoi, tu, ketQua, cancellationToken))
        {
            // 0 dòng: bên kia đã xử lý trước. Đã kết thúc thì trả nguyên trạng thái, còn lại (máy khác vừa nghe) là xung đột.
            var hienTai = await cuocGoiRepository.DLGetByIdAsync(cuocGoi.Id, cancellationToken) ?? cuocGoi;
            if (hienTai.trang_thai != TrangThaiCuocGoi.ket_thuc)
            {
                throw new ConflictException("Cuộc gọi đã được xử lý theo hướng khác.", BizErrorCodes.CallStateConflict);
            }

            return ToDto(userId, hienTai, null);
        }

        var xong = await cuocGoiRepository.DLGetByIdAsync(cuocGoi.Id, cancellationToken) ?? cuocGoi;
        return ToDto(userId, xong, null);
    }

    /// <summary>
    /// Chuyển <paramref name="cuocGoi"/> từ <paramref name="tu"/> sang kết thúc bằng một câu UPDATE có điều kiện, cập nhật thành
    /// viên và ghi dòng chat trong cùng transaction; sau COMMIT phát dòng chat và đóng phòng. False là cuộc gọi không còn ở <paramref name="tu"/>.
    /// </summary>
    private async Task<bool> KetThucNenAsync(
        cuoc_goi cuocGoi,
        TrangThaiCuocGoi tu,
        KetQuaCuocGoi ketQua,
        CancellationToken cancellationToken)
    {
        var now = UtcNow;
        var dongChat = await giaoDich.ExecuteAsync(
            async ct =>
            {
                await cuocTroChuyenRepository.DLCapSoThuTuAsync(cuocGoi.cuoc_tro_chuyen_id, 0, ct);
                return await KetThucTrongGiaoDichAsync(cuocGoi, tu, ketQua, now, ct);
            },
            cancellationToken);
        if (dongChat is null)
        {
            return false;
        }

        await SauKetThucAsync(cuocGoi, dongChat, cancellationToken);
        return true;
    }

    /// <summary>
    /// Phần của việc kết thúc chạy trong transaction (đã khóa dòng hội thoại): UPDATE có điều kiện, cập nhật thành viên, ghi dòng
    /// chat. Null là cuộc gọi không còn ở <paramref name="tu"/>.
    /// </summary>
    private async Task<tin_nhan?> KetThucTrongGiaoDichAsync(
        cuoc_goi cuocGoi,
        TrangThaiCuocGoi tu,
        KetQuaCuocGoi ketQua,
        DateTime now,
        CancellationToken ct)
    {
        var nguoiChuaVao = ketQua switch
        {
            KetQuaCuocGoi.tu_choi => TrangThaiThanhVienCuocGoi.tu_choi,
            KetQuaCuocGoi.nho => TrangThaiThanhVienCuocGoi.nho,
            _ => TrangThaiThanhVienCuocGoi.da_roi,
        };
        if (!await cuocGoiRepository.DLKetThucAsync(cuocGoi.Id, tu, ketQua, now, ct))
        {
            return null;
        }

        await cuocGoiRepository.DLKetThucThanhVienAsync(cuocGoi.Id, nguoiChuaVao, now, ct);
        var daKetThuc = await cuocGoiRepository.DLGetByIdAsync(cuocGoi.Id, ct) ?? cuocGoi;
        return await tinNhanCuocGoiService.BLGhiDongCuocGoiAsync(daKetThuc, now, ct);
    }

    /// <summary>Sau COMMIT của việc kết thúc: phát dòng chat và thay đổi trạng thái, rồi đóng phòng.</summary>
    private async Task SauKetThucAsync(cuoc_goi cuocGoi, tin_nhan dongChat, CancellationToken cancellationToken)
    {
        await tinNhanCuocGoiService.BLPhatDongCuocGoiAsync(dongChat, cancellationToken);
        await PhatThayDoiAsync(
            await cuocGoiRepository.DLGetByIdAsync(cuocGoi.Id, cancellationToken) ?? cuocGoi, cancellationToken);
        try
        {
            await phongGoi.DongPhongAsync(cuocGoi.Id, cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
        {
            // Phòng trống sẽ tự đóng sau empty_timeout; không làm hỏng việc kết thúc đã COMMIT.
            // HttpClient hết giờ cũng ném OperationCanceledException, nên chỉ để hủy lọt ra khi chính người gọi hủy.
            logger.LogWarning(ex, "Không đóng được phòng gọi {CuocGoiId}.", cuocGoi.Id);
        }
    }

    /// <summary>
    /// Bên kia đang gọi mình (đổ chuông) thì nghe luôn thành một cuộc; đã đang nói hoặc cuộc của chính mình thì trả lại cuộc đó.
    /// </summary>
    private async Task<cuoc_goi> GopVaoCuocDangSongAsync(
        Guid userId,
        cuoc_goi dangSong,
        DateTime now,
        CancellationToken ct)
    {
        if (dangSong.nguoi_goi_id != userId && dangSong.trang_thai == TrangThaiCuocGoi.do_chuong)
        {
            if (!await cuocGoiRepository.DLChuyenDangGoiAsync(dangSong.Id, now, ct))
            {
                throw new ConflictException(
                    "Cuộc gọi đã được xử lý hoặc đã hết hạn đổ chuông.", BizErrorCodes.CallStateConflict);
            }

            await VaoPhongAsync(dangSong.Id, userId, null, now, ct);
            return await cuocGoiRepository.DLGetByIdAsync(dangSong.Id, ct) ?? dangSong;
        }

        return dangSong;
    }

    /// <summary>Đưa người nhận vào phòng; người đó đang ở cuộc gọi khác (unique index) thì <c>CALL_BUSY</c> và cả transaction hoàn tác.</summary>
    private async Task VaoPhongAsync(Guid cuocGoiId, Guid userId, Guid? thietBiId, DateTime now, CancellationToken ct)
    {
        try
        {
            if (!await cuocGoiRepository.DLVaoAsync(cuocGoiId, userId, thietBiId, now, ct))
            {
                throw new ConflictException("Bạn không còn đổ chuông ở cuộc gọi này.", BizErrorCodes.CallStateConflict);
            }
        }
        catch (ConflictException ex) when (ex.Code is not (BizErrorCodes.CallBusy or BizErrorCodes.CallStateConflict))
        {
            throw new ConflictException("Bạn đang có cuộc gọi khác.", BizErrorCodes.CallBusy);
        }
    }

    /// <summary>
    /// Đổ chuông người nhận sau COMMIT: sự kiện <c>CuocGoiDen</c> tới máy đang mở app và FCM data ưu tiên cao tới mọi máy. Hai
    /// đường độc lập, lỗi một đường chỉ ghi log (người nhận vẫn có đường kia, và <c>GET cuoc-goi/{id}</c>). Gửi song song và chờ
    /// tối đa <see cref="CuocGoiOptions.ChoPhatChuongToiDaGiay"/> giây: gọi nhóm có tới 49 người nên không để request người gọi chờ
    /// FCM chậm; hết giờ thì phần chưa gửi được <see cref="IChuongGoi"/> gửi lại ở nền.
    /// </summary>
    private async Task PhatDoChuongAsync(Guid nguoiGoiId, cuoc_goi cuocGoi, CancellationToken ct)
    {
        try
        {
            var nguoiNhans = await NguoiDangDoChuongAsync(cuocGoi, ct);
            if (nguoiNhans.Count == 0)
            {
                return;
            }

            var tenNguoiGoi = await tenNguoiDung.BLDocTenAsync(nguoiGoiId, ct);
            var loai = cuocGoi.loai.ToString();
            await Task.WhenAll(nguoiNhans.Select(nguoiNhanId => PhatKhongNemAsync(
                nguoiNhanId,
                SuKienRealtime.CuocGoiDen,
                new CuocGoiDenDto(cuocGoi.Id, cuocGoi.cuoc_tro_chuyen_id, nguoiGoiId, tenNguoiGoi, loai, cuocGoi.ngay_het_han),
                ct)));
            var chuongs = nguoiNhans
                .Select(nguoiNhanId => new ChuongGoiDen(nguoiNhanId, cuocGoi.Id, nguoiGoiId, tenNguoiGoi, loai, cuocGoi.ngay_het_han))
                .ToList();
            await GuiChuongCoGioiHanAsync(
                token => chuongGoi.BLDoChuongNhieuAsync(chuongs, token), "đổ chuông", cuocGoi.Id, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Không phát được chuông cuộc gọi {CuocGoiId}.", cuocGoi.Id);
        }
    }

    /// <summary>
    /// Báo đổi trạng thái sau COMMIT: <c>CuocGoiThayDoi</c> cho mọi người trong cuộc gọi và (cuộc nhóm) mọi thành viên nhóm, và FCM
    /// tắt chuông tới mọi máy của người đã được đổ chuông (máy đã tắt app không có kết nối realtime). Cuộc đã nói chuyện rồi kết
    /// thúc thì bỏ qua FCM vì chuông đã tắt từ lúc có người nghe. Cuộc gọi nhỡ thì thêm thông báo cho người không nghe. Lỗi chỉ ghi log.
    /// </summary>
    private async Task PhatThayDoiAsync(cuoc_goi cuocGoi, CancellationToken ct, string? boQuaMaThietBi = null)
    {
        try
        {
            var dto = new CuocGoiThayDoiDto(cuocGoi.Id, cuocGoi.trang_thai.ToString(), cuocGoi.ket_qua?.ToString());
            var thanhViens = await cuocGoiRepository.DLGetThanhVienAsync(cuocGoi.Id, ct);
            var thanhVienNhom = await cuocTroChuyenRepository.DLGetThanhVienAsync(cuocGoi.cuoc_tro_chuyen_id, ct);
            var nguoiBaoRealtime = thanhViens.Select(tv => tv.tai_khoan_id)
                .Union(thanhVienNhom.Select(tv => tv.tai_khoan_id))
                .ToList();
            await Task.WhenAll(nguoiBaoRealtime.Select(
                taiKhoanId => PhatKhongNemAsync(taiKhoanId, SuKienRealtime.CuocGoiThayDoi, dto, ct)));

            if (cuocGoi.ngay_bat_dau is not null && cuocGoi.trang_thai == TrangThaiCuocGoi.ket_thuc)
            {
                return;
            }

            var nguoiNhans = thanhViens.Where(tv => tv.tai_khoan_id != cuocGoi.nguoi_goi_id).Select(tv => tv.tai_khoan_id).ToList();
            if (nguoiNhans.Count > 0)
            {
                await GuiChuongCoGioiHanAsync(
                    token => chuongGoi.BLTatChuongNhieuAsync(nguoiNhans, cuocGoi.Id, dto.trang_thai, dto.ket_qua, boQuaMaThietBi, token),
                    "tắt chuông",
                    cuocGoi.Id,
                    ct);
            }

            if (cuocGoi.ket_qua == KetQuaCuocGoi.nho)
            {
                var nguoiNhos = thanhViens
                    .Where(tv => tv.tai_khoan_id != cuocGoi.nguoi_goi_id && tv.trang_thai == TrangThaiThanhVienCuocGoi.nho)
                    .Select(tv => tv.tai_khoan_id)
                    .ToList();
                var tenNguoiGoi = await tenNguoiDung.BLDocTenAsync(cuocGoi.nguoi_goi_id, ct);
                await tinNhanCuocGoiService.BLBaoCuocGoiNhoAsync(cuocGoi, tenNguoiGoi, nguoiNhos, ct);
            }
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Không phát được thay đổi của cuộc gọi {CuocGoiId}.", cuocGoi.Id);
        }
    }

    /// <summary>Chạy việc gửi FCM với giới hạn thời gian; hết giờ hoặc lỗi chỉ ghi log. Hủy từ bên ngoài thì ném tiếp.</summary>
    private async Task GuiChuongCoGioiHanAsync(Func<CancellationToken, Task> viec, string tenViec, Guid cuocGoiId, CancellationToken ct)
    {
        using var heGio = CancellationTokenSource.CreateLinkedTokenSource(ct);
        heGio.CancelAfter(TimeSpan.FromSeconds(options.Value.ChoPhatChuongToiDaGiay));
        try
        {
            await viec(heGio.Token);
        }
        catch (OperationCanceledException) when (!ct.IsCancellationRequested)
        {
            logger.LogWarning("Quá {Giay} giây mà chưa {Viec} xong cuộc gọi {CuocGoiId}, bỏ phần chưa gửi.", options.Value.ChoPhatChuongToiDaGiay, tenViec, cuocGoiId);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Không {Viec} được cuộc gọi {CuocGoiId}.", tenViec, cuocGoiId);
        }
    }

    /// <summary>Người được đổ chuông và chưa trả lời (không tính người gọi).</summary>
    private async Task<IReadOnlyList<Guid>> NguoiDangDoChuongAsync(cuoc_goi cuocGoi, CancellationToken ct) =>
        [.. (await cuocGoiRepository.DLGetThanhVienAsync(cuocGoi.Id, ct))
            .Where(tv => tv.tai_khoan_id != cuocGoi.nguoi_goi_id && tv.trang_thai == TrangThaiThanhVienCuocGoi.dang_do_chuong)
            .Select(tv => tv.tai_khoan_id)];

    private async Task PhatKhongNemAsync(Guid taiKhoanId, string suKien, object duLieu, CancellationToken ct)
    {
        try
        {
            await realtimePublisher.PhatAsync(taiKhoanId, suKien, duLieu, ct);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogWarning(ex, "Không phát được {SuKien} cho tài khoản {TaiKhoanId}.", suKien, taiKhoanId);
        }
    }

    private async Task<CuocGoiDto> DungDtoChoNguoiGoiAsync(Guid userId, cuoc_goi cuocGoi, CancellationToken ct)
    {
        // Gọi lại cùng mã client: người gọi nhận lại token nếu cuộc gọi còn sống (app mất phản hồi lần trước).
        var phong = cuocGoi.trang_thai == TrangThaiCuocGoi.ket_thuc
            ? null
            : await CapPhongAsync(cuocGoi.Id, userId, ct);
        return ToDto(userId, cuocGoi, phong);
    }

    /// <summary>
    /// Cuộc gọi của người đang gọi API. Cuộc gọi 1-1: phải là một trong hai người. Cuộc gọi nhóm: phải còn là thành viên Nhóm chat
    /// (người tắt chuông nhóm hay vào muộn chưa có dòng thành viên cuộc gọi vẫn xem và tham gia được).
    /// </summary>
    private async Task<(cuoc_goi CuocGoi, cuoc_goi_thanh_vien? Toi, cuoc_tro_chuyen HoiThoai)> LayCuocGoiCuaToiAsync(
        Guid cuocGoiId,
        Guid userId,
        CancellationToken ct)
    {
        var cuocGoi = await cuocGoiRepository.DLGetByIdAsync(cuocGoiId, ct)
            ?? throw new NotFoundException("Không tìm thấy cuộc gọi.");
        var toi = (await cuocGoiRepository.DLGetThanhVienAsync(cuocGoiId, ct)).FirstOrDefault(tv => tv.tai_khoan_id == userId);
        var hoiThoai = await cuocTroChuyenRepository.DLGetByIdAsync(cuocGoi.cuoc_tro_chuyen_id, ct)
            ?? throw new NotFoundException("Không tìm thấy cuộc trò chuyện.");
        var duocPhep = hoiThoai.loai_cuoc_tro_chuyen == LoaiCuocTroChuyen.nhom
            ? await cuocTroChuyenRepository.DLFindThanhVienAsync(hoiThoai.Id, userId, ct) is not null
            : toi is not null;
        if (!duocPhep)
        {
            throw new ForbiddenException("Bạn không thuộc cuộc gọi này.");
        }

        return (cuocGoi, toi, hoiThoai);
    }

    private async Task<PhongCuocGoiDto> CapPhongAsync(Guid cuocGoiId, Guid userId, CancellationToken ct)
    {
        var vao = await phongGoi.TaoThongTinVaoAsync(cuocGoiId, userId, TimeSpan.FromSeconds(options.Value.HanTokenGiay), ct);
        return new PhongCuocGoiDto(vao.Url, vao.Token, vao.HetHanLuc);
    }

    private async Task KiemTraGioiHanGoiAsync(Guid userId, CancellationToken ct)
    {
        var cauHinh = options.Value;
        var tuNgay = UtcNow.AddSeconds(-cauHinh.CuaSoGiay);
        if (await cuocGoiRepository.DLCountBatDauTuAsync(userId, tuNgay, ct) >= cauHinh.GioiHanGoiMoiCuaSo)
        {
            throw new TooManyRequestsException(
                "Bạn gọi quá nhiều lần. Vui lòng thử lại sau ít phút.",
                BizErrorCodes.CallRateLimited,
                cauHinh.CuaSoGiay);
        }
    }

    private static CuocGoiDto ToDto(Guid userId, cuoc_goi c, PhongCuocGoiDto? phong) =>
        new(
            c.Id,
            c.cuoc_tro_chuyen_id,
            c.nguoi_goi_id,
            c.loai.ToString(),
            c.trang_thai.ToString(),
            c.ket_qua?.ToString(),
            c.ngay_tao,
            c.ngay_het_han,
            c.ngay_bat_dau,
            c.ngay_ket_thuc,
            c.nguoi_goi_id == userId,
            phong);
}
