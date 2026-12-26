using GymBase.Base.Paging;
using GymBase.BLBiz.BLNguoiDung;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>Danh sách lộ trình cho Admin theo dõi, chỉ đọc.</summary>
public sealed class LoTrinhQuanTriService(ILoTrinhQuanTriRepository loTrinhs, NguoiDungNganService nguoiDungs)
{
    /// <param name="coPt">true: do PT tạo; false: học viên tự tạo; null: cả hai.</param>
    public async Task<PagingResult<LoTrinhQuanTriDto>> BLLayDanhSachAsync(
        string? trangThai, string? loai, bool? coPt, PagingRequest trang, CancellationToken cancellationToken)
    {
        var ketQua = await loTrinhs.DLFindAsync(
            ThamSoQuery.DocEnum<TrangThaiLoTrinh>(trangThai, "trang_thai"),
            ThamSoQuery.DocEnum<LoaiLoTrinh>(loai, "loai_lo_trinh"),
            coPt,
            trang.Normalize(),
            cancellationToken);
        var nguois = await nguoiDungs.BLLayAsync(
            ketQua.data.SelectMany(d => new[] { d.LoTrinh.pt_id, d.LoTrinh.nguoi_tao_id }), cancellationToken);

        return ketQua.Map(d => new LoTrinhQuanTriDto(
            d.LoTrinh.Id,
            d.LoTrinh.ten_lo_trinh,
            d.LoTrinh.loai_lo_trinh.ToString(),
            d.LoTrinh.trang_thai.ToString(),
            d.LoTrinh.pt_id is { } pt ? nguois.GetValueOrDefault(pt) : null,
            nguois.GetValueOrDefault(d.LoTrinh.nguoi_tao_id),
            d.SoThamGia,
            d.SoChoChapNhan,
            d.LoTrinh.ngay_bat_dau,
            d.LoTrinh.ngay_ket_thuc,
            d.LoTrinh.ngay_tao));
    }
}
