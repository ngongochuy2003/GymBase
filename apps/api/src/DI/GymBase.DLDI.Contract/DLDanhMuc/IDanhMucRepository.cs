using GymBase.Base.Crud;
using GymBase.Entities.DI;

namespace GymBase.DLDI.Contract.DLDanhMuc;

/// <summary>
/// Truy cập bảng <c>danh_muc</c>. CRUD lấy từ <see cref="IBaseRepository{TEntity}"/>; truy vấn riêng của
/// danh mục thêm vào đây.
/// </summary>
public interface IDanhMucRepository : IBaseRepository<danh_muc>
{
    /// <summary>Nhiều mục theo Id, kể cả mục đã ngừng dùng.</summary>
    Task<IReadOnlyList<danh_muc>> DLFindByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken);

    /// <summary>Mọi mục của một loại, kể cả mục đã ngừng dùng.</summary>
    Task<IReadOnlyList<danh_muc>> DLFindByMaDinhDanhAsync(string maDinhDanh, CancellationToken cancellationToken);

    /// <summary>Mã đã có trong loại này chưa, kể cả mục đã ngừng dùng.</summary>
    Task<bool> DLExistsMaAsync(string maDinhDanh, string ma, CancellationToken cancellationToken);

    /// <summary>Viết lại <c>muc_luc</c> của các mục con trực tiếp sau khi mục cha đổi tên.</summary>
    Task DLDoiTenChaTrongMucLucAsync(Guid chaId, string tenChaMoi, CancellationToken cancellationToken);

    /// <summary>Các loại danh mục đang có và số mục đang dùng, tổng số mục của từng loại.</summary>
    Task<IReadOnlyList<SoMucDanhMuc>> DLCountTheoLoaiAsync(CancellationToken cancellationToken);

    /// <summary>
    /// Các mục đang dùng (<c>tinh_trang = 1</c>), sắp theo loại rồi theo tên. <paramref name="maDinhDanhs"/> null hoặc
    /// rỗng thì lấy mọi loại. <paramref name="maCapTren"/> null thì chỉ lấy mục gốc; có giá trị thì lấy mục con trực tiếp
    /// của mục mang mã đó trong cùng loại.
    /// </summary>
    Task<IReadOnlyList<danh_muc>> DLFindDangDungAsync(
        IReadOnlyCollection<string>? maDinhDanhs, string? maCapTren, CancellationToken cancellationToken);

    /// <summary>True nếu có mục đang dùng mang cặp (loại, mã), ở bất kỳ cấp nào.</summary>
    Task<bool> DLExistsByMaAsync(string maDinhDanh, string ma, CancellationToken cancellationToken);

    /// <summary>ID của mục đang dùng mang cặp (loại, mã); null nếu không có.</summary>
    Task<Guid?> DLFindIdByMaAsync(string maDinhDanh, string ma, CancellationToken cancellationToken);

    /// <summary>Danh sách ID của mục đang dùng kèm các mục con trực tiếp của nó.</summary>
    Task<IReadOnlyList<Guid>> DLGetIdVaConDangDungAsync(
        string maDinhDanh,
        string ma,
        CancellationToken cancellationToken);
}
