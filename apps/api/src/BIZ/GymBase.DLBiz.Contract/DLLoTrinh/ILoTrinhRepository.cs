using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.DLBiz.Contract.DLLoTrinh;

/// <summary>Đọc và ghi lộ trình cùng thành viên và lịch nhiệm vụ.</summary>
public interface ILoTrinhRepository
{
    /// <summary>Ghi lộ trình, lịch nhiệm vụ, thành viên và xóa nháp của người tạo trong một transaction.</summary>
    Task DLInsertAsync(
        lo_trinh loTrinh,
        IReadOnlyCollection<lich_nhiem_vu> cacDong,
        IReadOnlyCollection<lo_trinh_thanh_vien> thanhVien,
        CancellationToken cancellationToken);

    /// <summary>
    /// Thêm một thành viên; <paramref name="thanhNhom"/> thì đổi lộ trình sang loại nhóm trong cùng transaction.
    /// </summary>
    Task DLInsertThanhVienAsync(lo_trinh_thanh_vien thanhVien, bool thanhNhom, CancellationToken cancellationToken);

    Task<lo_trinh?> DLGetByIdAsync(Guid id, CancellationToken cancellationToken);

    Task<IReadOnlyList<lo_trinh>> DLFindByIdsAsync(IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken);

    /// <summary>Mọi dòng thành viên của một học viên, theo thứ tự được mời.</summary>
    Task<IReadOnlyList<lo_trinh_thanh_vien>> DLFindThanhVienByHocVienAsync(Guid hocVienId, CancellationToken cancellationToken);

    /// <summary>
    /// Ghi câu trả lời lời mời (trạng thái, ngày phản hồi, ngày bắt đầu) chỉ khi dòng còn chờ chấp nhận; false là không ghi.
    /// </summary>
    Task<bool> DLUpdatePhanHoiAsync(lo_trinh_thanh_vien thanhVien, CancellationToken cancellationToken);

    /// <summary>
    /// Trong một transaction: ghi việc đóng lộ trình (trạng thái, lý do, người và lúc đóng), chuyển lời mời đang chờ sang đã
    /// hủy và thành viên đang tham gia sang đã kết thúc (từ lúc đóng). Chỉ ghi khi lộ trình còn đang hoạt động; null là
    /// không ghi gì. Trả các thành viên đã kết thúc và các lời mời vừa bị hủy (cần báo), đọc trong cùng transaction: đọc lỗi thì việc đóng cũng không được ghi,
    /// nên không có chuyện đã đóng mà mất người cần báo.
    /// </summary>
    Task<IReadOnlyList<lo_trinh_thanh_vien>?> DLUpdateDongAsync(lo_trinh loTrinh, CancellationToken cancellationToken);

    /// <summary>
    /// Trong một transaction: ghi tên, ghi chú, mục tiêu, ảnh bìa và phiên bản mới của lộ trình, đóng các dòng lịch
    /// <paramref name="dongDongIds"/> (ngừng, hết hiệu lực sau <paramref name="hieuLucDen"/>, người và lúc sửa lấy của
    /// <paramref name="loTrinh"/>) và thêm <paramref name="dongMoi"/>. Chỉ ghi khi lộ trình còn đang hoạt động và đang ở
    /// <paramref name="phienBanCu"/>; false là không ghi gì.
    /// </summary>
    Task<bool> DLUpdateKeHoachAsync(
        lo_trinh loTrinh,
        int phienBanCu,
        IReadOnlyCollection<Guid> dongDongIds,
        DateOnly hieuLucDen,
        IReadOnlyCollection<lich_nhiem_vu> dongMoi,
        CancellationToken cancellationToken);

    /// <summary>Mọi lộ trình còn đang hoạt động.</summary>
    Task<IReadOnlyList<lo_trinh>> DLFindDangHoatDongAsync(CancellationToken cancellationToken);

    /// <summary>Lộ trình còn đang hoạt động mà ngày kết thúc trước <paramref name="ngay"/>.</summary>
    Task<IReadOnlyList<lo_trinh>> DLFindDangHoatDongKetThucTruocAsync(DateOnly ngay, CancellationToken cancellationToken);

    /// <summary>
    /// Lộ trình do <paramref name="nguoiTaoId"/> tạo, mới tạo trước. Có <paramref name="tuNgay"/>, <paramref name="denNgay"/>
    /// thì chỉ lấy lộ trình có khoảng chạy giao với khoảng đó.
    /// </summary>
    Task<IReadOnlyList<lo_trinh>> DLFindByNguoiTaoAsync(
        Guid nguoiTaoId, TrangThaiLoTrinh? trangThai, DateOnly? tuNgay, DateOnly? denNgay, CancellationToken cancellationToken);

    /// <summary>
    /// Lộ trình do PT <paramref name="ptId"/> tạo và phụ trách (không tính lộ trình tự tạo), mới tạo trước. Có
    /// <paramref name="tuNgay"/>, <paramref name="denNgay"/> thì chỉ lấy lộ trình có khoảng chạy giao với khoảng đó.
    /// </summary>
    Task<IReadOnlyList<lo_trinh>> DLFindByPtAsync(
        Guid ptId, DateOnly? tuNgay, DateOnly? denNgay, CancellationToken cancellationToken);

    /// <summary>Thành viên của các lộ trình, theo thứ tự được mời.</summary>
    Task<IReadOnlyList<lo_trinh_thanh_vien>> DLFindThanhVienAsync(
        IReadOnlyCollection<Guid> loTrinhIds, CancellationToken cancellationToken);

    /// <summary>Mọi dòng lịch của các lộ trình, gồm cả dòng đã đóng.</summary>
    Task<IReadOnlyList<lich_nhiem_vu>> DLFindLichAsync(IReadOnlyCollection<Guid> loTrinhIds, CancellationToken cancellationToken);

    /// <summary>Số check-in đang chờ duyệt theo từng thành viên; thành viên không có thì vắng mặt.</summary>
    Task<IReadOnlyDictionary<Guid, int>> DLCountCheckInChoDuyetAsync(
        IReadOnlyCollection<Guid> thanhVienIds, CancellationToken cancellationToken);

    /// <summary>Số lộ trình đang hoạt động mà PT đang phụ trách.</summary>
    Task<int> DLCountPtDangHoatDongAsync(Guid ptId, CancellationToken cancellationToken);

    /// <summary>Số lộ trình tự tạo của tài khoản, tính cả lộ trình đã đóng.</summary>
    Task<int> DLCountTuTaoAsync(Guid taiKhoanId, CancellationToken cancellationToken);
}
