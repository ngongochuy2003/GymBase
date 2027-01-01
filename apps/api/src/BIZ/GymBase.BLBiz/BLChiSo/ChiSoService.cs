using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using GymBase.Base.Validation;
using GymBase.BLBiz.BLLoTrinh;
using GymBase.BLBiz.BLTruyCap;
using GymBase.DLBiz.Contract.DLChiSoCoThe;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BLChiSo;

/// <summary>
/// Học viên ghi cân nặng và ảnh cơ thể thẳng vào tiến độ, không qua PT duyệt và không báo PT; chọn ai xem được từng ảnh.
/// </summary>
public sealed class ChiSoService(
    IChiSoCoTheRepository chiSos,
    ILoTrinhRepository loTrinhs,
    TruyCapService truyCap,
    IFileLienKet fileLienKet,
    IFileUrlProvider fileUrls,
    IValidator<ChiSoGhiDto> validator,
    IValidator<ChiSoCheDoXemDto> cheDoXemValidator,
    IGiaoDich giaoDich,
    ICurrentUser currentUser,
    TimeProvider timeProvider)
{
    /// <summary>Mục đích upload của ảnh cân nặng và ảnh cơ thể.</summary>
    internal const string MucDichAnh = "progress";

    /// <summary>Đặt ở <c>ghi_chu</c> của dòng hồ sơ do việc ghi cân nặng trong lộ trình tạo ra, để sửa đúng dòng đó.</summary>
    internal const string DauHieuHoSoTuLoTrinh = "lo_trinh";

    /// <summary>Dữ liệu của màn ghi cho một nhiệm vụ đến hạn hôm nay của người gọi.</summary>
    /// <exception cref="ForbiddenException">Người gọi không đang tham gia lộ trình.</exception>
    /// <exception cref="BusinessRuleException">
    /// <see cref="BizErrorCodes.CheckInOutOfWindow"/> hoặc <see cref="BizErrorCodes.RoadmapClosed"/>.
    /// </exception>
    public async Task<NhiemVuChiSoDto> BLXemNhiemVuChiSoAsync(
        Guid loTrinhId, Guid lichNhiemVuId, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var viec = await LayViecHomNayAsync(loTrinhId, lichNhiemVuId, taiKhoanId, cancellationToken);
        var lanTruoc = viec.DaGhi
            .Where(c => LichNhiemVuCalculator.BLNgayVietNam(c.ngay_do) < viec.HomNay
                && viec.DongCungLoai.Contains(c.lich_nhiem_vu_id!.Value))
            .MaxBy(c => c.ngay_do);
        return new NhiemVuChiSoDto(
            viec.Dong.Id,
            viec.Dong.loai_nhiem_vu.ToString(),
            viec.Dong.tieu_de,
            viec.LoTrinh.ten_lo_trinh,
            LichNhiemVuCalculator.BLTinhTuan(viec.Lich, viec.HomNay),
            await DtoAsync(viec, viec.HomNayDaGhi, taiKhoanId, cancellationToken),
            await DtoAsync(viec, lanTruoc, taiKhoanId, cancellationToken),
            CanNangMucTieuDto.Tu(viec.ThanhVien),
            viec.LoTrinh.pt_id is null);
    }

    /// <summary>Ghi số đo của hôm nay cho một nhiệm vụ đến hạn; đã ghi trong ngày thì sửa bản đó.</summary>
    /// <exception cref="ForbiddenException">Người gọi không đang tham gia lộ trình.</exception>
    /// <exception cref="BusinessRuleException">
    /// <see cref="BizErrorCodes.CheckInOutOfWindow"/> hoặc <see cref="BizErrorCodes.RoadmapClosed"/>.
    /// </exception>
    public Task<ChiSoDaLuuDto> BLGhiChiSoAsync(
        Guid loTrinhId, Guid lichNhiemVuId, ChiSoGhiDto dto, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        // Bấm lưu nhiều lần: lần sau phải thấy bản vừa ghi của hôm nay để sửa bản đó, không thêm dòng.
        return giaoDich.ExecuteKhoaTaiKhoanAsync(
            [taiKhoanId], ct => GhiChiSoAsync(taiKhoanId, loTrinhId, lichNhiemVuId, dto, ct), cancellationToken);
    }

    private async Task<ChiSoDaLuuDto> GhiChiSoAsync(
        Guid taiKhoanId, Guid loTrinhId, Guid lichNhiemVuId, ChiSoGhiDto dto, CancellationToken cancellationToken)
    {
        var viec = await LayViecHomNayAsync(loTrinhId, lichNhiemVuId, taiKhoanId, cancellationToken);
        await validator.ValidateOrThrowAsync(dto, cancellationToken);

        var laCanNang = viec.Dong.loai_nhiem_vu == LoaiNhiemVu.can_nang;
        if (laCanNang && dto.can_nang_kg is null)
        {
            throw new ValidationFailedException(nameof(ChiSoGhiDto.can_nang_kg), "Nhập cân nặng.");
        }

        if (!laCanNang && dto.anh_tep_tin_id is null)
        {
            throw new ValidationFailedException(nameof(ChiSoGhiDto.anh_tep_tin_id), "Chọn một ảnh cơ thể.");
        }

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var cu = viec.HomNayDaGhi;
        var chiSo = cu ?? new chi_so_co_the
        {
            hoc_vien_id = taiKhoanId,
            lo_trinh_thanh_vien_id = viec.ThanhVien.Id,
            lich_nhiem_vu_id = viec.Dong.Id,
            nguoi_nhap_id = taiKhoanId,
            ngay_tao = now,
        };
        var doiTuong = DoiTuongTep(chiSo.Id);
        List<Guid> anhIds = dto.anh_tep_tin_id is { } anh ? [anh] : [];

        var anhCu = cu is null
            ? []
            : await fileLienKet.BLLayTepAsync(doiTuong, MucDichAnh, cancellationToken);
        // Ẩn bản đang cho PT xem trước khi đổi ảnh: ảnh mới không được hiện theo chế độ cũ, kể cả khi lưu lỗi giữa chừng.
        if (cu is { che_do_xem_anh: CheDoXemAnh.cho_pt })
        {
            cu.che_do_xem_anh = CheDoXemAnh.rieng_tu;
            await chiSos.DLUpdateAsync(cu, cancellationToken);
        }

        // Gỡ ảnh cũ, gắn ảnh mới rồi mới lưu chế độ mới: chế độ chọn cho ảnh mới không bao giờ áp lên ảnh cũ. Gắn trước khi
        // lưu cũng để tệp sai thì không có bản ghi dở.
        try
        {
            await fileLienKet.BLGoAsync(doiTuong, MucDichAnh, anhIds, cancellationToken);
            await fileLienKet.BLGanLaiAsync(
                taiKhoanId, anhIds, doiTuong.Loai, doiTuong.Id, [MucDichAnh], doiTuong, cancellationToken);
        }
        catch
        {
            // Trả lại ảnh đang có của bản ghi.
            await fileLienKet.BLGoAsync(doiTuong, MucDichAnh, anhCu, CancellationToken.None);
            await fileLienKet.BLGanLaiAsync(
                taiKhoanId, anhCu, doiTuong.Loai, doiTuong.Id, [MucDichAnh], doiTuong, CancellationToken.None);
            throw;
        }

        chiSo.ngay_do = now;
        chiSo.can_nang_kg = laCanNang ? Math.Round(dto.can_nang_kg!.Value, 2) : null;
        chiSo.ghi_chu = string.IsNullOrWhiteSpace(dto.ghi_chu) ? null : dto.ghi_chu.Trim();
        // Ảnh cân nặng và ảnh cơ thể đều chọn được người xem; không chọn thì riêng tư.
        chiSo.che_do_xem_anh = dto.che_do_xem_anh == nameof(CheDoXemAnh.cho_pt)
            ? CheDoXemAnh.cho_pt
            : CheDoXemAnh.rieng_tu;

        // Cân nặng: số đo của lộ trình và dòng hồ sơ đi kèm ghi chung một transaction ở DL.
        if (laCanNang)
        {
            var (hoSo, hoSoLaMoi) = await DongHoSoTuCanNangAsync(chiSo, now, cancellationToken);
            try
            {
                await chiSos.DLSaveCanNangLoTrinhAsync(chiSo, cu is null, hoSo, hoSoLaMoi, cancellationToken);
            }
            catch when (cu is null)
            {
                // Tệp còn gắn vào dòng không tồn tại thì gửi lại bị từ chối.
                await fileLienKet.BLGoAsync(doiTuong, MucDichAnh, [], CancellationToken.None);
                throw;
            }

            return new ChiSoDaLuuDto(chiSo.Id);
        }

        if (cu is not null)
        {
            await chiSos.DLUpdateAsync(chiSo, cancellationToken);
            return new ChiSoDaLuuDto(chiSo.Id);
        }

        try
        {
            await chiSos.DLInsertAsync(chiSo, cancellationToken);
        }
        catch
        {
            // Tệp còn gắn vào dòng không tồn tại thì gửi lại bị từ chối.
            await fileLienKet.BLGoAsync(doiTuong, MucDichAnh, [], CancellationToken.None);
            throw;
        }

        return new ChiSoDaLuuDto(chiSo.Id);
    }

    /// <summary>
    /// Cân nặng ghi trong lộ trình cũng là cân nặng mới nhất của hồ sơ. Hồ sơ lưu theo dòng không gắn lộ trình. Mỗi ngày chỉ có
    /// một dòng do lộ trình tạo (nhận ra bằng <see cref="DauHieuHoSoTuLoTrinh"/>): ghi lại trong ngày thì sửa đúng dòng đó và
    /// chỉ đổi cân nặng; chưa có thì thêm dòng chép chiều cao và tỷ lệ mỡ từ dòng mới nhất. Dòng không mang ảnh hay ghi chú
    /// riêng. Cân nặng không đổi so với dòng sẽ ghi thì không có gì để lưu (trả null).
    /// </summary>
    private async Task<(chi_so_co_the? HoSo, bool LaMoi)> DongHoSoTuCanNangAsync(
        chi_so_co_the daGhi, DateTime now, CancellationToken cancellationToken)
    {
        var canNang = daGhi.can_nang_kg!.Value;
        var homNay = await chiSos.DLFindHoSoTuLoTrinhAsync(daGhi.hoc_vien_id, NgayDo(now), DauHieuHoSoTuLoTrinh, cancellationToken);
        if (homNay is not null)
        {
            if (homNay.can_nang_kg == canNang)
            {
                return (null, false);
            }

            homNay.can_nang_kg = canNang;
            return (homNay, false);
        }

        var moiNhat = await chiSos.DLFindMoiNhatAsync(daGhi.hoc_vien_id, cancellationToken);
        if (moiNhat?.can_nang_kg == canNang)
        {
            return (null, false);
        }

        return (new chi_so_co_the
        {
            hoc_vien_id = daGhi.hoc_vien_id,
            nguoi_nhap_id = daGhi.hoc_vien_id,
            ngay_do = NgayDo(now),
            can_nang_kg = canNang,
            chieu_cao_cm = moiNhat?.chieu_cao_cm,
            ty_le_mo_pct = moiNhat?.ty_le_mo_pct,
            ghi_chu = DauHieuHoSoTuLoTrinh,
            ngay_tao = now,
        }, true);
    }

    /// <summary>Ngày của số đo hồ sơ là ngày Việt Nam: ghi từ 0h tới 7h sáng vẫn là hôm nay, không phải hôm qua theo UTC.</summary>
    internal static DateTime NgayDo(DateTime utc) =>
        LichNhiemVuCalculator.BLNgayVietNam(utc).ToDateTime(TimeOnly.MinValue, DateTimeKind.Utc);

    /// <summary>
    /// Đổi ai xem được ảnh của một lần ghi đã lưu, được cả khi lộ trình đã đóng. Có hiệu lực từ lần xin URL kế tiếp.
    /// </summary>
    /// <exception cref="NotFoundException">Không có số đo đó của người gọi, hoặc không phải ảnh cơ thể.</exception>
    public async Task BLDoiCheDoXemAsync(Guid id, ChiSoCheDoXemDto dto, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var chiSo = (await chiSos.DLFindByIdsAsync([id], cancellationToken)).FirstOrDefault();
        // Số đo của người khác hoặc số đo ngoài lộ trình (hồ sơ) trả như không có, để không lộ sự tồn tại.
        if (chiSo is null || chiSo.hoc_vien_id != taiKhoanId || chiSo.lo_trinh_thanh_vien_id is null)
        {
            throw new NotFoundException("Không tìm thấy ảnh.");
        }

        await cheDoXemValidator.ValidateOrThrowAsync(dto, cancellationToken);
        chiSo.che_do_xem_anh = Enum.Parse<CheDoXemAnh>(dto.che_do_xem_anh);
        await chiSos.DLUpdateAsync(chiSo, cancellationToken);
    }

    private async Task<ViecHomNay> LayViecHomNayAsync(
        Guid loTrinhId, Guid lichNhiemVuId, Guid taiKhoanId, CancellationToken cancellationToken)
    {
        var loTrinh = await loTrinhs.DLGetByIdAsync(loTrinhId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lộ trình.");
        var thanhVien = truyCap.BLKiemTraDangThamGia(
            loTrinh, await loTrinhs.DLFindThanhVienAsync([loTrinhId], cancellationToken), taiKhoanId);
        var cacDong = await loTrinhs.DLFindLichAsync([loTrinhId], cancellationToken);
        var dong = cacDong.FirstOrDefault(d => d.Id == lichNhiemVuId
                && d.loai_nhiem_vu is LoaiNhiemVu.can_nang or LoaiNhiemVu.anh_co_the)
            ?? throw new NotFoundException("Không tìm thấy nhiệm vụ cần ghi.");

        var bayGio = timeProvider.GetUtcNow();
        var homNay = LichNhiemVuCalculator.BLNgayVietNam(bayGio.UtcDateTime);
        // Mọi số đo từ lúc lộ trình bắt đầu, lấy dư một ngày mỗi đầu vì lưu mốc UTC.
        var daGhi = await chiSos.DLFindByThanhVienAsync(
            [thanhVien.Id],
            loTrinh.ngay_bat_dau.AddDays(-1).ToDateTime(TimeOnly.MinValue),
            homNay.AddDays(2).ToDateTime(TimeOnly.MinValue),
            cancellationToken);
        var lich = LoTrinhService.Lich(loTrinh, cacDong);
        var hoatDong = new HoatDongThanhVien(
            thanhVien.ngay_bat_dau ?? DateTime.MaxValue.AddDays(-1), thanhVien.ngay_ket_thuc, [], daGhi);
        var nhiemVu = LichNhiemVuCalculator.BLTinhNhiemVu(lich, hoatDong, homNay, bayGio)
                .FirstOrDefault(n => n.dong_lich.Id == dong.Id)
            ?? throw new BusinessRuleException("Hôm nay không phải ngày đến hạn.", BizErrorCodes.CheckInOutOfWindow);

        var cungLoai = cacDong.Where(d => d.loai_nhiem_vu == dong.loai_nhiem_vu).Select(d => d.Id).ToHashSet();
        return new ViecHomNay(loTrinh, thanhVien, dong, lich, homNay, daGhi, nhiemVu.ghi_nhan, cungLoai);
    }

    private async Task<ChiSoDto?> DtoAsync(
        ViecHomNay viec, chi_so_co_the? chiSo, Guid taiKhoanId, CancellationToken cancellationToken)
    {
        if (chiSo is null)
        {
            return null;
        }

        var tepIds = await fileLienKet.BLLayTepAsync(DoiTuongTep(chiSo.Id), MucDichAnh, cancellationToken);
        var urls = await fileUrls.BLLayUrlsAsync(taiKhoanId, tepIds, cancellationToken);
        var anh = tepIds.Where(urls.ContainsKey).Select(a => new ChiSoAnhDto(a, urls[a].Url)).FirstOrDefault();
        return new ChiSoDto(
            chiSo.Id,
            DateTime.SpecifyKind(chiSo.ngay_do, DateTimeKind.Utc),
            LichNhiemVuCalculator.BLTinhTuan(viec.Lich, LichNhiemVuCalculator.BLNgayVietNam(chiSo.ngay_do)),
            chiSo.can_nang_kg,
            chiSo.ghi_chu,
            anh,
            chiSo.che_do_xem_anh.ToString());
    }

    private Guid TaiKhoanIdHienTai() => currentUser.UserId ?? throw new UnauthorizedException();

    private static DoiTuongTep DoiTuongTep(Guid chiSoId) => new(nameof(LoaiDoiTuongTepTin.chi_so_co_the), chiSoId);

    private sealed record ViecHomNay(
        lo_trinh LoTrinh,
        lo_trinh_thanh_vien ThanhVien,
        lich_nhiem_vu Dong,
        LichLoTrinh Lich,
        DateOnly HomNay,
        IReadOnlyList<chi_so_co_the> DaGhi,
        chi_so_co_the? HomNayDaGhi,
        IReadOnlySet<Guid> DongCungLoai);
}
