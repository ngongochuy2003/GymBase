using GymBase.Base.Crud;
using GymBase.Base.Paging;
using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract;

/// <summary>Vị trí của một bài trong thứ tự mới nhất trước: ngày đăng giảm dần, trùng ngày thì Id tăng dần.</summary>
public sealed record ConTroBaiViet(DateTime ngay_dang, Guid id);

/// <summary>Một bài trong danh sách đã lưu, kèm lúc lưu để làm con trỏ.</summary>
public sealed record BaiDaLuu(bai_viet bai, DateTime ngay_luu);

/// <summary>Vị trí trong danh sách đã lưu: lúc lưu giảm dần, trùng thì Id bài tăng dần.</summary>
public sealed record ConTroDaLuu(DateTime ngay_luu, Guid id);

/// <summary>Truy cập dữ liệu bảng <c>bai_viet</c> và các thực thể liên quan trực tiếp trên bảng tin (hồ sơ tác giả, tệp đính kèm).</summary>
public interface IBaiVietRepository : IBaseRepository<bai_viet>
{
    /// <summary>
    /// Lấy danh sách bài viết cho bảng tin theo tab (<c>for-you</c>, <c>trending</c>, <c>workout</c>, <c>knowledge</c>).
    /// Chỉ trả bài viết ở trạng thái <c>da_dang</c> mà người dùng hiện tại được phép xem.
    /// </summary>
    Task<PagingResult<bai_viet>> DLGetFeedPagingAsync(
        string? tab,
        Guid? currentUserId,
        PagingRequest request,
        CancellationToken cancellationToken);

    /// <summary>
    /// Bảng tin tải theo con trỏ: như <see cref="DLGetFeedPagingAsync"/> nhưng không đếm tổng. Trả tối đa
    /// <paramref name="soLuong"/> bài đứng sau <paramref name="sau"/>; tab <c>trending</c> xếp theo tương tác nên bỏ qua
    /// <paramref name="boQua"/> bài thay cho con trỏ.
    /// </summary>
    Task<IReadOnlyList<bai_viet>> DLGetFeedAsync(
        string? tab,
        Guid? currentUserId,
        ConTroBaiViet? sau,
        int boQua,
        int soLuong,
        CancellationToken cancellationToken);

    /// <summary>Những tài khoản đã chặn nhau với <paramref name="taiKhoanId"/>, cả hai chiều.</summary>
    Task<IReadOnlyCollection<Guid>> DLGetBlockedIdsAsync(Guid taiKhoanId, CancellationToken cancellationToken);

    /// <summary>Lưu bài; đã lưu rồi thì giữ nguyên.</summary>
    Task DLSavePostAsync(Guid taiKhoanId, Guid baiVietId, DateTime ngayLuu, CancellationToken cancellationToken);

    /// <summary>Bỏ lưu; chưa lưu thì không làm gì.</summary>
    Task DLUnsavePostAsync(Guid taiKhoanId, Guid baiVietId, CancellationToken cancellationToken);

    /// <summary>Trong <paramref name="postIds"/>, những bài tài khoản này đã lưu.</summary>
    Task<IReadOnlyCollection<Guid>> DLGetSavedIdsAsync(
        Guid taiKhoanId, IReadOnlyCollection<Guid> postIds, CancellationToken cancellationToken);

    /// <summary>Tối đa <paramref name="soLuong"/> bài đã lưu đứng sau <paramref name="sau"/>, chỉ gồm bài còn được xem.</summary>
    Task<IReadOnlyList<BaiDaLuu>> DLGetSavedAsync(
        Guid taiKhoanId, ConTroDaLuu? sau, int soLuong, CancellationToken cancellationToken);

    /// <summary>Lấy danh sách tệp đính kèm (<c>loai_doi_tuong = bai_viet</c>) theo danh sách Id bài viết, sắp theo <c>thu_tu_hien_thi</c>.</summary>
    Task<IReadOnlyDictionary<Guid, IReadOnlyList<tep_tin>>> DLGetMediaByPostIdsAsync(
        IReadOnlyCollection<Guid> postIds,
        CancellationToken cancellationToken);

    /// <summary>
    /// Lưu danh sách URL ngoài (http/https) của nội dung mẫu vào bảng <c>tep_tin</c> (dòng "external"). Tệp người dùng tải lên được gắn
    /// bằng <c>IFileLienKet</c>, không đi qua đây.
    /// </summary>
    Task DLAttachMediaUrlsAsync(
        bai_viet post,
        IReadOnlyList<string> mediaUrls,
        string? chuDe,
        DateTime utcNow,
        CancellationToken cancellationToken);

    /// <summary>Đọc hồ sơ công khai (<c>ho_so_nguoi_dung</c>) theo danh sách Id tài khoản.</summary>
    Task<IReadOnlyDictionary<Guid, ho_so_nguoi_dung>> DLGetProfilesByAccountIdsAsync(
        IReadOnlyCollection<Guid> accountIds,
        CancellationToken cancellationToken);

    /// <summary>Các bài viết theo danh sách Id, bỏ qua Id không có. Không bảo đảm thứ tự.</summary>
    Task<IReadOnlyList<bai_viet>> DLFindByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken);

    /// <summary>
    /// Đọc URL ngoài (http/https) của ảnh đại diện lưu dạng dòng "external" trong <c>tep_tin</c>. Tệp lưu ở MinIO/S3 không có trong kết quả:
    /// lấy URL ký qua <c>IFileUrlProvider</c>.
    /// </summary>
    Task<IReadOnlyDictionary<Guid, string>> DLGetAvatarUrlsByFileIdsAsync(
        IReadOnlyCollection<Guid> fileIds,
        CancellationToken cancellationToken);

    /// <summary>Đếm số bài đã đăng của một tài khoản mà <paramref name="nguoiXemId"/> được xem trên bảng tin.</summary>
    Task<int> DLCountByTacGiaAsync(Guid tacGiaId, Guid? nguoiXemId, CancellationToken cancellationToken);

    /// <summary>Bài mới nhất đã đăng của một tài khoản mà <paramref name="nguoiXemId"/> được xem trên bảng tin.</summary>
    Task<IReadOnlyList<bai_viet>> DLGetByTacGiaAsync(
        Guid tacGiaId, Guid? nguoiXemId, int limit, CancellationToken cancellationToken);

    /// <summary>
    /// Trong <paramref name="ids"/>, những bài đã đăng mà <paramref name="nguoiXemId"/> có quyền xem (chế độ hiển thị, theo dõi, chặn).
    /// Vẫn gồm bài người này đã báo cáo: báo cáo chỉ ẩn bài khỏi danh sách, không phải mất quyền.
    /// </summary>
    Task<IReadOnlySet<Guid>> DLFindViewableIdsAsync(
        Guid? nguoiXemId, IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken);

    /// <summary>Xóa mọi lượt lưu của một bài, để xóa được bài (khóa ngoại RESTRICT).</summary>
    Task DLDeleteSavesByPostIdAsync(Guid baiVietId, CancellationToken cancellationToken);
}
