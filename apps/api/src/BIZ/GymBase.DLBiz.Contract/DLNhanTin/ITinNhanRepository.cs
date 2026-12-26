using GymBase.Base.Crud;
using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLNhanTin;

public interface ITinNhanRepository : IBaseRepository<tin_nhan>
{
    /// <summary>Các tin theo Id (kể cả đã thu hồi); Id không có thì vắng mặt.</summary>
    Task<IReadOnlyList<tin_nhan>> DLFindByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken);

    /// <summary>Cảm xúc đã thả vào các tin.</summary>
    Task<IReadOnlyList<cam_xuc_tin_nhan>> DLGetCamXucAsync(
        IReadOnlyCollection<Guid> tinNhanIds, CancellationToken cancellationToken);

    /// <summary>Đặt cảm xúc của một người vào một tin; <paramref name="camXuc"/> null là bỏ.</summary>
    Task DLSetCamXucAsync(
        Guid tinNhanId, Guid taiKhoanId, string? camXuc, DateTime ngayTao, CancellationToken cancellationToken);

    Task<tin_nhan?> DLFindByClientKeyAsync(
        Guid nguoiGuiId,
        Guid maTinNhanClient,
        CancellationToken cancellationToken);

    /// <summary>
    /// Một trang lịch sử (kể cả tin đã thu hồi, để app hiện dòng "đã thu hồi"), tăng dần theo thu_tu; <paramref name="truocThuTu"/>
    /// là mốc phân trang. Chỉ tin có <c>thu_tu</c> lớn hơn <paramref name="thuTuVao"/> (người vào nhóm muộn không thấy tin cũ).
    /// </summary>
    Task<IReadOnlyList<tin_nhan>> DLGetTheoCuocTroChuyenAsync(
        Guid cuocTroChuyenId,
        int limit,
        long? truocThuTu,
        long thuTuVao,
        CancellationToken cancellationToken);

    /// <summary>
    /// Tin ảnh hoặc video chưa thu hồi, mới nhất trước (giảm dần theo thu_tu); <paramref name="truocThuTu"/> là mốc
    /// phân trang. Chỉ tin có <c>thu_tu</c> lớn hơn <paramref name="thuTuVao"/>.
    /// </summary>
    Task<IReadOnlyList<tin_nhan>> DLGetTepAnhVideoAsync(
        Guid cuocTroChuyenId,
        int limit,
        long? truocThuTu,
        long thuTuVao,
        CancellationToken cancellationToken);

    /// <summary>
    /// Các tin (kể cả đã xóa) có thu_tu_thay_doi lớn hơn <paramref name="sau"/>, tăng dần theo thu_tu_thay_doi,
    /// tối đa <paramref name="limit"/> dòng; chỉ tin có <c>thu_tu</c> lớn hơn <paramref name="thuTuVao"/>.
    /// </summary>
    Task<IReadOnlyList<tin_nhan>> DLGetThayDoiAsync(
        Guid cuocTroChuyenId,
        long sau,
        long thuTuVao,
        int limit,
        CancellationToken cancellationToken);

    Task<tin_nhan?> DLFindTinCuoiAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken);

    /// <summary>Tin cuối (chưa xóa) của từng hội thoại; hội thoại chưa có tin thì vắng mặt.</summary>
    Task<IReadOnlyDictionary<Guid, tin_nhan>> DLGetTinCuoiNhieuAsync(
        IReadOnlyCollection<Guid> cuocTroChuyenIds,
        CancellationToken cancellationToken);

    /// <summary>
    /// Số tin chưa đọc của tài khoản theo từng hội thoại (không tính tin trước <c>thu_tu_vao</c> của người đó); hội thoại
    /// không có tin chưa đọc thì vắng mặt.
    /// </summary>
    Task<IReadOnlyDictionary<Guid, int>> DLCountChuaDocNhieuAsync(
        Guid taiKhoanId,
        IReadOnlyCollection<Guid> cuocTroChuyenIds,
        CancellationToken cancellationToken);

    Task<int> DLCountCuaNguoiGuiAsync(
        Guid cuocTroChuyenId,
        Guid nguoiGuiId,
        CancellationToken cancellationToken);

    /// <summary>Số tin (kể cả đã xóa) người gửi đã gửi từ mốc <paramref name="tuNgay"/> trở đi, ở mọi hội thoại.</summary>
    Task<int> DLCountGuiTuAsync(Guid nguoiGuiId, DateTime tuNgay, CancellationToken cancellationToken);

    Task<int> DLCountChuaDocAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        DateTime? ngayDocDen,
        long thuTuVao,
        CancellationToken cancellationToken);
}
