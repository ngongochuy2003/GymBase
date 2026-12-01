using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLTruyCap;

// TODO(PT): quyền đọc chỉ số và tiến độ khi có API của chúng (issue #55).
/// <summary>
/// Quyền trên từng bản ghi: PT đã xác minh, người quản lý lộ trình và quyền đọc dữ liệu của học viên trong lộ trình.
/// Hàm nhận id người gọi từ nơi tin được (token, bản ghi trong DB), không bao giờ từ body request.
/// Thiết kế: docs/api/phan-quyen.md.
/// </summary>
public sealed class TruyCapService(IQuyenHanProvider quyenHan)
{
    /// <summary>Người quản lý lộ trình là người tạo. <paramref name="loTrinh"/> là bản ghi đã đọc từ database.</summary>
    public bool BLLaNguoiQuanLy(lo_trinh loTrinh, Guid taiKhoanId) => loTrinh.nguoi_tao_id == taiKhoanId;

    /// <summary>
    /// Dữ liệu của một học viên trong lộ trình: chính học viên hoặc người quản lý lộ trình đó, kể cả sau khi đóng.
    /// <paramref name="loTrinh"/> và <paramref name="hocVienId"/> lấy từ bản ghi dữ liệu trong database.
    /// </summary>
    public bool BLDuocDocDuLieu(lo_trinh loTrinh, Guid hocVienId, Guid taiKhoanId) =>
        hocVienId == taiKhoanId || BLLaNguoiQuanLy(loTrinh, taiKhoanId);

    /// <summary>
    /// Ảnh của một lần ghi số đo: chủ ảnh luôn xem được; người quản lý lộ trình của lần ghi chỉ xem ảnh "Cho PT xem".
    /// <paramref name="loTrinh"/> null là số đo ngoài lộ trình.
    /// </summary>
    public bool BLDuocXemAnhCoThe(lo_trinh? loTrinh, chi_so_co_the chiSo, Guid taiKhoanId) =>
        chiSo.hoc_vien_id == taiKhoanId
        || (chiSo.che_do_xem_anh == CheDoXemAnh.cho_pt && loTrinh is not null && BLLaNguoiQuanLy(loTrinh, taiKhoanId));

    /// <summary>
    /// Điều kiện để học viên ghi vào lộ trình (check-in, số đo): đang tham gia và lộ trình còn chạy. Trả dòng thành viên.
    /// </summary>
    /// <exception cref="ForbiddenException">Người gọi không đang tham gia lộ trình.</exception>
    /// <exception cref="BusinessRuleException"><see cref="BizErrorCodes.RoadmapClosed"/>.</exception>
    public lo_trinh_thanh_vien BLKiemTraDangThamGia(
        lo_trinh loTrinh, IEnumerable<lo_trinh_thanh_vien> cacThanhVien, Guid taiKhoanId)
    {
        var thanhVien = cacThanhVien.FirstOrDefault(t => t.hoc_vien_id == taiKhoanId
                && t.trang_thai is TrangThaiThanhVien.tham_gia or TrangThaiThanhVien.da_ket_thuc)
            ?? throw new ForbiddenException("Bạn không tham gia lộ trình này.");
        if (loTrinh.trang_thai != TrangThaiLoTrinh.dang_hoat_dong)
        {
            throw new BusinessRuleException("Lộ trình đã đóng nên không ghi thêm được.", BizErrorCodes.RoadmapClosed);
        }

        return thanhVien.trang_thai == TrangThaiThanhVien.tham_gia
            ? thanhVien
            : throw new ForbiddenException("Bạn không còn tham gia lộ trình này.");
    }

    /// <exception cref="ForbiddenException">Không phải người quản lý lộ trình.</exception>
    public void BLKiemTraNguoiQuanLy(lo_trinh loTrinh, Guid taiKhoanId)
    {
        if (!BLLaNguoiQuanLy(loTrinh, taiKhoanId))
        {
            throw new ForbiddenException("Chỉ người quản lý lộ trình xem được.");
        }
    }

    /// <exception cref="ForbiddenException"><see cref="BizErrorCodes.PtNotVerified"/>: chưa phải PT đã xác minh.</exception>
    public async Task BLKiemTraPtDaXacMinhAsync(Guid ptId, CancellationToken cancellationToken)
    {
        var quyen = await quyenHan.BLLayQuyenHanAsync(ptId, cancellationToken);
        if (!quyen.la_pt_da_xac_minh)
        {
            throw new ForbiddenException("PT chưa được xác minh nên chưa được quản lý học viên.", BizErrorCodes.PtNotVerified);
        }
    }
}
