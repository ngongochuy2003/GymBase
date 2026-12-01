using System.Globalization;
using System.Text.Json;
using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Entities;
using GymBase.Base.Exceptions;
using GymBase.Base.Validation;
using GymBase.BLBiz.BLLoTrinh;
using GymBase.BLBiz.BLTruyCap;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLNhatKyHoatDong;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BLCheckIn;

/// <summary>Học viên gửi, sửa check-in bữa ăn và buổi tập; học viên và người quản lý lộ trình xem lại.</summary>
public sealed class CheckInService(
    INhatKyHoatDongRepository nhatKys,
    ILoTrinhRepository loTrinhs,
    NguoiLoTrinhService nguoiLoTrinh,
    TruyCapService truyCap,
    IFileLienKet fileLienKet,
    IFileUrlProvider fileUrls,
    LoTrinhThongBaoService thongBao,
    IValidator<CheckInSuaDto> validator,
    ICurrentUser currentUser,
    TimeProvider timeProvider)
{
    /// <summary>Mục đích upload của ảnh check-in.</summary>
    private const string MucDichAnh = "check_in";

    private const string DaGui = "Bạn đã gửi check-in cho nhiệm vụ này rồi.";
    private const int AnhBuaAnToiDa = 3;
    private const int AnhBuoiTapToiDa = 1;

    /// <summary>
    /// Ghi check-in của hôm nay cho một mục lịch, chỉ khi đang trong khung. Lộ trình tự tạo thì duyệt ngay, lộ trình có PT
    /// thì chờ duyệt và báo PT.
    /// </summary>
    /// <exception cref="ForbiddenException">Người gọi không đang tham gia lộ trình.</exception>
    /// <exception cref="ConflictException">Đã gửi check-in của mục này hôm nay.</exception>
    /// <exception cref="BusinessRuleException">
    /// <see cref="BizErrorCodes.CheckInOutOfWindow"/> hoặc <see cref="BizErrorCodes.RoadmapClosed"/>.
    /// </exception>
    public async Task<CheckInDaLuuDto> BLGuiCheckInAsync(
        Guid loTrinhId, CheckInGuiDto dto, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var loTrinh = await loTrinhs.DLGetByIdAsync(loTrinhId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lộ trình.");
        var thanhVien = await LayThanhVienDangThamGiaAsync(loTrinh, taiKhoanId, cancellationToken);
        await validator.ValidateOrThrowAsync(dto, cancellationToken);

        var cacDong = await loTrinhs.DLFindLichAsync([loTrinhId], cancellationToken);
        var dong = cacDong.FirstOrDefault(d => d.Id == dto.lich_nhiem_vu_id
                && d.loai_nhiem_vu is LoaiNhiemVu.bua_an or LoaiNhiemVu.buoi_tap)
            ?? throw new NotFoundException("Không tìm thấy nhiệm vụ cần check-in.");
        var banChup = ChupKeHoach(dong);
        var (ketQua, baiTapXong, anhIds) = DocNoiDung(dong.loai_nhiem_vu, banChup, dto);

        var bayGio = timeProvider.GetUtcNow();
        var homNay = LichNhiemVuCalculator.BLNgayVietNam(bayGio.UtcDateTime);
        // Kiểm trùng trước khung: gửi lại sau khi khung đóng vẫn phải nhận "đã gửi", không phải "ngoài khung".
        if ((await nhatKys.DLFindByThanhVienAsync([thanhVien.Id], homNay, homNay, cancellationToken))
            .Any(n => n.lich_nhiem_vu_id == dong.Id))
        {
            throw new ConflictException(DaGui);
        }

        var hoatDong = new HoatDongThanhVien(thanhVien.ngay_bat_dau ?? DateTime.MaxValue.AddDays(-1), thanhVien.ngay_ket_thuc, [], []);
        var nhiemVu = LichNhiemVuCalculator.BLTinhNhiemVu(LoTrinhService.Lich(loTrinh, cacDong), hoatDong, homNay, bayGio)
            .FirstOrDefault(n => n.dong_lich.Id == dong.Id);
        if (nhiemVu?.trang_thai != TrangThaiNhiemVuTrongNgay.trong_khung)
        {
            throw new BusinessRuleException("Chưa tới hoặc đã qua khung check-in.", BizErrorCodes.CheckInOutOfWindow);
        }

        var nhatKy = new nhat_ky_hoat_dong
        {
            lo_trinh_thanh_vien_id = thanhVien.Id,
            lich_nhiem_vu_id = dong.Id,
            hoc_vien_id = taiKhoanId,
            phien_ban_ke_hoach = loTrinh.phien_ban,
            loai_hoat_dong = dong.loai_nhiem_vu == LoaiNhiemVu.bua_an ? LoaiHoatDong.an_uong : LoaiHoatDong.tap_luyen,
            ngay_hoat_dong = homNay,
            thoi_gian_thuc_hien = bayGio.UtcDateTime,
            noi_dung = ChuanHoa(dto.ghi_chu),
            chi_tiet = JsonSerializer.Serialize(banChup with { bai_tap_xong_ids = baiTapXong, anh_tep_tin_ids = anhIds }),
            trang_thai = TuTao(loTrinh) ? TrangThaiNhatKy.dat : TrangThaiNhatKy.cho_kiem_tra,
            ket_qua = ketQua,
        };
        nhatKy.MarkCreated(currentUser.UserName, bayGio.UtcDateTime);

        // Lưu trước rồi mới gắn ảnh (khác các đối tượng khác): ràng buộc duy nhất chọn request thắng khi gửi trùng cùng lúc,
        // request thua mà đã gắn thì lúc gỡ sẽ giật mất ảnh của bản thắng.
        // TODO(DB): lưu nhật ký và gắn tệp chưa chung transaction; app tắt giữa hai bước thì check-in thiếu ảnh.
        try
        {
            await nhatKys.DLInsertAsync(nhatKy, cancellationToken);
        }
        catch (ConflictException)
        {
            throw new ConflictException(DaGui);
        }

        var doiTuong = DoiTuongTep(nhatKy.Id);
        try
        {
            await fileLienKet.BLGanAsync(taiKhoanId, anhIds, doiTuong.Loai, doiTuong.Id, [MucDichAnh], cancellationToken);
        }
        catch
        {
            // Tệp sai thì không để lại check-in dở.
            await nhatKys.DLDeleteAsync(nhatKy.Id, CancellationToken.None);
            throw;
        }

        if (!TuTao(loTrinh))
        {
            await thongBao.BLBaoCheckInAsync(loTrinh, nhatKy, banChup.tieu_de);
        }

        return new CheckInDaLuuDto(nhatKy.Id, nhatKy.trang_thai.ToString());
    }

    /// <summary>
    /// Sửa kết quả, ghi chú, ảnh và bài đã tick; không theo khung giờ. Bản chụp kế hoạch giữ nguyên, phiên bản tăng một.
    /// Lộ trình có PT thì về chờ duyệt.
    /// </summary>
    /// <exception cref="ForbiddenException">Không phải check-in của người gọi, hoặc đã thôi tham gia.</exception>
    /// <exception cref="BusinessRuleException">
    /// <see cref="BizErrorCodes.CheckInApproved"/> hoặc <see cref="BizErrorCodes.RoadmapClosed"/>.
    /// </exception>
    /// <exception cref="ConcurrencyException">Check-in vừa được sửa hoặc đánh giá.</exception>
    public async Task<CheckInDaLuuDto> BLSuaCheckInAsync(Guid id, CheckInSuaDto dto, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var (nhatKy, loTrinh) = await LayCheckInAsync(id, cancellationToken);
        if (nhatKy.hoc_vien_id != taiKhoanId)
        {
            throw new ForbiddenException("Chỉ người gửi sửa được check-in.");
        }

        await LayThanhVienDangThamGiaAsync(loTrinh, taiKhoanId, cancellationToken);
        if (DaDuyet(nhatKy) && !TuTao(loTrinh))
        {
            throw new BusinessRuleException("Check-in đã duyệt nên không sửa được.", BizErrorCodes.CheckInApproved);
        }

        await validator.ValidateOrThrowAsync(dto, cancellationToken);
        var cu = Doc(nhatKy);
        var loai = Loai(nhatKy);
        var (ketQua, baiTapXong, anhIds) = DocNoiDung(loai, cu, dto);

        var moi = cu with { bai_tap_xong_ids = baiTapXong, anh_tep_tin_ids = anhIds };
        // Giữ bản đã đọc nguyên vẹn làm điều kiện ghi.
        var sau = (await nhatKys.DLFindByIdsAsync([id], cancellationToken)).Single();
        sau.ket_qua = ketQua;
        sau.noi_dung = ChuanHoa(dto.ghi_chu);
        sau.chi_tiet = JsonSerializer.Serialize(moi);
        sau.trang_thai = TuTao(loTrinh) ? TrangThaiNhatKy.dat : TrangThaiNhatKy.cho_kiem_tra;
        sau.phien_ban = nhatKy.phien_ban + 1;
        var now = timeProvider.GetUtcNow().UtcDateTime;
        sau.MarkUpdated(currentUser.UserName, now);
        var lichSu = new lich_su_chinh_sua
        {
            loai_doi_tuong = LoaiDoiTuongLichSu.nhat_ky_hoat_dong,
            doi_tuong_id = nhatKy.Id,
            hanh_dong = HanhDongLichSu.cap_nhat,
            nguoi_thuc_hien_id = taiKhoanId,
            du_lieu_truoc = DuLieuLichSu(nhatKy, cu),
            du_lieu_sau = DuLieuLichSu(sau, moi),
            ngay_thuc_hien = now,
        };

        var doiTuong = DoiTuongTep(nhatKy.Id);
        await fileLienKet.BLGanLaiAsync(
            taiKhoanId, anhIds, doiTuong.Loai, doiTuong.Id, [MucDichAnh], doiTuong, cancellationToken);
        var daGhi = false;
        try
        {
            daGhi = await nhatKys.DLUpdateAsync(sau, nhatKy, lichSu, cancellationToken);
        }
        finally
        {
            // Giữ đúng ảnh của bản đang nằm trong database: của lần sửa này, hoặc của request đã ghi trước. Ảnh còn lại gỡ ra.
            var giuLai = daGhi
                ? anhIds
                : Doc((await nhatKys.DLFindByIdsAsync([id], CancellationToken.None)).Single()).anh_tep_tin_ids;
            await fileLienKet.BLGoAsync(doiTuong, MucDichAnh, giuLai, CancellationToken.None);
        }

        return daGhi
            ? new CheckInDaLuuDto(sau.Id, sau.trang_thai.ToString())
            : throw new ConcurrencyException("Check-in vừa được sửa hoặc đánh giá. Vui lòng tải lại.");
    }

    /// <summary>Check-in cùng kế hoạch lúc gửi, cho người gửi và người quản lý lộ trình, kể cả sau khi lộ trình đóng.</summary>
    public async Task<CheckInChiTietDto> BLXemCheckInAsync(Guid id, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var (nhatKy, loTrinh) = await LayCheckInAsync(id, cancellationToken);
        if (!truyCap.BLDuocDocDuLieu(loTrinh, nhatKy.hoc_vien_id, taiKhoanId))
        {
            throw new ForbiddenException("Bạn không xem được check-in này.");
        }

        var chiTiet = Doc(nhatKy);
        var anhIds = chiTiet.anh_tep_tin_ids
            .Concat(chiTiet.bai_tap.Select(b => b.anh_tep_tin_id).OfType<Guid>())
            .Concat(chiTiet.anh_ke_hoach_tep_tin_id is { } anhKeHoach ? [anhKeHoach] : [])
            .Distinct()
            .ToList();
        var urls = await fileUrls.BLLayUrlsAsync(taiKhoanId, anhIds, cancellationToken);
        string? Url(Guid? anhId) => anhId is { } a && urls.TryGetValue(a, out var url) ? url.Url : null;

        var nguoiIds = nhatKy.nguoi_danh_gia_id is { } daDanhGia
            ? new[] { nhatKy.hoc_vien_id, daDanhGia }
            : [nhatKy.hoc_vien_id];
        var nguoi = await nguoiLoTrinh.BLLayNguoiAsync(taiKhoanId, nguoiIds, cancellationToken);
        CheckInDanhGiaDto? danhGia = null;
        if (nhatKy.trang_thai != TrangThaiNhatKy.cho_kiem_tra
            && nhatKy is { ngay_danh_gia: { } luc, nguoi_danh_gia_id: { } nguoiDanhGiaId })
        {
            danhGia = new CheckInDanhGiaDto(
                nguoi[nguoiDanhGiaId].ten_hien_thi, nhatKy.nhan_xet, DateTime.SpecifyKind(luc, DateTimeKind.Utc));
        }

        var suaDuoc = nhatKy.hoc_vien_id == taiKhoanId
            && loTrinh.trang_thai == TrangThaiLoTrinh.dang_hoat_dong
            && (!DaDuyet(nhatKy) || TuTao(loTrinh))
            && (await loTrinhs.DLFindThanhVienAsync([loTrinh.Id], cancellationToken))
                .Any(t => t.hoc_vien_id == taiKhoanId && t.trang_thai == TrangThaiThanhVien.tham_gia);

        return new CheckInChiTietDto(
            nhatKy.Id,
            loTrinh.Id,
            loTrinh.ten_lo_trinh,
            TuTao(loTrinh),
            nhatKy.lich_nhiem_vu_id!.Value,
            Loai(nhatKy).ToString(),
            nhatKy.ngay_hoat_dong,
            nhatKy.trang_thai.ToString(),
            nhatKy.ket_qua!.Value.ToString(),
            nhatKy.noi_dung,
            nhatKy.phien_ban,
            DateTime.SpecifyKind(nhatKy.thoi_gian_thuc_hien, DateTimeKind.Utc),
            suaDuoc,
            PtDangDanhGia(loTrinh, taiKhoanId) && nhatKy.trang_thai == TrangThaiNhatKy.cho_kiem_tra,
            loTrinh.trang_thai != TrangThaiLoTrinh.dang_hoat_dong,
            nguoi[nhatKy.hoc_vien_id],
            new CheckInKeHoachDto(
                chiTiet.tieu_de,
                chiTiet.gio,
                chiTiet.mo_ta,
                chiTiet.kcal,
                Url(chiTiet.anh_ke_hoach_tep_tin_id),
                chiTiet.nhom_co,
                chiTiet.thoi_luong_phut,
                chiTiet.bai_tap
                    .Select(x => new BaiTapDto(x.id, x.ten, x.so_set, x.so_lan, x.link, Url(x.anh_tep_tin_id)))
                    .ToList()),
            chiTiet.bai_tap_xong_ids,
            AnhDaGui(chiTiet, urls),
            danhGia);
    }

    internal async Task<(nhat_ky_hoat_dong NhatKy, lo_trinh LoTrinh)> LayCheckInAsync(
        Guid id, CancellationToken cancellationToken)
    {
        var nhatKy = (await nhatKys.DLFindByIdsAsync([id], cancellationToken)).FirstOrDefault();
        // Nhật ký tự ghi ngoài lộ trình (chưa có API) không đi qua đây.
        if (nhatKy?.lo_trinh_thanh_vien_id is not { } thanhVienId)
        {
            throw new NotFoundException("Không tìm thấy check-in.");
        }

        var loTrinhId = (await loTrinhs.DLFindThanhVienByHocVienAsync(nhatKy.hoc_vien_id, cancellationToken))
            .First(t => t.Id == thanhVienId)
            .lo_trinh_id;
        return (nhatKy, (await loTrinhs.DLGetByIdAsync(loTrinhId, cancellationToken))!);
    }

    private async Task<lo_trinh_thanh_vien> LayThanhVienDangThamGiaAsync(
        lo_trinh loTrinh, Guid taiKhoanId, CancellationToken cancellationToken)
    {
        var thanhVien = (await loTrinhs.DLFindThanhVienAsync([loTrinh.Id], cancellationToken))
            .FirstOrDefault(t => t.hoc_vien_id == taiKhoanId
                && t.trang_thai is TrangThaiThanhVien.tham_gia or TrangThaiThanhVien.da_ket_thuc)
            ?? throw new ForbiddenException("Bạn không tham gia lộ trình này.");
        if (loTrinh.trang_thai != TrangThaiLoTrinh.dang_hoat_dong)
        {
            throw new BusinessRuleException("Lộ trình đã đóng nên không check-in được nữa.", BizErrorCodes.RoadmapClosed);
        }

        return thanhVien.trang_thai == TrangThaiThanhVien.tham_gia
            ? thanhVien
            : throw new ForbiddenException("Bạn không còn tham gia lộ trình này.");
    }

    private static ChiTietCheckIn ChupKeHoach(lich_nhiem_vu dong)
    {
        var gio = dong.gio_du_kien.ToString("HH:mm", CultureInfo.InvariantCulture);
        if (dong.loai_nhiem_vu == LoaiNhiemVu.bua_an)
        {
            var bua = JsonSerializer.Deserialize<ChiTietBuaAn>(dong.chi_tiet)!;
            return new ChiTietCheckIn(dong.tieu_de, gio, bua.mo_ta, bua.kcal, bua.anh_tep_tin_id, null, null, [], [], []);
        }

        var buoi = JsonSerializer.Deserialize<ChiTietBuoiTap>(dong.chi_tiet)!;
        return new ChiTietCheckIn(
            dong.tieu_de, gio, null, null, null, buoi.nhom_co, buoi.thoi_luong_phut, buoi.bai_tap, [], []);
    }

    // Kiểm phần phụ thuộc loại nhiệm vụ. Nghỉ tập thì không tính bài nào, dù đã lỡ tick trước khi đổi kết quả.
    private static (KetQuaCheckIn KetQua, List<Guid> BaiTapXong, List<Guid> AnhIds) DocNoiDung(
        LoaiNhiemVu loai, ChiTietCheckIn keHoach, CheckInSuaDto dto)
    {
        KetQuaCheckIn[] choPhep = loai == LoaiNhiemVu.bua_an
            ? [KetQuaCheckIn.da_an, KetQuaCheckIn.bo_bua]
            : [KetQuaCheckIn.da_tap, KetQuaCheckIn.tap_mot_phan, KetQuaCheckIn.nghi_tap];
        var ketQua = choPhep.Cast<KetQuaCheckIn?>().FirstOrDefault(k => k.ToString() == dto.ket_qua)
            ?? throw new ValidationFailedException(nameof(CheckInSuaDto.ket_qua), "Kết quả không hợp lệ cho nhiệm vụ này.");

        var anhIds = dto.anh_tep_tin_ids ?? [];
        var toiDa = loai == LoaiNhiemVu.bua_an ? AnhBuaAnToiDa : AnhBuoiTapToiDa;
        if (anhIds.Count > toiDa)
        {
            throw new ValidationFailedException(nameof(CheckInSuaDto.anh_tep_tin_ids), $"Tối đa {toiDa} ảnh.");
        }

        var baiTapXong = (dto.bai_tap_xong_ids ?? []).Distinct().ToList();
        if (baiTapXong.Except(keHoach.bai_tap.Select(b => b.id)).Any())
        {
            throw new ValidationFailedException(
                nameof(CheckInSuaDto.bai_tap_xong_ids), "Có bài tập không thuộc buổi này.");
        }

        return (ketQua, ketQua == KetQuaCheckIn.nghi_tap ? [] : baiTapXong, anhIds);
    }

    private static string DuLieuLichSu(nhat_ky_hoat_dong nhatKy, ChiTietCheckIn chiTiet) => JsonSerializer.Serialize(new
    {
        ket_qua = nhatKy.ket_qua?.ToString(),
        ghi_chu = nhatKy.noi_dung,
        trang_thai = nhatKy.trang_thai.ToString(),
        nhatKy.phien_ban,
        chiTiet.bai_tap_xong_ids,
        chiTiet.anh_tep_tin_ids,
    });

    private Guid TaiKhoanIdHienTai() => currentUser.UserId ?? throw new UnauthorizedException();

    private static DoiTuongTep DoiTuongTep(Guid nhatKyId) =>
        new(nameof(LoaiDoiTuongTepTin.nhat_ky_hoat_dong), nhatKyId);

    /// <summary>Ảnh học viên đã gửi theo thứ tự; ảnh người xem không đọc được thì bỏ.</summary>
    internal static List<CheckInAnhDto> AnhDaGui(ChiTietCheckIn chiTiet, IReadOnlyDictionary<Guid, FileUrlDto> urls) =>
        chiTiet.anh_tep_tin_ids
            .Where(urls.ContainsKey)
            .Select(a => new CheckInAnhDto(a, urls[a].Url))
            .ToList();

    internal static ChiTietCheckIn Doc(nhat_ky_hoat_dong nhatKy) =>
        JsonSerializer.Deserialize<ChiTietCheckIn>(nhatKy.chi_tiet!)!;

    internal static LoaiNhiemVu Loai(nhat_ky_hoat_dong nhatKy) =>
        nhatKy.loai_hoat_dong == LoaiHoatDong.an_uong ? LoaiNhiemVu.bua_an : LoaiNhiemVu.buoi_tap;

    /// <summary>PT phụ trách của lộ trình còn chạy: điều kiện để đánh giá check-in của lộ trình đó.</summary>
    // TODO(PT): chưa kiểm PT còn xác minh lúc đánh giá vì chưa có chức năng gỡ xác minh; làm chức năng đó thì xét lại.
    internal static bool PtDangDanhGia(lo_trinh loTrinh, Guid taiKhoanId) =>
        loTrinh.pt_id == taiKhoanId && loTrinh.trang_thai == TrangThaiLoTrinh.dang_hoat_dong;

    private static bool TuTao(lo_trinh loTrinh) => loTrinh.pt_id is null;

    private static bool DaDuyet(nhat_ky_hoat_dong nhatKy) =>
        nhatKy.trang_thai is TrangThaiNhatKy.dat or TrangThaiNhatKy.hoan_thanh;

    private static string? ChuanHoa(string? giaTri) => string.IsNullOrWhiteSpace(giaTri) ? null : giaTri.Trim();
}
