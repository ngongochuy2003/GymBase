using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.BLBiz.BLTruyCap;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.DanhMuc;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>Lấy nội dung một lộ trình đã có để soạn lộ trình mới (nút "Nhập từ" ở PT-02).</summary>
public sealed class LoTrinhSaoChepService(
    ILoTrinhRepository loTrinhs,
    TruyCapService truyCap,
    IDanhMucTraCuu danhMuc,
    IFileLienKet fileLienKet,
    IFileUrlProvider fileUrls,
    ICurrentUser currentUser)
{
    /// <summary>
    /// Nội dung của lộ trình <paramref name="id"/> (đang hoạt động hay đã đóng đều được) ở bản kế hoạch mới nhất, mọi tuần.
    /// Ảnh được chép thành tệp mới chưa gắn vào đâu để lộ trình mới dùng; không gồm học viên và ngày bắt đầu.
    /// </summary>
    public async Task<LoTrinhSaoChepDto> BLSaoChepAsync(Guid id, CancellationToken cancellationToken)
    {
        var taiKhoanId = currentUser.UserId ?? throw new UnauthorizedException();
        var loTrinh = await loTrinhs.DLGetByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lộ trình.");
        truyCap.BLKiemTraNguoiQuanLy(loTrinh, taiKhoanId, "Chỉ người quản lý lộ trình nhập lại được.");

        var dong = (await loTrinhs.DLFindLichAsync([id], cancellationToken))
            .Where(d => d.hieu_luc_den is null)
            .ToList();
        var anhGoc = NoiDungDeSoan.AnhCua(dong).Append(loTrinh.anh_bia_tep_tin_id).OfType<Guid>().Distinct().ToList();
        var banChep = await fileLienKet.BLSaoChepAsync(
            taiKhoanId, new DoiTuongTep(nameof(LoaiDoiTuongTepTin.lo_trinh), id), anhGoc, cancellationToken);
        var urls = await fileUrls.BLLayUrlsAsync(taiKhoanId, banChep.Values.ToList(), cancellationToken);
        Guid? Doi(Guid? anhId) => anhId is { } a && banChep.TryGetValue(a, out var moi) ? moi : null;
        string? Url(Guid? anhId) => anhId is { } a && urls.TryGetValue(a, out var url) ? url.Url : null;
        var noiDung = NoiDungDeSoan.Dung(dong, Doi, Url);
        var anhBia = Doi(loTrinh.anh_bia_tep_tin_id);

        return new LoTrinhSaoChepDto(
            loTrinh.ten_lo_trinh,
            await MucTieuConDungAsync(loTrinh.muc_tieu_id, cancellationToken),
            loTrinh.mo_ta,
            anhBia,
            Url(anhBia),
            LoTrinhService.SoTuan(loTrinh),
            noiDung.BuaAn,
            noiDung.LichTap,
            noiDung.CanNangMoiTuan,
            noiDung.AnhMoiMayTuan);
    }

    // Mục tiêu đã ẩn khỏi danh mục thì không dùng cho lộ trình mới được nên để trống.
    private async Task<string?> MucTieuConDungAsync(Guid? mucTieuId, CancellationToken cancellationToken)
    {
        if (mucTieuId is not { } idMucTieu
            || await danhMuc.BLTimMaTheoIdAsync(idMucTieu, cancellationToken) is not { } ma)
        {
            return null;
        }

        return await danhMuc.BLTimIdDangDungAsync(LoTrinhService.MucTieuTapLuyen, ma, cancellationToken) is null ? null : ma;
    }
}
