using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.DLBiz.Contract.DLChanTaiKhoan;
using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.DLBiz.Contract.DLTheoDoi;
using GymBase.ModuleContracts.DanhMuc;

namespace GymBase.BLBiz.BLPt;

/// <summary>
/// Tìm kiếm & lọc danh sách PT công khai (gồm cả <c>ca_hai</c>) theo khu vực 2 cấp, kinh nghiệm và chuyên môn.
/// </summary>
public sealed class PtService(
    IHoSoNguoiDungRepository hoSoRepository,
    IChanTaiKhoanRepository chanRepository,
    ITheoDoiRepository theoDoiRepository,
    IDanhMucTraCuu danhMucTraCuu,
    ICurrentUser currentUser)
{
    private const string KhuVuc = "khu_vuc";

    public async Task<PagingResult<PtTomTatDto>> BLTimPtAsync(
        string? maTinhThanh,
        string? maPhuongXa,
        string? kinhNghiem,
        string? chuyenMon,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var viewerId = currentUser.UserId ?? throw new UnauthorizedException();

        IReadOnlyCollection<Guid>? khuVucIds = null;
        if (!string.IsNullOrWhiteSpace(maPhuongXa))
        {
            var phuongId = await danhMucTraCuu.BLTimIdDangDungAsync(KhuVuc, maPhuongXa.Trim(), cancellationToken);
            if (!phuongId.HasValue)
            {
                return new PagingResult<PtTomTatDto>([], Math.Max(1, page), Math.Clamp(pageSize, 1, 50), 0);
            }

            khuVucIds = [phuongId.Value];
        }
        else if (!string.IsNullOrWhiteSpace(maTinhThanh))
        {
            var tinhVaConIds = await danhMucTraCuu.BLLayIdVaConDangDungAsync(
                KhuVuc,
                maTinhThanh.Trim(),
                cancellationToken);
            if (tinhVaConIds.Count == 0)
            {
                return new PagingResult<PtTomTatDto>([], Math.Max(1, page), Math.Clamp(pageSize, 1, 50), 0);
            }

            khuVucIds = tinhVaConIds;
        }

        var chanNhauIds = await chanRepository.DLGetChanHaiChieuIdsAsync(viewerId, cancellationToken);
        var safePage = Math.Max(1, page);
        var safeSize = Math.Clamp(pageSize, 1, 50);

        var (items, total) = await hoSoRepository.DLTimPtAsync(
            khuVucIds,
            kinhNghiem?.Trim().ToLowerInvariant(),
            chuyenMon,
            chanNhauIds,
            safePage,
            safeSize,
            cancellationToken);

        var dtos = new List<PtTomTatDto>(items.Count);
        foreach (var (hoSo, pt) in items)
        {
            var maKhuVuc = hoSo.khu_vuc_hoat_dong_id.HasValue
                ? await danhMucTraCuu.BLTimMaTheoIdAsync(hoSo.khu_vuc_hoat_dong_id.Value, cancellationToken)
                : null;
            var tenKhuVuc = hoSo.khu_vuc_hoat_dong_id.HasValue
                ? await danhMucTraCuu.BLTimTenDayDuTheoIdAsync(hoSo.khu_vuc_hoat_dong_id.Value, cancellationToken)
                : null;
            var nguoiTheoDoiIds = await theoDoiRepository.DLGetNguoiTheoDoiIdsAsync(hoSo.tai_khoan_id, cancellationToken);

            dtos.Add(new PtTomTatDto(
                hoSo.tai_khoan_id,
                hoSo.ten_hien_thi,
                hoSo.ten_nguoi_dung,
                hoSo.anh_dai_dien_tep_tin_id,
                hoSo.gioi_thieu,
                maKhuVuc,
                pt.chuyen_mon,
                pt.so_nam_kinh_nghiem,
                pt.hinh_thuc_huan_luyen?.ToString(),
                pt.trang_thai_xac_minh.ToString(),
                tenKhuVuc,
                nguoiTheoDoiIds.Count));
        }

        return new PagingResult<PtTomTatDto>(dtos, safePage, safeSize, total);
    }
}
