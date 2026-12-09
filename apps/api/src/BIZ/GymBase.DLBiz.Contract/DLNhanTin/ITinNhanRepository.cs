using GymBase.Base.Crud;
using GymBase.Entities.Biz;

namespace GymBase.DLBiz.Contract.DLNhanTin;

public interface ITinNhanRepository : IBaseRepository<tin_nhan>
{
    Task<tin_nhan?> DLFindByClientKeyAsync(
        Guid nguoiGuiId,
        Guid maTinNhanClient,
        CancellationToken cancellationToken);

    /// <summary>Một trang lịch sử (kể cả tin đã thu hồi, để app hiện dòng "đã thu hồi"), tăng dần theo thu_tu; <paramref name="truocThuTu"/> là mốc phân trang.</summary>
    Task<IReadOnlyList<tin_nhan>> DLGetTheoCuocTroChuyenAsync(
        Guid cuocTroChuyenId,
        int limit,
        long? truocThuTu,
        CancellationToken cancellationToken);

    /// <summary>
    /// Các tin (kể cả đã xóa) có thu_tu_thay_doi lớn hơn <paramref name="sau"/>, tăng dần theo thu_tu_thay_doi,
    /// tối đa <paramref name="limit"/> dòng.
    /// </summary>
    Task<IReadOnlyList<tin_nhan>> DLGetThayDoiAsync(
        Guid cuocTroChuyenId,
        long sau,
        int limit,
        CancellationToken cancellationToken);

    Task<tin_nhan?> DLFindTinCuoiAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken);

    /// <summary>Tin cuối (chưa xóa) của từng hội thoại; hội thoại chưa có tin thì vắng mặt.</summary>
    Task<IReadOnlyDictionary<Guid, tin_nhan>> DLGetTinCuoiNhieuAsync(
        IReadOnlyCollection<Guid> cuocTroChuyenIds,
        CancellationToken cancellationToken);

    /// <summary>Số tin chưa đọc của tài khoản theo từng hội thoại; hội thoại không có tin chưa đọc thì vắng mặt.</summary>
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
        CancellationToken cancellationToken);
}
