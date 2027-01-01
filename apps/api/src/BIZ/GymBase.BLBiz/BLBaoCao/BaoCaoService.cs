using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using GymBase.BLBiz.BaiViet;
using GymBase.Base.Validation;
using GymBase.DLBiz.Contract.DLBaoCao;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.QuanTri;

namespace GymBase.BLBiz.BLBaoCao;

/// <summary>
/// Quản lý báo cáo vi phạm từ người dùng và hàng chờ xử lý báo cáo của Admin.
/// Chống report spam (không tạo trùng báo cáo đang mở) và tuyệt đối không tự khóa tài khoản chỉ vì số lượng report.
/// </summary>
public sealed class BaoCaoService(
    IBaoCaoViPhamRepository baoCaos,
    BaoCaoDoiTuongService doiTuongs,
    BaiVietQuanTriService baiVietQuanTri,
    INhatKyQuanTri nhatKy,
    IGiaoDich giaoDich,
    TimeProvider timeProvider)
{
    public async Task<BaoCaoDto> BLTaoBaoCaoAsync(Guid nguoiBaoCaoId, TaoBaoCaoRequestDto request, CancellationToken ct = default)
    {
        if (!EnumTheoTen.Doc<LoaiDoiTuongBaoCao>(request.LoaiDoiTuong, ignoreCase: true, out var loai))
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

        if (!EnumTheoTen.Doc<LyDoBaoCao>(request.LyDo, ignoreCase: true, out var lyDo))
        {
            throw new ValidationFailedException("ly_do", "Lý do báo cáo không hợp lệ.");
        }

        var banChup = await doiTuongs.BLKiemTraVaChupAsync(nguoiBaoCaoId, loai, request.DoiTuongId, ct);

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
            muc_do_nghiem_trong = request.MucDoNghiemTrong || lyDo is LyDoBaoCao.an_toan_tre_em or LyDoBaoCao.tinh_duc
                or LyDoBaoCao.nguy_hiem or LyDoBaoCao.suc_khoe_sai_lech or LyDoBaoCao.noi_dung_xau,
            ngay_tao = now,
            ban_chup = banChup,
        };
        await giaoDich.ExecuteKhoaTaiKhoanAsync(
            [nguoiBaoCaoId],
            async token =>
            {
                if (await baoCaos.DLExistsOpenReportAsync(nguoiBaoCaoId, loai, request.DoiTuongId, token))
                {
                    throw new BusinessRuleException("Bạn đã gửi báo cáo cho nội dung này và hệ thống đang xử lý.", "REPORT_ALREADY_OPEN");
                }

                await baoCaos.DLInsertAsync(entity, token);
            },
            ct);

        return ToDto(entity);
    }

    public async Task<DanhSachBaoCaoAdminDto> BLLayDanhSachAdminAsync(
        string? trangThai, string? loaiDoiTuong, bool? chiNghiemTrong, int page, int pageSize, CancellationToken ct = default)
    {
        TrangThaiBaoCao? tt = EnumTheoTen.Doc<TrangThaiBaoCao>(trangThai, ignoreCase: true, out var parsedTt) ? parsedTt : null;
        LoaiDoiTuongBaoCao? loai = EnumTheoTen.Doc<LoaiDoiTuongBaoCao>(loaiDoiTuong, ignoreCase: true, out var parsedLoai) ? parsedLoai : null;

        var p = Math.Max(1, page);
        var ps = Math.Clamp(pageSize, 1, 100);
        var (items, total) = await baoCaos.DLFindForAdminAsync(tt, loai, chiNghiemTrong, p, ps, ct);
        return new DanhSachBaoCaoAdminDto(await doiTuongs.BLBoSungAsync(items, ct), total, p, ps);
    }

    public async Task<BaoCaoDto> BLXuLyAdminAsync(
        Guid adminId, Guid baoCaoId, XuLyBaoCaoRequestDto request, CancellationToken ct = default)
    {
        var entity = await baoCaos.DLGetByIdAsync(baoCaoId, ct)
            ?? throw new NotFoundException("Không tìm thấy báo cáo vi phạm.");

        if (!EnumTheoTen.Doc<TrangThaiBaoCao>(request.TrangThai, ignoreCase: true, out var trangThaiMoi)
            || trangThaiMoi == TrangThaiBaoCao.moi)
        {
            throw new ValidationFailedException("trang_thai", "Trạng thái xử lý phải là: dang_xu_ly, da_giai_quyet hoặc bo_qua.");
        }

        // Ẩn trước rồi mới đóng báo cáo: ẩn lỗi thì báo cáo vẫn còn trong hàng chờ.
        if (request.AnKhanCap)
        {
            await AnDoiTuongAsync(entity, ct);
        }

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var trangThaiTruoc = entity.trang_thai;
        entity.trang_thai = trangThaiMoi;
        entity.nguoi_xu_ly_id = adminId;
        entity.ghi_chu_xu_ly = request.GhiChuXuLy?.Trim();
        entity.ngay_xu_ly = now;
        entity.bien_phap = await XacDinhBienPhapAsync(entity, request.AnKhanCap, ct);
        await baoCaos.DLUpdateAsync(entity, ct);
        await nhatKy.BLGhiAsync(
            new MucNhatKy(
                "bao_cao_vi_pham", baoCaoId, "xu_ly_bao_cao",
                new { trang_thai = trangThaiTruoc.ToString() },
                new { trang_thai = trangThaiMoi.ToString(), ghi_chu = entity.ghi_chu_xu_ly, an_noi_dung = request.AnKhanCap, bien_phap = entity.bien_phap?.ToString() }),
            ct);

        return ToDto(entity);
    }

    /// <summary>
    /// Ghi theo việc đã thực sự làm: ẩn từ báo cáo này (kể cả lần xử lý trước) và tài khoản vi phạm đang bị khóa lúc đóng.
    /// </summary>
    private async Task<BienPhapXuLy?> XacDinhBienPhapAsync(bao_cao_vi_pham baoCao, bool anLanNay, CancellationToken ct)
    {
        var daAn = anLanNay || baoCao.bien_phap is BienPhapXuLy.an_noi_dung or BienPhapXuLy.an_va_khoa;
        if (baoCao.trang_thai != TrangThaiBaoCao.da_giai_quyet)
        {
            return daAn ? BienPhapXuLy.an_noi_dung : null;
        }

        var daKhoa = await doiTuongs.BLDangBiKhoaAsync(baoCao, ct);
        return (daAn, daKhoa) switch
        {
            (true, true) => BienPhapXuLy.an_va_khoa,
            (true, false) => BienPhapXuLy.an_noi_dung,
            (false, true) => BienPhapXuLy.khoa_tai_khoan,
            _ => BienPhapXuLy.khac,
        };
    }

    /// <summary>Chỉ bài viết và bình luận ẩn được từ đây; tệp xử lý ở kiểm duyệt, tài khoản thì khóa ở màn tài khoản.</summary>
    private Task AnDoiTuongAsync(bao_cao_vi_pham baoCao, CancellationToken ct)
    {
        var lyDo = new AnNoiDungDto { ly_do = "Nội dung vi phạm tiêu chuẩn cộng đồng." };
        return baoCao.loai_doi_tuong switch
        {
            LoaiDoiTuongBaoCao.bai_viet => baiVietQuanTri.BLAnBaiVietAsync(baoCao.doi_tuong_id, lyDo, ct),
            LoaiDoiTuongBaoCao.tuong_tac_bai_viet => baiVietQuanTri.BLAnBinhLuanAsync(baoCao.doi_tuong_id, lyDo, ct),
            _ => throw new BusinessRuleException("Loại đối tượng này không ẩn được từ báo cáo."),
        };
    }

    private static BaoCaoDto ToDto(bao_cao_vi_pham b) => new(
        b.Id, b.nguoi_bao_cao_id, b.loai_doi_tuong.ToString(), b.doi_tuong_id, b.ly_do.ToString(), b.mo_ta,
        b.trang_thai.ToString(), b.muc_do_nghiem_trong, b.nguoi_xu_ly_id, b.ghi_chu_xu_ly, b.ngay_tao, b.ngay_xu_ly);
}
