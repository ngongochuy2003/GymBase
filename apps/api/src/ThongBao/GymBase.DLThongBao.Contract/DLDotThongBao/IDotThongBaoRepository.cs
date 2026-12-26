using GymBase.Base.Crud;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.DLThongBao.Contract;

/// <summary>Truy cập bảng <c>dot_thong_bao</c> và việc phát thông báo hàng loạt theo lô.</summary>
public interface IDotThongBaoRepository : IBaseRepository<dot_thong_bao>
{
    /// <summary>Đợt chưa phát xong tạo sớm nhất; null khi hết việc.</summary>
    Task<dot_thong_bao?> DLFindChuaXongAsync(CancellationToken ct = default);

    /// <summary>Giữ lại các tài khoản thuộc nhóm nhận (theo vai trò trên hồ sơ).</summary>
    Task<IReadOnlyList<Guid>> DLLocTheoNhomAsync(IReadOnlyCollection<Guid> taiKhoanIds, NhomNhanThongBao nhom, CancellationToken ct = default);

    /// <summary>Các tài khoản đã tắt loại thông báo này.</summary>
    Task<IReadOnlySet<Guid>> DLFindDaTatAsync(IReadOnlyCollection<Guid> taiKhoanIds, LoaiThongBao loai, CancellationToken ct = default);

    /// <summary>Thêm nhiều dòng cùng <paramref name="maChongTrung"/>, bỏ qua người đã có dòng đó. Trả số dòng thêm.</summary>
    Task<int> DLThemThongBaoAsync(IReadOnlyList<thong_bao> dongs, string maChongTrung, CancellationToken ct = default);

    /// <summary>
    /// Ghi tiến độ của một lô. Chỉ thành công khi con trỏ vẫn như <paramref name="daThay"/>, để hai host cùng chạy không đếm trùng.
    /// </summary>
    Task<bool> DLGhiTienDoAsync(dot_thong_bao daThay, Guid? conTroMoi, int themNguoiNhan, DateTime? hoanTatLuc, CancellationToken ct = default);
}
