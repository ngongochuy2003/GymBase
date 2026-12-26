using GymBase.Entities.Biz.Enums;

namespace GymBase.DLBiz.Contract.DLThongKe;

/// <summary>Số liệu tổng hợp cho trang tổng quan. Không trả dữ liệu sức khỏe của từng người. Các mốc thời gian là UTC.</summary>
public interface IThongKeRepository
{
    Task<IReadOnlyDictionary<LoaiNguoiDung, int>> DLCountLoaiNguoiDungAsync(CancellationToken cancellationToken);

    /// <summary>Số PT (gồm <c>ca_hai</c>) theo trạng thái xác minh.</summary>
    Task<IReadOnlyDictionary<TrangThaiXacMinh, int>> DLCountPtAsync(CancellationToken cancellationToken);

    /// <param name="sapHetHanTruoc">Gói có hạn trước mốc này được tính là sắp hết hạn.</param>
    Task<IReadOnlyList<SoLieuGoi>> DLCountGoiAsync(DateTime bayGio, DateTime sapHetHanTruoc, CancellationToken cancellationToken);

    Task<SoLieuLoTrinh> DLCountLoTrinhAsync(DateTime tu, CancellationToken cancellationToken);

    Task<SoLieuNoiDung> DLCountNoiDungAsync(DateTime tu, CancellationToken cancellationToken);

    Task<SoLieuViecCho> DLCountViecChoAsync(CancellationToken cancellationToken);

    /// <summary>Việc nên làm trước: báo cáo nghiêm trọng, rồi việc chờ lâu nhất.</summary>
    Task<IReadOnlyList<ViecCanXuLy>> DLGetViecCanXuLyAsync(int soLuong, CancellationToken cancellationToken);

    /// <summary>Bài viết mới theo ngày giờ Việt Nam; ngày không có thì vắng mặt.</summary>
    Task<IReadOnlyDictionary<DateOnly, int>> DLCountBaiVietTheoNgayAsync(DateTime tu, CancellationToken cancellationToken);

    /// <summary>Lượt check-in ăn uống, tập luyện theo ngày hoạt động.</summary>
    Task<IReadOnlyDictionary<DateOnly, int>> DLCountCheckInTheoNgayAsync(DateOnly tu, CancellationToken cancellationToken);

    /// <summary>Số học viên theo mục tiêu tập luyện (Id danh mục), nhiều nhất trước.</summary>
    Task<IReadOnlyDictionary<Guid, int>> DLCountMucTieuAsync(int soLuong, CancellationToken cancellationToken);

    /// <summary>Số thiết bị đang hoạt động theo nền tảng.</summary>
    Task<IReadOnlyDictionary<NenTang, int>> DLCountThietBiAsync(CancellationToken cancellationToken);
}
