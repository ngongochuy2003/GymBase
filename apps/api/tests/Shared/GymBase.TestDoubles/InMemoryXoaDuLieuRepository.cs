using GymBase.DLBiz.Contract.DLXoaDuLieu;
using GymBase.Entities.Biz;

namespace GymBase.TestDoubles;

/// <summary>Không có dữ liệu nghiệp vụ để xóa; phần xóa thật được kiểm trên MySQL (<c>MySqlXoaTaiKhoanTests</c>).</summary>
public sealed class InMemoryXoaDuLieuRepository : IXoaDuLieuRepository
{
    public Task<IReadOnlyList<lo_trinh>> DLFindLoTrinhQuanLyAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<lo_trinh>>([]);

    public Task<IReadOnlyList<lo_trinh>> DLDeleteThanhVienDangThamGiaAsync(
        Guid taiKhoanId, DateTime now, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<lo_trinh>>([]);

    public Task DLDeleteDuLieuAsync(Guid taiKhoanId, string tenThayThe, DateTime now, CancellationToken cancellationToken) =>
        Task.CompletedTask;
}
