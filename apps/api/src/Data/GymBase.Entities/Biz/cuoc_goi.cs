using GymBase.Base.Entities;
using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>
/// Một cuộc gọi trong hội thoại. Mọi chuyển <see cref="trang_thai"/> là một câu UPDATE có điều kiện nên hai bên cùng
/// thao tác thì chỉ một bên thắng. Mỗi hội thoại có tối đa một cuộc gọi chưa kết thúc.
/// </summary>
public sealed class cuoc_goi : BaseEntity
{
    public Guid cuoc_tro_chuyen_id { get; set; }

    public Guid nguoi_goi_id { get; set; }

    /// <summary>Mã do client sinh để bấm gọi lại không tạo cuộc thứ hai. Unique cùng nguoi_goi_id.</summary>
    public Guid ma_client { get; set; }

    public LoaiCuocGoi loai { get; set; }

    public TrangThaiCuocGoi trang_thai { get; set; }

    /// <summary>Chỉ có khi <c>trang_thai = ket_thuc</c>.</summary>
    public KetQuaCuocGoi? ket_qua { get; set; }

    public DateTime ngay_tao { get; set; }

    /// <summary>Hạn đổ chuông (UTC); quá hạn mà chưa ai nghe thì thành cuộc gọi nhỡ.</summary>
    public DateTime ngay_het_han { get; set; }

    /// <summary>Lúc có người nghe (UTC).</summary>
    public DateTime? ngay_bat_dau { get; set; }

    public DateTime? ngay_ket_thuc { get; set; }
}
