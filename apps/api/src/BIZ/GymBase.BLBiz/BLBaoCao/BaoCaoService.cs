using GymBase.Base.Exceptions;
using GymBase.DLBiz.Contract;
using GymBase.DLBiz.Contract.DLBaoCao;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using Microsoft.Extensions.Logging;

namespace GymBase.BLBiz.BLBaoCao;

/// <summary>
/// Quản lý báo cáo vi phạm từ người dùng và hàng chờ xử lý báo cáo của Admin.
/// Chống report spam (không tạo trùng báo cáo đang mở) và tuyệt đối không tự khóa tài khoản chỉ vì số lượng report.
/// </summary>
public sealed class BaoCaoService(
    IBaoCaoViPhamRepository baoCaos,
    IBaiVietRepository baiViets,
    TimeProvider timeProvider,
    ILogger<BaoCaoService> logger)
{
    public async Task<BaoCaoDto> BLTaoBaoCaoAsync(Guid nguoiBaoCaoId, TaoBaoCaoRequestDto request, CancellationToken ct = default)
    {
        if (!Enum.TryParse<LoaiDoiTuongBaoCao>(request.LoaiDoiTuong?.Trim(), true, out var loai))
        {
            throw new ValidationFailedException("loai_doi_tuong", "Loại đối tượng báo cáo không hợp lệ.");
        }

        if (request.DoiTuongId == Guid.Empty)
        {
            throw new ValidationFailedException("doi_tuong_id", "Thiếu mã đối tượng cần báo cáo.");
        }

        if (loai == LoaiDoiTuongBaoCao.tai_khoan && request.DoiTuongId == nguoiBaoCaoId)
        {
            throw new BusinessRuleException("Bạn không thể tự báo cáo chính tài khoản của mình.", "REPORT_SELF_NOT_ALLOWED");
        }

        if (!Enum.TryParse<LyDoBaoCao>(request.LyDo?.Trim(), true, out var lyDo))
        {
            throw new ValidationFailedException("ly_do", "Lý do báo cáo không hợp lệ.");
        }

        var daCo = await baoCaos.DLExistsOpenReportAsync(nguoiBaoCaoId, loai, request.DoiTuongId, ct);
        if (daCo)
        {
            throw new BusinessRuleException("Bạn đã gửi báo cáo cho nội dung này và hệ thống đang xử lý.", "REPORT_ALREADY_OPEN");
        }

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var entity = new bao_cao_vi_pham
        {
            Id = Guid.CreateVersion7(),
            nguoi_bao_cao_id = nguoiBaoCaoId,
            loai_doi_tuong = loai,
            doi_tuong_id = request.DoiTuongId,
            ly_do = lyDo,
            mo_ta = string.IsNullOrWhiteSpace(request.MoTa) ? null : request.MoTa.Trim()[..Math.Min(request.MoTa.Trim().Length, 1000)],
            trang_thai = TrangThaiBaoCao.moi,
            muc_do_nghiem_trong = request.MucDoNghiemTrong || lyDo == LyDoBaoCao.noi_dung_xau,
            ngay_tao = now,
        };
        await baoCaos.DLInsertAsync(entity, ct);

        return ToDto(entity);
    }

    public async Task<DanhSachBaoCaoAdminDto> BLLayDanhSachAdminAsync(
        string? trangThai, string? loaiDoiTuong, bool? chiNghiemTrong, int page, int pageSize, CancellationToken ct = default)
    {
        TrangThaiBaoCao? tt = Enum.TryParse<TrangThaiBaoCao>(trangThai?.Trim(), true, out var parsedTt) ? parsedTt : null;
        LoaiDoiTuongBaoCao? loai = Enum.TryParse<LoaiDoiTuongBaoCao>(loaiDoiTuong?.Trim(), true, out var parsedLoai) ? parsedLoai : null;

        var p = Math.Max(1, page);
        var ps = Math.Clamp(pageSize, 1, 100);
        var (items, total) = await baoCaos.DLFindForAdminAsync(tt, loai, chiNghiemTrong, p, ps, ct);
        return new DanhSachBaoCaoAdminDto(items.Select(ToDto).ToList(), total, p, ps);
    }

    public async Task<BaoCaoDto> BLXuLyAdminAsync(
        Guid adminId, Guid baoCaoId, XuLyBaoCaoRequestDto request, CancellationToken ct = default)
    {
        var entity = await baoCaos.DLGetByIdAsync(baoCaoId, ct)
            ?? throw new NotFoundException("Không tìm thấy báo cáo vi phạm.");

        if (!Enum.TryParse<TrangThaiBaoCao>(request.TrangThai?.Trim(), true, out var trangThaiMoi)
            || trangThaiMoi == TrangThaiBaoCao.moi)
        {
            throw new ValidationFailedException("trang_thai", "Trạng thái xử lý phải là: dang_xu_ly, da_giai_quyet hoặc bo_qua.");
        }

        var now = timeProvider.GetUtcNow().UtcDateTime;
        entity.trang_thai = trangThaiMoi;
        entity.nguoi_xu_ly_id = adminId;
        entity.ghi_chu_xu_ly = request.GhiChuXuLy?.Trim();
        entity.ngay_xu_ly = now;
        await baoCaos.DLUpdateAsync(entity, ct);

        // Ẩn khẩn cấp bài viết nếu báo cáo có căn cứ nghiêm trọng
        if (request.AnKhanCap && entity.loai_doi_tuong == LoaiDoiTuongBaoCao.bai_viet)
        {
            var baiViet = await baiViets.DLGetByIdAsync(entity.doi_tuong_id, ct);
            if (baiViet != null && baiViet.trang_thai == TrangThaiBaiViet.da_dang)
            {
                baiViet.trang_thai = TrangThaiBaiViet.an;
                await baiViets.DLUpdateAsync(baiViet, ct);
            }
        }

        logger.LogInformation(
            "AUDIT_ADMIN_REPORT_RESOLUTION: Admin {AdminId} xử lý báo cáo {ReportId} -> {Status} (AnKhanCap={Hide}).",
            adminId, baoCaoId, trangThaiMoi, request.AnKhanCap);

        return ToDto(entity);
    }

    private static BaoCaoDto ToDto(bao_cao_vi_pham b) => new(
        b.Id, b.nguoi_bao_cao_id, b.loai_doi_tuong.ToString(), b.doi_tuong_id, b.ly_do.ToString(), b.mo_ta,
        b.trang_thai.ToString(), b.muc_do_nghiem_trong, b.nguoi_xu_ly_id, b.ghi_chu_xu_ly, b.ngay_tao, b.ngay_xu_ly);
}
