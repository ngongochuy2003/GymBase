using GymBase.Base.Paging;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.DLBiz.Contract.DLLoTrinh;

/// <summary>Một lộ trình trong danh sách theo dõi của Admin, chỉ kèm số thành viên.</summary>
public sealed record DongLoTrinhQuanTri(lo_trinh LoTrinh, int SoThamGia, int SoChoChapNhan);

/// <summary>Đọc danh sách lộ trình cho Admin. Chỉ đọc, không trả mục tiêu, chỉ số hay nhật ký của học viên.</summary>
public interface ILoTrinhQuanTriRepository
{
    /// <summary>Mới tạo trước; <paramref name="trang"/>.search tìm theo tên lộ trình.</summary>
    Task<PagingResult<DongLoTrinhQuanTri>> DLFindAsync(
        TrangThaiLoTrinh? trangThai, LoaiLoTrinh? loai, bool? coPt, PagingRequest trang, CancellationToken cancellationToken);
}
