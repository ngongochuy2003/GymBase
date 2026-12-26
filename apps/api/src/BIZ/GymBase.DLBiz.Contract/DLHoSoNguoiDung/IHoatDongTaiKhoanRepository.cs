using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLHoSoNguoiDung;

/// <summary>Số đếm hoạt động của một tài khoản cho màn chi tiết của Admin. Không có dữ liệu sức khỏe.</summary>
public sealed record HoatDongTaiKhoan(
    int SoBaiViet, int SoLoTrinhQuanLy, int SoLoTrinhThamGia, int SoBanBe, int SoLanBiBaoCao, IReadOnlyList<thiet_bi> ThietBis);

/// <summary>Gộp số liệu của một tài khoản từ nhiều bảng.</summary>
public interface IHoatDongTaiKhoanRepository
{
    Task<HoatDongTaiKhoan> DLGetAsync(Guid taiKhoanId, CancellationToken cancellationToken);
}
