using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.ModuleContracts.TaiKhoan;

namespace GymBase.BLBiz.BLNguoiDung;

/// <summary>Đổi Id tài khoản thành tên để hiển thị ở trang quản trị: ưu tiên tên trên hồ sơ, chưa có hồ sơ thì họ tên tài khoản.</summary>
public sealed class NguoiDungNganService(ITaiKhoanTraCuu taiKhoans, IHoSoNguoiDungRepository hoSos)
{
    /// <summary>Tài khoản không còn thì vắng mặt trong kết quả.</summary>
    public async Task<IReadOnlyDictionary<Guid, NguoiDungNganDto>> BLLayAsync(IEnumerable<Guid?> ids, CancellationToken cancellationToken)
    {
        var canLay = ids.OfType<Guid>().Distinct().ToList();
        if (canLay.Count == 0)
        {
            return new Dictionary<Guid, NguoiDungNganDto>();
        }

        var cacTaiKhoan = await taiKhoans.BLLayTomTatAsync(canLay, cancellationToken);
        var tenHoSo = (await hoSos.DLFindByTaiKhoanIdsAsync(canLay, cancellationToken))
            .ToDictionary(h => h.tai_khoan_id, h => h.ten_hien_thi);
        return cacTaiKhoan.Values.ToDictionary(
            t => t.Id,
            t => new NguoiDungNganDto(t.Id, tenHoSo.GetValueOrDefault(t.Id) ?? t.HoTen, t.Email, t.DangHoatDong));
    }
}
