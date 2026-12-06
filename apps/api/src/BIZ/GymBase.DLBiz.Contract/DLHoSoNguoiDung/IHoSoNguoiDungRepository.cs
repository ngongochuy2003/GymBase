using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLHoSoNguoiDung;

/// <summary>
/// Truy cập hồ sơ người dùng. Khóa chính của bảng là <c>tai_khoan_id</c> nên không dùng
/// <c>IBaseRepository</c> (cần <c>Id</c>).
/// </summary>
public interface IHoSoNguoiDungRepository
{
    /// <summary>Hồ sơ của tài khoản; null nếu tài khoản chưa chọn nhóm.</summary>
    Task<ho_so_nguoi_dung?> DLFindByTaiKhoanIdAsync(Guid taiKhoanId, CancellationToken cancellationToken);

    /// <summary>Tìm hồ sơ theo tên người dùng (<c>@username</c>, không phân biệt hoa thường).</summary>
    Task<ho_so_nguoi_dung?> DLFindByTenNguoiDungAsync(string tenNguoiDung, CancellationToken cancellationToken);

    /// <summary>Lấy danh sách hồ sơ theo tập ID tài khoản (phục vụ danh sách bạn bè, theo dõi, tìm kiếm).</summary>
    Task<IReadOnlyList<ho_so_nguoi_dung>> DLGetByTaiKhoanIdsAsync(
        IReadOnlyCollection<Guid> taiKhoanIds,
        CancellationToken cancellationToken);

    /// <summary>Tìm danh sách PT công khai (gồm cả <c>ca_hai</c>) theo khu vực, kinh nghiệm, chuyên môn.</summary>
    Task<(IReadOnlyList<(ho_so_nguoi_dung HoSo, ho_so_pt Pt)> Items, int Total)> DLTimPtAsync(
        IReadOnlyCollection<Guid>? khuVucIds,
        string? kinhNghiem,
        string? chuyenMon,
        IReadOnlyCollection<Guid> loaiTruIds,
        int page,
        int pageSize,
        CancellationToken cancellationToken);

    /// <summary>Phần PT của hồ sơ; null nếu tài khoản chưa từng chọn <c>pt</c> hoặc <c>ca_hai</c>.</summary>
    Task<ho_so_pt?> DLFindPtByTaiKhoanIdAsync(Guid taiKhoanId, CancellationToken cancellationToken);

    /// <summary>Danh sách chứng chỉ PT theo thứ tự hiển thị.</summary>
    Task<IReadOnlyList<chung_chi_pt>> DLGetChungChiByHoSoIdAsync(Guid hoSoId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<chung_chi_pt>>([]);

    /// <summary>
    /// Ghi hồ sơ (thêm nếu chưa có, cập nhật nếu đã có) và chỉ số cơ thể mới trong **một transaction**.
    /// <paramref name="chiSoMoi"/> null khi số đo không đổi.
    /// <paramref name="hoSoPt"/> null khi tài khoản không có phần PT. Khi có, <paramref name="chungChi"/> là chứng chỉ duy
    /// nhất còn lại (null là gỡ hết); tệp đã có dòng <c>chung_chi_pt</c> thì giữ nguyên dòng đó.
    /// </summary>
    Task DLUpsertAsync(
        ho_so_nguoi_dung hoSo,
        ho_so_pt? hoSoPt,
        chung_chi_pt? chungChi,
        chi_so_co_the? chiSoMoi,
        CancellationToken cancellationToken,
        IReadOnlyList<chung_chi_pt>? chungChiMoiList = null);
}
