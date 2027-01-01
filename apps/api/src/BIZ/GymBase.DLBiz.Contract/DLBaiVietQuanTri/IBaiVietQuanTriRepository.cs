using GymBase.Base.Paging;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.DLBiz.Contract.DLBaiVietQuanTri;

/// <summary>Một bài viết trong danh sách quản trị kèm số tương tác và số báo cáo chưa xử lý.</summary>
public sealed record DongBaiViet(bai_viet BaiViet, int SoLuotThich, int SoBinhLuan, int SoBaoCaoMo);

/// <summary>Nội dung bị báo cáo, đọc từ bảng tương ứng với loại đối tượng.</summary>
/// <param name="ChuSoHuuId">Người đăng, người gửi hoặc chính tài khoản bị báo cáo.</param>
/// <param name="DangHien">false khi nội dung đã bị ẩn, gỡ hoặc xóa.</param>
public sealed record NoiDungBiBaoCao(
    LoaiDoiTuongBaoCao Loai, Guid Id, Guid ChuSoHuuId, string? NoiDung, bool DangHien, Guid? BaiVietId, IReadOnlyList<Guid> TepTinIds);

/// <summary>Truy vấn bài viết, bình luận và nội dung bị báo cáo cho màn quản trị, gồm cả nội dung đã ẩn và riêng tư.</summary>
public interface IBaiVietQuanTriRepository
{
    /// <summary>Mới nhất trước; <paramref name="trang"/>.search tìm trong nội dung.</summary>
    Task<PagingResult<DongBaiViet>> DLFindBaiVietAsync(
        TrangThaiBaiViet? trangThai, Guid? tacGiaId, PagingRequest trang, CancellationToken cancellationToken);

    /// <summary>Bình luận mới nhất trước, gồm cả bình luận đã ẩn (<c>ngay_xoa</c> khác null).</summary>
    Task<PagingResult<tuong_tac_bai_viet>> DLFindBinhLuanAsync(
        Guid? baiVietId, bool? dangHien, PagingRequest trang, CancellationToken cancellationToken);

    /// <summary>Nội dung của các đối tượng cùng một loại; đối tượng không còn trong database thì vắng mặt.</summary>
    Task<IReadOnlyList<NoiDungBiBaoCao>> DLFindNoiDungBiBaoCaoAsync(
        LoaiDoiTuongBaoCao loai, IReadOnlyCollection<Guid> ids, CancellationToken cancellationToken);

    /// <summary>
    /// Người này có thể đã thấy nội dung hay không, để nhận báo cáo: bài nháp và bài riêng tư (cùng bình luận trong đó) thì không,
    /// tin nhắn thì chỉ người từng ở trong hội thoại. Không xét chặn, bỏ theo dõi hay rời nhóm: người vừa làm vậy vẫn báo cáo được.
    /// </summary>
    Task<bool> DLExistsNoiDungCoTheThayAsync(LoaiDoiTuongBaoCao loai, Guid id, Guid nguoiXemId, CancellationToken cancellationToken);
}
