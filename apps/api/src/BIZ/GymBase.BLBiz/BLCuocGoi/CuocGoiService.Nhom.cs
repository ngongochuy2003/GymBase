using GymBase.Base.Exceptions;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.Realtime;
using Microsoft.Extensions.Logging;

namespace GymBase.BLBiz.BLCuocGoi;

/// <summary>
/// Cuộc gọi nhóm (docs/architecture/nhan-tin-goi-dien.md, mục 1.8 và 2.10). Mỗi Nhóm chat có tối đa một cuộc gọi sống (cùng unique
/// index với chat 1-1); ai bấm gọi sau thì vào luôn cuộc đó. Chỉ người được đổ chuông (không tắt chuông nhóm, không đang ở cuộc gọi
/// khác) có dòng thành viên lúc bắt đầu; người tắt chuông hay vào muộn có dòng khi bấm Tham gia (<c>DLThamGiaAsync</c>). Chuông dừng
/// khi có người nghe (cuộc gọi sang <c>dang_goi</c>), người chưa nghe thành <c>nho</c> nhưng vẫn Tham gia được; ai tắt máy thì rời
/// cuộc gọi, cuộc gọi kết thúc khi không còn ai ở trong. Mọi thay đổi người vào, ra khóa dòng hội thoại trước nên số người tối
/// đa và việc "người cuối rời thì kết thúc" không bị đua.
/// </summary>
public sealed partial class CuocGoiService
{
    /// <summary>Trạng thái hiện tại của cuộc gọi đang diễn ra trong một hội thoại (người dùng chưa có mã cuộc gọi). Null là không có.</summary>
    public async Task<CuocGoiDto?> BLXemDangDienRaAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken)
    {
        var userId = TaiKhoanIdHienTai();
        if (await cuocTroChuyenRepository.DLFindThanhVienAsync(cuocTroChuyenId, userId, cancellationToken) is null)
        {
            throw new ForbiddenException("Bạn không thuộc cuộc trò chuyện này.");
        }

        var cuocGoi = await cuocGoiRepository.DLFindSongAsync(cuocTroChuyenId, cancellationToken);
        return cuocGoi is null ? null : ToDto(userId, cuocGoi, null);
    }

    /// <summary>
    /// Việc của worker và đối chiếu: người này mất kết nối quá hạn. Cuộc gọi 1-1 kết thúc; cuộc gọi nhóm thì chỉ người đó rời, cuộc
    /// gọi kết thúc khi không còn ai. True là đã xử lý (cuộc gọi đã kết thúc hoặc người đó đã rời).
    /// </summary>
    public async Task<bool> BLXuLyMatKetNoiAsync(Guid cuocGoiId, Guid taiKhoanId, CancellationToken cancellationToken)
    {
        var cuocGoi = await cuocGoiRepository.DLGetByIdAsync(cuocGoiId, cancellationToken);
        if (cuocGoi is null or { trang_thai: TrangThaiCuocGoi.ket_thuc })
        {
            return false;
        }

        var hoiThoai = await cuocTroChuyenRepository.DLGetByIdAsync(cuocGoi.cuoc_tro_chuyen_id, cancellationToken);
        return hoiThoai is { loai_cuoc_tro_chuyen: LoaiCuocTroChuyen.nhom }
            ? await RoiKhoiCuocNhomAsync(cuocGoi, taiKhoanId, cancellationToken)
            : await BLKetThucHeThongAsync(cuocGoiId, KetQuaCuocGoi.hoan_thanh, cancellationToken);
    }

    public async Task BLDuoiKhiRoiNhomAsync(Guid cuocTroChuyenId, Guid taiKhoanId, CancellationToken cancellationToken)
    {
        try
        {
            var cuocGoi = await cuocGoiRepository.DLFindSongAsync(cuocTroChuyenId, cancellationToken);
            if (cuocGoi is null)
            {
                return;
            }

            try
            {
                await phongGoi.DuoiKhoiPhongAsync(cuocGoi.Id, taiKhoanId, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
            {
                logger.LogWarning(ex, "Không đuổi được tài khoản {TaiKhoanId} khỏi phòng gọi {CuocGoiId}.", taiKhoanId, cuocGoi.Id);
            }

            if (!await RoiKhoiCuocNhomAsync(cuocGoi, taiKhoanId, cancellationToken))
            {
                return;
            }

            // Người vừa bị loại có thể đang đổ chuông (kể cả máy tắt app): tắt chuông. Cuộc gọi vừa kết thúc vì người này là người cuối
            // thì SauKetThucAsync đã báo trạng thái cuối cho những người còn trong dòng thành viên.
            var hienTai = await cuocGoiRepository.DLGetByIdAsync(cuocGoi.Id, cancellationToken) ?? cuocGoi;
            var dto = new CuocGoiThayDoiDto(hienTai.Id, hienTai.trang_thai.ToString(), hienTai.ket_qua?.ToString());
            await PhatKhongNemAsync(taiKhoanId, SuKienRealtime.CuocGoiThayDoi, dto, cancellationToken);
            await GuiChuongCoGioiHanAsync(
                token => chuongGoi.BLTatChuongAsync(taiKhoanId, hienTai.Id, dto.trang_thai, dto.ket_qua, token),
                "tắt chuông",
                hienTai.Id,
                cancellationToken);
        }
        catch (Exception ex) when (ex is not OperationCanceledException)
        {
            logger.LogError(ex, "Không đuổi được tài khoản {TaiKhoanId} khỏi cuộc gọi của nhóm {CuocTroChuyenId}.", taiKhoanId, cuocTroChuyenId);
        }
    }

    private int NguoiToiDa(LoaiCuocGoi loai) =>
        loai == LoaiCuocGoi.video ? options.Value.NguoiToiDaGoiVideoNhom : options.Value.NguoiToiDaGoiThoaiNhom;

    /// <summary>Gọi lại cùng <c>ma_client</c>: trả lại token nếu cuộc gọi đã xong hoặc người gọi vẫn đang ở trong; ngược lại coi là vào lại.</summary>
    private async Task<bool> VanConODuocAsync(Guid userId, cuoc_goi cuocGoi, CancellationToken ct)
    {
        if (cuocGoi.trang_thai == TrangThaiCuocGoi.ket_thuc)
        {
            return true;
        }

        var thanhViens = await cuocGoiRepository.DLGetThanhVienAsync(cuocGoi.Id, ct);
        return thanhViens.Any(tv => tv.tai_khoan_id == userId && tv.trang_thai == TrangThaiThanhVienCuocGoi.da_vao);
    }

    /// <summary>Nhóm của lộ trình đã đóng thì chỉ đọc, không gọi được.</summary>
    private async Task KiemTraNhomConGoiAsync(cuoc_tro_chuyen hoiThoai, CancellationToken ct)
    {
        var loTrinh = hoiThoai.lo_trinh_id is { } id ? await loTrinhRepository.DLGetByIdAsync(id, ct) : null;
        if (loTrinh is not { trang_thai: TrangThaiLoTrinh.dang_hoat_dong })
        {
            throw new BusinessRuleException(
                "Lộ trình đã đóng nên Nhóm chat chỉ còn để đọc.", BizErrorCodes.GroupChatReadOnly);
        }
    }

    /// <summary>
    /// Bắt đầu gọi trong Nhóm chat. Nhóm đang có cuộc gọi thì người này vào luôn cuộc đó (cuộc gọi cũ hết hạn đổ chuông mà worker chưa
    /// đóng thì đóng thành nhỡ rồi gọi mới). Chưa có thì tạo cuộc gọi và đổ chuông mọi người trừ người tắt chuông nhóm và người đang
    /// ở cuộc gọi khác.
    /// </summary>
    private async Task<CuocGoiDto> BatDauNhomAsync(
        Guid userId,
        BatDauCuocGoiDto dto,
        LoaiCuocGoi loai,
        cuoc_tro_chuyen hoiThoai,
        IReadOnlyList<thanh_vien_cuoc_tro_chuyen> thanhVienNhom,
        CancellationToken cancellationToken)
    {
        await KiemTraNhomConGoiAsync(hoiThoai, cancellationToken);
        await KiemTraGioiHanGoiAsync(userId, cancellationToken);

        var now = UtcNow;
        var cauHinh = options.Value;
        var dongChats = new List<tin_nhan>();
        var daDongQuaHan = new List<cuoc_goi>();
        var daDoiSangDangGoi = false;
        var moiDoChuong = false;
        cuoc_goi ketQua;
        try
        {
            ketQua = await giaoDich.ExecuteAsync(
                async ct =>
                {
                    await cuocTroChuyenRepository.DLCapSoThuTuAsync(hoiThoai.Id, 0, ct);

                    if (await cuocGoiRepository.DLFindByClientKeyAsync(userId, dto.ma_client, ct) is { trang_thai: TrangThaiCuocGoi.ket_thuc } trung)
                    {
                        return trung;
                    }

                    var dangSong = await cuocGoiRepository.DLFindSongAsync(hoiThoai.Id, ct);
                    if (dangSong is { trang_thai: TrangThaiCuocGoi.do_chuong } quaHan && quaHan.ngay_het_han <= now)
                    {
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
                        var (hienTai, doiSang) = await ThamGiaTrongGiaoDichAsync(userId, dangSong.Id, null, now, ct);
                        daDoiSangDangGoi = doiSang;
                        return hienTai;
                    }

                    if (await cuocGoiRepository.DLExistsDangBanAsync(userId, ct))
                    {
                        throw new ConflictException("Bạn đang có cuộc gọi khác.", BizErrorCodes.CallBusy);
                    }

                    var moi = new cuoc_goi
                    {
                        Id = Guid.CreateVersion7(),
                        cuoc_tro_chuyen_id = hoiThoai.Id,
                        nguoi_goi_id = userId,
                        ma_client = dto.ma_client,
                        loai = loai,
                        trang_thai = TrangThaiCuocGoi.do_chuong,
                        ngay_tao = now,
                        ngay_het_han = now.AddSeconds(cauHinh.HanDoChuongGiay),
                    };
                    await cuocGoiRepository.DLInsertAsync(moi, ct);

                    var nguoiKhac = thanhVienNhom.Where(tv => tv.tai_khoan_id != userId).ToList();
                    var dangNoi = await cuocGoiRepository.DLGetDangNoiAsync([.. nguoiKhac.Select(tv => tv.tai_khoan_id)], ct);
                    // TODO(CALL): người đang ở cuộc gọi khác hoặc tắt chuông nhóm chỉ nên thấy một thông báo thường "nhóm đang gọi" (mục 3 của tài liệu thiết kế); hiện không báo gì, họ thấy cuộc gọi qua GET cuoc-goi/dang-dien-ra.
                    List<cuoc_goi_thanh_vien> dong =
                    [
                        new() { cuoc_goi_id = moi.Id, tai_khoan_id = userId, trang_thai = TrangThaiThanhVienCuocGoi.da_vao, ngay_vao = now },
                        .. nguoiKhac
                            .Where(tv => !tv.tat_chuong && !dangNoi.Contains(tv.tai_khoan_id))
                            .Select(tv => new cuoc_goi_thanh_vien
                            {
                                cuoc_goi_id = moi.Id,
                                tai_khoan_id = tv.tai_khoan_id,
                                trang_thai = TrangThaiThanhVienCuocGoi.dang_do_chuong,
                            }),
                    ];
                    await cuocGoiRepository.DLThemNhieuThanhVienAsync(dong, ct);

                    moiDoChuong = true;
                    return moi;
                },
                cancellationToken);
        }
        catch (ConflictException ex) when (ex.Code is not (BizErrorCodes.CallBusy or BizErrorCodes.CallStateConflict or BizErrorCodes.CallFull))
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
            try
            {
                await phongGoi.DongPhongAsync(cu.Id, cancellationToken);
            }
            catch (Exception ex) when (ex is not OperationCanceledException || !cancellationToken.IsCancellationRequested)
            {
                logger.LogWarning(ex, "Không đóng được phòng gọi {CuocGoiId}.", cu.Id);
            }
        }

        if (ketQua.trang_thai == TrangThaiCuocGoi.ket_thuc)
        {
            return ToDto(userId, ketQua, null);
        }

        var phong = await CapPhongAsync(ketQua.Id, userId, cancellationToken);
        if (daDoiSangDangGoi)
        {
            await PhatThayDoiAsync(ketQua, cancellationToken);
        }
        else if (moiDoChuong)
        {
            // Giống gọi 1-1: đọc lại trạng thái để không đổ chuông cuộc đã bị hủy trong lúc cấp phòng; dữ liệu đã COMMIT nên không
            // để việc người gọi ngắt kết nối bỏ mất chuông.
            var hienTai = await cuocGoiRepository.DLGetByIdAsync(ketQua.Id, CancellationToken.None);
            if (hienTai is { trang_thai: TrangThaiCuocGoi.do_chuong })
            {
                await PhatDoChuongAsync(userId, hienTai, CancellationToken.None);
            }
        }

        return ToDto(userId, ketQua, phong);
    }

    /// <summary>
    /// Tham gia (nghe, hoặc Tham gia muộn) cuộc gọi nhóm. Mọi thành viên nhóm đều vào được khi cuộc gọi còn diễn ra, kể cả người
    /// tắt chuông hay đã nhỡ; đã ở trong rồi thì chỉ cấp lại token.
    /// </summary>
    private async Task<CuocGoiDto> NgheNhomAsync(
        Guid userId,
        cuoc_goi cuocGoi,
        cuoc_goi_thanh_vien? toi,
        Guid? thietBiId,
        string? maThietBi,
        CancellationToken cancellationToken)
    {
        if (cuocGoi.trang_thai == TrangThaiCuocGoi.ket_thuc)
        {
            throw new ConflictException("Cuộc gọi đã kết thúc.", BizErrorCodes.CallStateConflict);
        }

        if (cuocGoi.trang_thai == TrangThaiCuocGoi.dang_goi
            && toi is { trang_thai: TrangThaiThanhVienCuocGoi.da_vao }
            && thietBiId is not null
            && toi.thiet_bi_id == thietBiId)
        {
            return ToDto(userId, cuocGoi, await CapPhongAsync(cuocGoi.Id, userId, cancellationToken));
        }

        var now = UtcNow;
        var (hienTai, doiSang) = await giaoDich.ExecuteAsync(
            async ct =>
            {
                await cuocTroChuyenRepository.DLCapSoThuTuAsync(cuocGoi.cuoc_tro_chuyen_id, 0, ct);
                return await ThamGiaTrongGiaoDichAsync(userId, cuocGoi.Id, thietBiId, now, ct);
            },
            cancellationToken);

        var phong = await CapPhongAsync(cuocGoi.Id, userId, cancellationToken);
        if (doiSang)
        {
            await PhatThayDoiAsync(hienTai, cancellationToken, maThietBi);
        }

        return ToDto(userId, hienTai, phong);
    }

    /// <summary>
    /// Phần "vào phòng" trong transaction đã khóa dòng hội thoại: kiểm tra số người tối đa, nếu đang đổ chuông thì chuyển sang
    /// <c>dang_goi</c> (người đầu tiên khác người gọi vào) và dừng chuông, rồi đặt người này <c>da_vao</c>. Trả cuộc gọi sau khi
    /// đổi và việc có vừa chuyển sang <c>dang_goi</c> không.
    /// </summary>
    private async Task<(cuoc_goi CuocGoi, bool DoiSangDangGoi)> ThamGiaTrongGiaoDichAsync(
        Guid userId,
        Guid cuocGoiId,
        Guid? thietBiId,
        DateTime now,
        CancellationToken ct)
    {
        var hienTai = await cuocGoiRepository.DLGetByIdAsync(cuocGoiId, ct)
            ?? throw new NotFoundException("Không tìm thấy cuộc gọi.");
        if (hienTai.trang_thai == TrangThaiCuocGoi.ket_thuc)
        {
            throw new ConflictException("Cuộc gọi đã kết thúc.", BizErrorCodes.CallStateConflict);
        }

        var thanhViens = await cuocGoiRepository.DLGetThanhVienAsync(cuocGoiId, ct);
        var daOTrong = thanhViens.Any(tv => tv.tai_khoan_id == userId && tv.trang_thai == TrangThaiThanhVienCuocGoi.da_vao);
        if (!daOTrong && thanhViens.Count(tv => tv.trang_thai == TrangThaiThanhVienCuocGoi.da_vao) >= NguoiToiDa(hienTai.loai))
        {
            throw new ConflictException("Cuộc gọi đã đủ người.", BizErrorCodes.CallFull);
        }

        var doiSang = false;
        if (hienTai.trang_thai == TrangThaiCuocGoi.do_chuong && hienTai.nguoi_goi_id != userId)
        {
            if (!await cuocGoiRepository.DLChuyenDangGoiAsync(cuocGoiId, now, ct))
            {
                throw new ConflictException(
                    "Cuộc gọi đã được xử lý hoặc đã hết hạn đổ chuông.", BizErrorCodes.CallStateConflict);
            }

            doiSang = true;
        }

        try
        {
            await cuocGoiRepository.DLThamGiaAsync(cuocGoiId, userId, thietBiId, now, ct);
        }
        catch (ConflictException ex) when (ex.Code is not (BizErrorCodes.CallBusy or BizErrorCodes.CallStateConflict))
        {
            throw new ConflictException("Bạn đang có cuộc gọi khác.", BizErrorCodes.CallBusy);
        }

        if (doiSang)
        {
            await cuocGoiRepository.DLDungChuongAsync(cuocGoiId, ct);
        }

        return (await cuocGoiRepository.DLGetByIdAsync(cuocGoiId, ct) ?? hienTai, doiSang);
    }

    /// <summary>
    /// Từ chối cuộc gọi nhóm: chỉ người này thôi đổ chuông, cuộc gọi vẫn tiếp tục cho người khác. Chuông đã dừng hoặc cuộc gọi đã
    /// xong thì trả nguyên trạng thái.
    /// </summary>
    private async Task<CuocGoiDto> TuChoiNhomAsync(Guid userId, cuoc_goi cuocGoi, CancellationToken ct)
    {
        if (cuocGoi.trang_thai == TrangThaiCuocGoi.do_chuong)
        {
            // TODO(CALL): máy khác của chính người từ chối vẫn đổ chuông tới hết hạn; cần tin tắt chuông riêng cho người này (app chưa phân biệt được).
            await cuocGoiRepository.DLChuyenThanhVienAsync(
                cuocGoi.Id, userId, TrangThaiThanhVienCuocGoi.dang_do_chuong, TrangThaiThanhVienCuocGoi.tu_choi, UtcNow, ct);
        }

        return ToDto(userId, await cuocGoiRepository.DLGetByIdAsync(cuocGoi.Id, ct) ?? cuocGoi, null);
    }

    /// <summary>
    /// Người này rời cuộc gọi nhóm (tắt máy, mất kết nối quá hạn, bị loại khỏi nhóm). Người cuối cùng rời thì cuộc gọi kết thúc:
    /// <c>hoan_thanh</c>, hoặc <c>huy</c> nếu chưa ai khác nghe. Chạy trong một transaction đã khóa dòng hội thoại nên không đua với
    /// người vừa vào. False là người đó không còn ở trong cuộc gọi.
    /// </summary>
    private async Task<bool> RoiKhoiCuocNhomAsync(cuoc_goi cuocGoi, Guid taiKhoanId, CancellationToken cancellationToken)
    {
        var now = UtcNow;
        var (daRoi, hienTai, dongChat) = await giaoDich.ExecuteAsync(
            async ct =>
            {
                await cuocTroChuyenRepository.DLCapSoThuTuAsync(cuocGoi.cuoc_tro_chuyen_id, 0, ct);
                var dangO = await cuocGoiRepository.DLGetByIdAsync(cuocGoi.Id, ct) ?? cuocGoi;
                if (dangO.trang_thai == TrangThaiCuocGoi.ket_thuc
                    || !await cuocGoiRepository.DLRoiAsync(cuocGoi.Id, taiKhoanId, now, ct))
                {
                    return (false, dangO, (tin_nhan?)null);
                }

                var conLai = (await cuocGoiRepository.DLGetThanhVienAsync(cuocGoi.Id, ct))
                    .Count(tv => tv.trang_thai == TrangThaiThanhVienCuocGoi.da_vao);
                if (conLai > 0)
                {
                    return (true, dangO, null);
                }

                var ketQua = dangO.trang_thai == TrangThaiCuocGoi.do_chuong ? KetQuaCuocGoi.huy : KetQuaCuocGoi.hoan_thanh;
                return (true, dangO, await KetThucTrongGiaoDichAsync(dangO, dangO.trang_thai, ketQua, now, ct));
            },
            cancellationToken);

        if (dongChat is not null)
        {
            await SauKetThucAsync(hienTai, dongChat, cancellationToken);
        }

        return daRoi;
    }
}
