using System.Text.Json;
using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Entities;
using GymBase.Base.Exceptions;
using GymBase.Base.Validation;
using GymBase.BLBiz.BLTruyCap;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.DanhMuc;
using GymBase.ModuleContracts.TepTin;
using Microsoft.Extensions.Logging;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>
/// Người quản lý sửa lộ trình đang chạy. Tên, ghi chú, ảnh bìa, mục tiêu đổi ngay; lịch đổi từ ngày mai (giờ Việt Nam): dòng
/// bị thay được đóng ở hôm nay và dòng mới hiệu lực từ ngày mai, nên hôm nay, quá khứ và check-in đã gửi giữ nguyên. Dòng
/// không đổi nội dung thì giữ nguyên, không đóng.
/// </summary>
public sealed class SuaLoTrinhService(
    ILoTrinhRepository loTrinhs,
    TruyCapService truyCap,
    IDanhMucTraCuu danhMuc,
    IFileLienKet fileLienKet,
    IFileUrlProvider fileUrls,
    LoTrinhThongBaoService thongBao,
    IValidator<LoTrinhSuaDto> validator,
    ICurrentUser currentUser,
    TimeProvider timeProvider,
    ILogger<SuaLoTrinhService> logger)
{
    private const string VuaDuocSua = "Lộ trình vừa được sửa. Hãy mở lại để xem bản mới.";

    /// <summary>Kế hoạch sẽ có hiệu lực từ ngày mai, để nạp form sửa.</summary>
    /// <exception cref="ForbiddenException">Không phải người quản lý lộ trình.</exception>
    /// <exception cref="BusinessRuleException"><see cref="BizErrorCodes.RoadmapClosed"/>.</exception>
    public async Task<LoTrinhBanSuaDto> BLXemBanSuaAsync(Guid id, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var loTrinh = await LayLoTrinhSuaDuocAsync(id, taiKhoanId, cancellationToken);
        var ngayMai = NgayMai();
        var tuTuan = LichNhiemVuCalculator.BLTinhTuan(LoTrinhService.Lich(loTrinh, []), ngayMai);
        var dong = (await loTrinhs.DLFindLichAsync([id], cancellationToken))
            .Where(d => ConSuaDuoc(d, tuTuan))
            .OrderBy(d => d.gio_du_kien)
            .ThenBy(d => d.Id)
            .ToList();

        var buaAn = dong.Where(d => d.loai_nhiem_vu == LoaiNhiemVu.bua_an)
            .Select(d => (Dong: d, ChiTiet: LoTrinhService.Doc<ChiTietBuaAn>(d)))
            .ToList();
        var buoiTap = dong.Where(d => d.loai_nhiem_vu == LoaiNhiemVu.buoi_tap)
            .Select(d => (Dong: d, ChiTiet: LoTrinhService.Doc<ChiTietBuoiTap>(d)))
            .ToList();
        var anhIds = buaAn.Select(b => b.ChiTiet.anh_tep_tin_id)
            .Concat(buoiTap.SelectMany(b => b.ChiTiet.bai_tap).Select(b => b.anh_tep_tin_id))
            .Append(loTrinh.anh_bia_tep_tin_id)
            .OfType<Guid>()
            .Distinct()
            .ToList();
        var urls = await fileUrls.BLLayUrlsAsync(taiKhoanId, anhIds, cancellationToken);
        string? Url(Guid? anhId) => anhId is { } a && urls.TryGetValue(a, out var url) ? url.Url : null;

        return new LoTrinhBanSuaDto(
            loTrinh.ten_lo_trinh,
            loTrinh.muc_tieu_id is { } mucTieuId ? await danhMuc.BLTimMaTheoIdAsync(mucTieuId, cancellationToken) : null,
            loTrinh.mo_ta,
            loTrinh.anh_bia_tep_tin_id,
            Url(loTrinh.anh_bia_tep_tin_id),
            loTrinh.loai_lo_trinh.ToString(),
            loTrinh.ngay_bat_dau,
            LoTrinhService.NgayKetThuc(loTrinh),
            LoTrinhService.SoTuan(loTrinh),
            ngayMai,
            tuTuan,
            buaAn.Select(b => new BuaAnBanSuaDto(
                b.Dong.tieu_de, LoTrinhService.Gio(b.Dong), b.ChiTiet.mo_ta, b.ChiTiet.kcal, b.ChiTiet.anh_tep_tin_id,
                Url(b.ChiTiet.anh_tep_tin_id))).ToList(),
            buoiTap.GroupBy(b => b.Dong.tuan ?? 1)
                .OrderBy(t => t.Key)
                .Select(t => new TuanTapBanSuaDto(t.Key, t
                    .SelectMany(b => b.Dong.cac_thu_trong_tuan.Select(thu => (Thu: thu, b.Dong, b.ChiTiet)))
                    .OrderBy(b => b.Thu)
                    .Select(b => new BuoiTapBanSuaDto(
                        b.Thu,
                        b.Dong.tieu_de,
                        LoTrinhService.Gio(b.Dong),
                        b.ChiTiet.nhom_co,
                        b.ChiTiet.thoi_luong_phut,
                        b.ChiTiet.bai_tap
                            .Select(x => new BaiTapBanSuaDto(
                                x.ten, x.so_set, x.so_lan, x.link, x.anh_tep_tin_id, Url(x.anh_tep_tin_id)))
                            .ToList()))
                    .ToList()))
                .ToList(),
            dong.FirstOrDefault(d => d.loai_nhiem_vu == LoaiNhiemVu.can_nang)?.cac_thu_trong_tuan.Count,
            dong.FirstOrDefault(d => d.loai_nhiem_vu == LoaiNhiemVu.anh_co_the)?.chu_ky_tuan,
            loTrinh.phien_ban);
    }

    /// <summary>
    /// Ghi bản sửa và báo thành viên đang tham gia (tối đa một thông báo mỗi lộ trình mỗi ngày). Không đổi gì thì không ghi
    /// và không báo.
    /// </summary>
    /// <exception cref="ForbiddenException">Không phải người quản lý lộ trình.</exception>
    /// <exception cref="BusinessRuleException">
    /// <see cref="BizErrorCodes.RoadmapClosed"/> hoặc <see cref="BizErrorCodes.RoadmapFieldLocked"/> (cũng khi đổi lịch vào
    /// ngày cuối của lộ trình).
    /// </exception>
    /// <exception cref="ConflictException">Lộ trình đã được sửa sau lúc nạp form, hoặc đang được request khác sửa.</exception>
    public async Task BLSuaLoTrinhAsync(Guid id, LoTrinhSuaDto dto, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var loTrinh = await LayLoTrinhSuaDuocAsync(id, taiKhoanId, cancellationToken);
        if (new[] { dto.ngay_bat_dau, dto.ngay_ket_thuc, dto.so_tuan, dto.loai_lo_trinh, dto.hoc_vien_ids }
            .Any(truong => truong is not null))
        {
            throw new BusinessRuleException(
                "Không sửa được ngày bắt đầu, số tuần, loại và học viên của lộ trình.", BizErrorCodes.RoadmapFieldLocked);
        }

        await validator.ValidateOrThrowAsync(dto, cancellationToken);
        if (dto.phien_ban != loTrinh.phien_ban)
        {
            throw new ConflictException(VuaDuocSua);
        }

        var soTuan = LoTrinhService.SoTuan(loTrinh);
        if (dto.lich_tap.Any(t => t.tuan < 1 || t.tuan > soTuan))
        {
            throw new ValidationFailedException(nameof(LoTrinhSuaDto.lich_tap), "Tuần tập nằm ngoài lộ trình.");
        }

        var mucTieuId = await TimMucTieuAsync(loTrinh, dto.muc_tieu, cancellationToken);

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var homNay = LichNhiemVuCalculator.BLNgayVietNam(now);
        var ngayMai = homNay.AddDays(1);
        var tuTuan = LichNhiemVuCalculator.BLTinhTuan(LoTrinhService.Lich(loTrinh, []), ngayMai);

        // Ghép từng dòng mới với một dòng đang dùng cùng nội dung: ghép được thì giữ nguyên dòng cũ.
        var dongCu = (await loTrinhs.DLFindLichAsync([id], cancellationToken))
            .Where(d => ConSuaDuoc(d, tuTuan))
            .ToList();
        var dongMoi = new List<lich_nhiem_vu>();
        foreach (var dong in LoTrinhService.TaoLich(loTrinh, dto, ngayMai).Where(d => d.tuan is null || d.tuan >= tuTuan))
        {
            var noiDung = NoiDung(dong);
            if (dongCu.FirstOrDefault(d => NoiDung(d) == noiDung) is { } giuNguyen)
            {
                dongCu.Remove(giuNguyen);
            }
            else
            {
                dongMoi.Add(dong);
            }
        }

        // Ngày mai đã ngoài lộ trình thì lịch mới không bao giờ áp dụng: báo rõ thay vì lưu rồi bỏ đó.
        if (ngayMai > LoTrinhService.NgayKetThuc(loTrinh) && (dongCu.Count > 0 || dongMoi.Count > 0))
        {
            throw new BusinessRuleException(
                "Hôm nay là ngày cuối của lộ trình nên không đổi lịch được. Bạn vẫn sửa được tên, ghi chú, ảnh bìa và mục tiêu.",
                BizErrorCodes.RoadmapFieldLocked);
        }

        var ten = dto.ten_lo_trinh.Trim();
        var moTa = LoTrinhService.ChuanHoa(dto.mo_ta);
        if (dongCu.Count == 0 && dongMoi.Count == 0 && ten == loTrinh.ten_lo_trinh && moTa == loTrinh.mo_ta
            && mucTieuId == loTrinh.muc_tieu_id && dto.anh_bia_tep_tin_id == loTrinh.anh_bia_tep_tin_id)
        {
            return;
        }

        var phienBanCu = loTrinh.phien_ban;
        loTrinh.ten_lo_trinh = ten;
        loTrinh.mo_ta = moTa;
        loTrinh.muc_tieu_id = mucTieuId;
        loTrinh.anh_bia_tep_tin_id = dto.anh_bia_tep_tin_id;
        loTrinh.phien_ban = phienBanCu + 1;
        loTrinh.MarkUpdated(currentUser.UserName, now);
        foreach (var dong in dongMoi)
        {
            dong.MarkCreated(currentUser.UserName, now);
        }

        var thanhVien = await loTrinhs.DLFindThanhVienAsync([id], cancellationToken);

        // Ảnh cũ không gỡ: dòng đã đóng và bản chụp của check-in đã gửi còn trỏ tới.
        var doiTuong = new DoiTuongTep(nameof(LoaiDoiTuongTepTin.lo_trinh), id);
        var daGan = await fileLienKet.BLLayTepAsync(doiTuong, LoTrinhService.MucDichAnh, cancellationToken);
        var anhMoi = AnhCua(dongMoi).Append(dto.anh_bia_tep_tin_id).OfType<Guid>().Distinct().Except(daGan).ToList();
        // Gắn trước khi ghi để tệp sai thì lộ trình giữ nguyên.
        // TODO(DB): gắn tệp chưa chung transaction với DLUpdateKeHoachAsync; app tắt giữa hai bước thì tệp đã gắn mà
        //   kế hoạch không dùng, job dọn không đụng tới.
        bool daGhi;
        try
        {
            await fileLienKet.BLGanAsync(
                taiKhoanId, anhMoi, doiTuong.Loai, doiTuong.Id, [LoTrinhService.MucDichAnh], cancellationToken);
            daGhi = await loTrinhs.DLUpdateKeHoachAsync(
                loTrinh, phienBanCu, dongCu.Select(d => d.Id).ToList(), homNay, dongMoi, cancellationToken);
        }
        // Tệp sai thì chưa gắn gì; gỡ lúc đó có thể giật ảnh mà lần sửa khác đang gắn.
        catch (Exception ex) when (ex is not ValidationFailedException)
        {
            await GoAnhVuaGanAsync(doiTuong, anhMoi);
            throw;
        }

        if (!daGhi)
        {
            await GoAnhVuaGanAsync(doiTuong, anhMoi);
        }

        if (!daGhi)
        {
            // Phân biệt lộ trình vừa bị đóng với vừa được sửa ở máy khác.
            await LayLoTrinhSuaDuocAsync(id, taiKhoanId, cancellationToken);
            throw new ConflictException(VuaDuocSua);
        }

        await thongBao.BLBaoSuaAsync(loTrinh, thanhVien, homNay);
    }

    // Chỉ gỡ ảnh lần sửa này vừa gắn, trừ ảnh dữ liệu đã ghi đang trỏ tới: lần sửa khác có thể dùng chung tệp, hoặc lần ghi
    // này đã commit rồi mới báo lỗi. Dọn lỗi thì chỉ ghi log để không che lỗi gốc; ảnh còn gắn thì không ai xóa nhầm.
    private async Task GoAnhVuaGanAsync(DoiTuongTep doiTuong, IReadOnlyCollection<Guid> vuaGan)
    {
        if (vuaGan.Count == 0)
        {
            return;
        }

        try
        {
            var loTrinh = await loTrinhs.DLGetByIdAsync(doiTuong.Id, CancellationToken.None);
            var dangDung = AnhCua(await loTrinhs.DLFindLichAsync([doiTuong.Id], CancellationToken.None))
                .Append(loTrinh?.anh_bia_tep_tin_id)
                .ToHashSet();
            await fileLienKet.BLGoTepAsync(
                doiTuong, vuaGan.Where(a => !dangDung.Contains(a)).ToList(), CancellationToken.None);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Không gỡ được ảnh của lần sửa hỏng ở lộ trình {LoTrinhId}.", doiTuong.Id);
        }
    }

    private async Task<lo_trinh> LayLoTrinhSuaDuocAsync(Guid id, Guid taiKhoanId, CancellationToken cancellationToken)
    {
        var loTrinh = await loTrinhs.DLGetByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lộ trình.");
        truyCap.BLKiemTraNguoiQuanLy(loTrinh, taiKhoanId, "Chỉ người quản lý lộ trình sửa được.");
        return loTrinh.trang_thai == TrangThaiLoTrinh.dang_hoat_dong
            ? loTrinh
            : throw new BusinessRuleException("Lộ trình đã đóng nên không sửa được.", BizErrorCodes.RoadmapClosed);
    }

    // Mục tiêu đang dùng được giữ lại kể cả khi danh mục đã ẩn nó.
    private async Task<Guid?> TimMucTieuAsync(lo_trinh loTrinh, string ma, CancellationToken cancellationToken)
    {
        if (loTrinh.muc_tieu_id is { } cu && await danhMuc.BLTimMaTheoIdAsync(cu, cancellationToken) == ma)
        {
            return cu;
        }

        return await danhMuc.BLTimIdDangDungAsync(LoTrinhService.MucTieuTapLuyen, ma, cancellationToken)
            ?? throw new ValidationFailedException(
                nameof(LoTrinhSuaDto.muc_tieu), "Mã mục tiêu không hợp lệ.", BizErrorCodes.CategoryInvalid);
    }

    // Dòng còn dùng từ ngày mai và sửa được: chưa đóng, và không thuộc tuần đã qua.
    private static bool ConSuaDuoc(lich_nhiem_vu dong, int tuTuan) =>
        dong.hieu_luc_den is null && (dong.tuan is null || dong.tuan >= tuTuan);

    // Id bài tập được cấp mới mỗi lần dựng dòng nên không tính vào nội dung.
    private static string NoiDung(lich_nhiem_vu dong)
    {
        var chiTiet = dong.loai_nhiem_vu switch
        {
            LoaiNhiemVu.bua_an => JsonSerializer.Serialize(LoTrinhService.Doc<ChiTietBuaAn>(dong)),
            LoaiNhiemVu.buoi_tap => JsonSerializer.Serialize(BoIdBaiTap(LoTrinhService.Doc<ChiTietBuoiTap>(dong))),
            _ => string.Empty,
        };
        return JsonSerializer.Serialize(new object?[]
        {
            dong.loai_nhiem_vu.ToString(), dong.tieu_de, dong.gio_du_kien, dong.cac_thu_trong_tuan, dong.tuan,
            dong.chu_ky_tuan, chiTiet,
        });
    }

    private static ChiTietBuoiTap BoIdBaiTap(ChiTietBuoiTap buoi) =>
        buoi with { bai_tap = buoi.bai_tap.Select(b => b with { id = Guid.Empty }).ToList() };

    private static IEnumerable<Guid?> AnhCua(IEnumerable<lich_nhiem_vu> cacDong) =>
        cacDong.SelectMany(d => d.loai_nhiem_vu switch
        {
            LoaiNhiemVu.bua_an => [LoTrinhService.Doc<ChiTietBuaAn>(d).anh_tep_tin_id],
            LoaiNhiemVu.buoi_tap => LoTrinhService.Doc<ChiTietBuoiTap>(d).bai_tap.Select(b => b.anh_tep_tin_id),
            _ => [],
        });

    private DateOnly NgayMai() => LichNhiemVuCalculator.BLNgayVietNam(timeProvider.GetUtcNow().UtcDateTime).AddDays(1);

    private Guid TaiKhoanIdHienTai() => currentUser.UserId ?? throw new UnauthorizedException();
}
