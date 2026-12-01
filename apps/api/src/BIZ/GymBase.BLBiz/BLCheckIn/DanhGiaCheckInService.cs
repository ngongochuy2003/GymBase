using System.Text.Json;
using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Entities;
using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.Base.Validation;
using GymBase.BLBiz.BLLoTrinh;
using GymBase.BLBiz.BLTruyCap;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLNhatKyHoatDong;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BLCheckIn;

/// <summary>Hàng chờ duyệt và đánh giá check-in của PT phụ trách lộ trình.</summary>
public sealed class DanhGiaCheckInService(
    CheckInService checkIns,
    INhatKyHoatDongRepository nhatKys,
    ILoTrinhRepository loTrinhs,
    NguoiLoTrinhService nguoiLoTrinh,
    TruyCapService truyCap,
    LoTrinhThongBaoService thongBao,
    IValidator<DanhGiaCheckInDto> validator,
    IValidator<DuyetNhieuCheckInDto> duyetNhieuValidator,
    IFileUrlProvider fileUrls,
    ICurrentUser currentUser,
    TimeProvider timeProvider)
{
    /// <summary>
    /// Check-in đang chờ người gọi đánh giá, gửi trước đứng trước, của một lộ trình hoặc mọi lộ trình họ phụ trách. Lộ trình
    /// tự tạo và lộ trình đã đóng không có bản nào. <c>search</c>, <c>sort</c>, <c>filter</c> của
    /// <paramref name="request"/> không dùng.
    /// </summary>
    /// <exception cref="ForbiddenException">Lọc theo lộ trình không do người gọi quản lý.</exception>
    public async Task<PagingResult<CheckInChoDuyetDto>> BLLayCheckInChoDuyetAsync(
        Guid? loTrinhId, PagingRequest request, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var trang = request.Normalize();
        IReadOnlyList<lo_trinh> cacLoTrinh;
        if (loTrinhId is { } id)
        {
            var loTrinh = await loTrinhs.DLGetByIdAsync(id, cancellationToken)
                ?? throw new NotFoundException("Không tìm thấy lộ trình.");
            truyCap.BLKiemTraNguoiQuanLy(loTrinh, taiKhoanId);
            cacLoTrinh = [loTrinh];
        }
        else
        {
            cacLoTrinh = await loTrinhs.DLFindByNguoiTaoAsync(
                taiKhoanId, TrangThaiLoTrinh.dang_hoat_dong, null, null, cancellationToken);
        }

        var theoId = cacLoTrinh
            .Where(l => CheckInService.PtDangDanhGia(l, taiKhoanId))
            .ToDictionary(l => l.Id);
        var thanhVien = (await loTrinhs.DLFindThanhVienAsync(theoId.Keys.ToList(), cancellationToken))
            .ToDictionary(t => t.Id, t => t.lo_trinh_id);
        var (cacNhatKy, tong) = await nhatKys.DLFindChoDuyetAsync(
            thanhVien.Keys.ToList(), trang.Skip, trang.page_size, cancellationToken);
        var nguoi = await nguoiLoTrinh.BLLayNguoiAsync(
            taiKhoanId, cacNhatKy.Select(n => n.hoc_vien_id), cancellationToken);

        var noiDung = cacNhatKy.ToDictionary(n => n.Id, CheckInService.Doc);
        var urls = await fileUrls.BLLayUrlsAsync(
            taiKhoanId, noiDung.Values.SelectMany(c => c.anh_tep_tin_ids).Distinct().ToList(), cancellationToken);

        var dong = cacNhatKy.Select(n =>
        {
            var loTrinh = theoId[thanhVien[n.lo_trinh_thanh_vien_id!.Value]];
            return new CheckInChoDuyetDto(
                n.Id,
                loTrinh.Id,
                loTrinh.ten_lo_trinh,
                nguoi[n.hoc_vien_id],
                CheckInService.Loai(n).ToString(),
                noiDung[n.Id].tieu_de,
                n.ngay_hoat_dong,
                DateTime.SpecifyKind(n.thoi_gian_thuc_hien, DateTimeKind.Utc),
                n.ket_qua!.Value.ToString(),
                n.phien_ban,
                n.noi_dung,
                CheckInService.AnhDaGui(noiDung[n.Id], urls));
        }).ToList();
        return new PagingResult<CheckInChoDuyetDto>(dong, trang.page, trang.page_size, tong);
    }

    /// <summary>
    /// Duyệt hoặc yêu cầu bổ sung đúng phiên bản PT đang xem, ghi lịch sử và báo học viên. Mỗi lần học viên gửi chỉ nhận một
    /// đánh giá.
    /// </summary>
    /// <exception cref="ForbiddenException">Người gọi không phải PT phụ trách lộ trình.</exception>
    /// <exception cref="BusinessRuleException">
    /// <see cref="BizErrorCodes.RoadmapClosed"/>, <see cref="BizErrorCodes.CheckInReviewed"/> hoặc
    /// <see cref="BizErrorCodes.CheckInChanged"/>.
    /// </exception>
    public async Task<CheckInDaLuuDto> BLDanhGiaCheckInAsync(
        Guid id, DanhGiaCheckInDto dto, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var (nhatKy, loTrinh) = await checkIns.LayCheckInAsync(id, cancellationToken);
        KiemTraPtPhuTrach(loTrinh, taiKhoanId);
        await validator.ValidateOrThrowAsync(dto, cancellationToken);
        var trangThai = Enum.Parse<TrangThaiNhatKy>(dto.trang_thai);
        var (sau, lyDo) = await GhiNeuDanhGiaDuocAsync(
            loTrinh, nhatKy, dto.phien_ban, trangThai, dto.nhan_xet, cancellationToken);
        if (lyDo is not null)
        {
            throw LoiDanhGia(lyDo);
        }

        return sau is null
            ? throw new ConcurrencyException("Check-in vừa thay đổi. Vui lòng tải lại.")
            : new CheckInDaLuuDto(sau.Id, sau.trang_thai.ToString());
    }

    /// <summary>
    /// Duyệt nhiều check-in, mỗi bản đúng phiên bản PT đang xem. Bản học viên vừa sửa, đã được đánh giá hoặc thuộc lộ trình đã
    /// đóng thì bỏ qua và trả về; các bản còn lại vẫn duyệt. Mỗi bản ghi và báo học viên như đánh giá riêng.
    /// </summary>
    /// <exception cref="ForbiddenException">Có bản mà người gọi không phải PT phụ trách; không bản nào được ghi.</exception>
    /// <exception cref="NotFoundException">Có bản không tồn tại; không bản nào được ghi.</exception>
    public async Task<CheckInDuyetNhieuDto> BLDuyetNhieuCheckInAsync(
        DuyetNhieuCheckInDto dto, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        await duyetNhieuValidator.ValidateOrThrowAsync(dto, cancellationToken);

        // Kiểm quyền hết danh sách trước khi ghi bản đầu tiên.
        var cacBan = new List<(nhat_ky_hoat_dong NhatKy, lo_trinh LoTrinh, int PhienBan)>();
        foreach (var ban in dto.cac_check_in)
        {
            var (nhatKy, loTrinh) = await checkIns.LayCheckInAsync(ban.id, cancellationToken);
            KiemTraPtPhuTrach(loTrinh, taiKhoanId);
            cacBan.Add((nhatKy, loTrinh, ban.phien_ban));
        }

        var daDuyet = new List<Guid>();
        var boQua = new List<CheckInBoQuaDto>();
        foreach (var (nhatKy, loTrinh, phienBan) in cacBan)
        {
            var (sau, lyDo) = await GhiNeuDanhGiaDuocAsync(
                loTrinh, nhatKy, phienBan, TrangThaiNhatKy.dat, null, cancellationToken);
            if (sau is not null)
            {
                daDuyet.Add(nhatKy.Id);
            }
            else
            {
                boQua.Add(new CheckInBoQuaDto(nhatKy.Id, lyDo ?? BizErrorCodes.CheckInChanged));
            }
        }

        return new CheckInDuyetNhieuDto(daDuyet, boQua);
    }

    // Kiểm bản đã đọc rồi ghi. Không ghi được thì Sau là null và LyDo là mã lỗi, kể cả khi bản vừa đổi ngay lúc ghi (đọc
    // lại để lấy đúng mã); LyDo cũng null là bản đã đổi nhưng không rơi vào mã nào.
    private async Task<(nhat_ky_hoat_dong? Sau, string? LyDo)> GhiNeuDanhGiaDuocAsync(
        lo_trinh loTrinh,
        nhat_ky_hoat_dong banDaDoc,
        int phienBanDaXem,
        TrangThaiNhatKy trangThai,
        string? nhanXet,
        CancellationToken cancellationToken)
    {
        if (LyDoKhongDanhGiaDuoc(loTrinh, banDaDoc, phienBanDaXem) is { } lyDo)
        {
            return (null, lyDo);
        }

        var sau = await GhiDanhGiaAsync(loTrinh, banDaDoc, trangThai, nhanXet, cancellationToken);
        return sau is not null
            ? (sau, null)
            : (null, LyDoKhongDanhGiaDuoc(loTrinh, await DocLaiAsync(banDaDoc.Id, cancellationToken), phienBanDaXem));
    }

    // Ghi đánh giá và lịch sử lên đúng bản đã đọc rồi báo học viên; null là bản trong database đã đổi nên không ghi.
    private async Task<nhat_ky_hoat_dong?> GhiDanhGiaAsync(
        lo_trinh loTrinh,
        nhat_ky_hoat_dong banDaDoc,
        TrangThaiNhatKy trangThai,
        string? nhanXet,
        CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        // Giữ bản đã đọc nguyên vẹn làm điều kiện ghi.
        var sau = await DocLaiAsync(banDaDoc.Id, cancellationToken);
        var now = timeProvider.GetUtcNow().UtcDateTime;
        sau.trang_thai = trangThai;
        sau.nhan_xet = string.IsNullOrWhiteSpace(nhanXet) ? null : nhanXet.Trim();
        sau.nguoi_danh_gia_id = taiKhoanId;
        sau.ngay_danh_gia = now;
        sau.MarkUpdated(currentUser.UserName, now);
        var lichSu = new lich_su_chinh_sua
        {
            loai_doi_tuong = LoaiDoiTuongLichSu.nhat_ky_hoat_dong,
            doi_tuong_id = banDaDoc.Id,
            hanh_dong = HanhDongLichSu.danh_gia,
            nguoi_thuc_hien_id = taiKhoanId,
            du_lieu_truoc = DuLieuLichSu(banDaDoc),
            du_lieu_sau = DuLieuLichSu(sau),
            ngay_thuc_hien = now,
        };

        if (!await nhatKys.DLUpdateAsync(sau, banDaDoc, lichSu, cancellationToken))
        {
            return null;
        }

        await thongBao.BLBaoDanhGiaAsync(loTrinh, sau, CheckInService.Doc(sau).tieu_de);
        return sau;
    }

    private static void KiemTraPtPhuTrach(lo_trinh loTrinh, Guid taiKhoanId)
    {
        if (loTrinh.pt_id != taiKhoanId)
        {
            throw new ForbiddenException("Chỉ PT phụ trách lộ trình đánh giá được check-in.");
        }
    }

    // TODO(ROUTE): chưa mở lại được bản đã duyệt bằng "Yêu cầu bổ sung" (adr.md, N13), tạm bỏ qua; vì vậy câu "nhắn PT để
    //   mở lại" ở HV-05 chưa làm được.
    private static string? LyDoKhongDanhGiaDuoc(lo_trinh loTrinh, nhat_ky_hoat_dong nhatKy, int phienBanDaXem)
    {
        if (loTrinh.trang_thai != TrangThaiLoTrinh.dang_hoat_dong)
        {
            return BizErrorCodes.RoadmapClosed;
        }

        if (nhatKy.trang_thai != TrangThaiNhatKy.cho_kiem_tra)
        {
            return BizErrorCodes.CheckInReviewed;
        }

        return nhatKy.phien_ban != phienBanDaXem ? BizErrorCodes.CheckInChanged : null;
    }

    private static BusinessRuleException LoiDanhGia(string ma) => new(
        ma switch
        {
            BizErrorCodes.RoadmapClosed => "Lộ trình đã đóng nên không đánh giá được nữa.",
            BizErrorCodes.CheckInReviewed => "Check-in này đã được đánh giá.",
            _ => "Học viên vừa sửa check-in này. Hãy xem lại nội dung mới rồi đánh giá.",
        },
        ma);

    private async Task<nhat_ky_hoat_dong> DocLaiAsync(Guid id, CancellationToken cancellationToken) =>
        (await nhatKys.DLFindByIdsAsync([id], cancellationToken)).Single();

    private static string DuLieuLichSu(nhat_ky_hoat_dong nhatKy) => JsonSerializer.Serialize(new
    {
        trang_thai = nhatKy.trang_thai.ToString(),
        nhatKy.nhan_xet,
        nhatKy.phien_ban,
    });

    private Guid TaiKhoanIdHienTai() => currentUser.UserId ?? throw new UnauthorizedException();
}
