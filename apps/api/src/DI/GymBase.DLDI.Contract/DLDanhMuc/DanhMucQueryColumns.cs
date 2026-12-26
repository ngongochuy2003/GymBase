using GymBase.Base.Paging;
using GymBase.Entities.DI;

namespace GymBase.DLDI.Contract.DLDanhMuc;

/// <summary>Các cột của <c>danh_muc</c> mà client được sort và filter.</summary>
public static class DanhMucQueryColumns
{
    public static QueryColumns<danh_muc> Allowed { get; } = new QueryColumns<danh_muc>()
        .Add(e => e.ma_dinh_danh)
        .Add(e => e.ma)
        .Add(e => e.ten)
        .Add(e => e.cap)
        .Add(e => e.danh_muc_cap_tren_id)
        .Add(e => e.tinh_trang)
        .Add(e => e.ngay_tao);
}
