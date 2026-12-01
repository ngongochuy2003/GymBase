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

        var dong = cacNhatKy.Select(n =>
        {
            var loTrinh = theoId[thanhVien[n.lo_trinh_thanh_vien_id!.Value]];
            return new CheckInChoDuyetDto(
                n.Id,
                loTrinh.Id,
                loTrinh.ten_lo_trinh,
                nguoi[n.hoc_vien_id],
                CheckInService.Loai(n).ToString(),
                CheckInService.Doc(n).tieu_de,
                n.ngay_hoat_dong,
                DateTime.SpecifyKind(n.thoi_gian_thuc_hien, DateTimeKind.Utc),
                n.ket_qua!.Value.ToString(),
                n.phien_ban);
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
        if (loTrinh.pt_id != taiKhoanId)
        {
            throw new ForbiddenException("Chỉ PT phụ trách lộ trình đánh giá được check-in.");
        }

        await validator.ValidateOrThrowAsync(dto, cancellationToken);
        if (loTrinh.trang_thai != TrangThaiLoTrinh.dang_hoat_dong)
        {
            throw new BusinessRuleException("Lộ trình đã đóng nên không đánh giá được nữa.", BizErrorCodes.RoadmapClosed);
        }

        KiemTraConDanhGiaDuoc(nhatKy, dto.phien_ban);

        // Giữ bản đã đọc nguyên vẹn làm điều kiện ghi.
        var sau = await DocLaiAsync(id, cancellationToken);
        var now = timeProvider.GetUtcNow().UtcDateTime;
        sau.trang_thai = Enum.Parse<TrangThaiNhatKy>(dto.trang_thai);
        sau.nhan_xet = string.IsNullOrWhiteSpace(dto.nhan_xet) ? null : dto.nhan_xet.Trim();
        sau.nguoi_danh_gia_id = taiKhoanId;
        sau.ngay_danh_gia = now;
        sau.MarkUpdated(currentUser.UserName, now);
        var lichSu = new lich_su_chinh_sua
        {
            loai_doi_tuong = LoaiDoiTuongLichSu.nhat_ky_hoat_dong,
            doi_tuong_id = nhatKy.Id,
            hanh_dong = HanhDongLichSu.danh_gia,
            nguoi_thuc_hien_id = taiKhoanId,
            du_lieu_truoc = DuLieuLichSu(nhatKy),
            du_lieu_sau = DuLieuLichSu(sau),
            ngay_thuc_hien = now,
        };

        if (!await nhatKys.DLUpdateAsync(sau, nhatKy, lichSu, cancellationToken))
        {
            // Học viên vừa sửa, hoặc một request khác đã đánh giá trước: đọc lại để trả đúng mã.
            KiemTraConDanhGiaDuoc(await DocLaiAsync(id, cancellationToken), dto.phien_ban);
            throw new ConcurrencyException("Check-in vừa thay đổi. Vui lòng tải lại.");
        }

        await thongBao.BLBaoDanhGiaAsync(loTrinh, sau, CheckInService.Doc(sau).tieu_de);
        return new CheckInDaLuuDto(sau.Id, sau.trang_thai.ToString());
    }

    // TODO(ROUTE): chưa mở lại được bản đã duyệt bằng "Yêu cầu bổ sung" (adr.md, N13), tạm bỏ qua; vì vậy câu "nhắn PT để
    //   mở lại" ở HV-05 chưa làm được.
    private static void KiemTraConDanhGiaDuoc(nhat_ky_hoat_dong nhatKy, int phienBanDaXem)
    {
        if (nhatKy.trang_thai != TrangThaiNhatKy.cho_kiem_tra)
        {
            throw new BusinessRuleException("Check-in này đã được đánh giá.", BizErrorCodes.CheckInReviewed);
        }

        if (nhatKy.phien_ban != phienBanDaXem)
        {
            throw new BusinessRuleException(
                "Học viên vừa sửa check-in này. Hãy xem lại nội dung mới rồi đánh giá.", BizErrorCodes.CheckInChanged);
        }
    }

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
