using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.BLBiz.BLGoiDichVu;
using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.ModuleContracts.DanhMuc;
using GymBase.ModuleContracts.TaiKhoan;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BLHoSo;

/// <summary>Hồ sơ, gói, thiết bị và số liệu hoạt động của một tài khoản cho màn chi tiết của Admin.</summary>
public sealed class HoSoQuanTriService(
    IHoSoNguoiDungRepository hoSos,
    IHoatDongTaiKhoanRepository hoatDongs,
    GoiDichVuQuanTriService gois,
    ITaiKhoanTraCuu taiKhoans,
    IDanhMucTraCuu danhMucs,
    IFileUrlProvider fileUrls,
    ICurrentUser currentUser)
{
    public async Task<HoSoQuanTriDto> BLLayAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        if ((await taiKhoans.BLLayTomTatAsync([taiKhoanId], cancellationToken)).Count == 0)
        {
            throw new NotFoundException("Không tìm thấy người dùng.");
        }

        var hoatDong = await hoatDongs.DLGetAsync(taiKhoanId, cancellationToken);
        return new HoSoQuanTriDto(
            await LayHoSoAsync(taiKhoanId, cancellationToken),
            await gois.BLLayGoiCuaTaiKhoanAsync(taiKhoanId, cancellationToken),
            hoatDong.ThietBis
                .Select(t => new ThietBiQuanTriDto(t.Id, t.nen_tang.ToString(), t.dang_hoat_dong, t.ngay_hoat_dong_cuoi))
                .ToList(),
            hoatDong.SoBaiViet,
            hoatDong.SoLoTrinhQuanLy,
            hoatDong.SoLoTrinhThamGia,
            hoatDong.SoBanBe,
            hoatDong.SoLanBiBaoCao);
    }

    private async Task<HoSoTomTatDto?> LayHoSoAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        if (await hoSos.DLFindByTaiKhoanIdAsync(taiKhoanId, cancellationToken) is not { } hoSo)
        {
            return null;
        }

        var pt = await hoSos.DLFindPtByTaiKhoanIdAsync(taiKhoanId, cancellationToken);
        var adminId = currentUser.UserId ?? throw new UnauthorizedException();
        var anh = hoSo.anh_dai_dien_tep_tin_id is { } anhId
            ? (await fileUrls.BLLayUrlsAsync(adminId, [anhId], cancellationToken)).GetValueOrDefault(anhId)?.Url
            : null;
        return new HoSoTomTatDto(
            hoSo.loai_nguoi_dung.ToString(),
            hoSo.ten_hien_thi,
            hoSo.ten_nguoi_dung,
            anh,
            hoSo.gioi_thieu,
            hoSo.khu_vuc_hoat_dong_id is { } khuVuc ? await danhMucs.BLTimTenDayDuTheoIdAsync(khuVuc, cancellationToken) : null,
            pt?.trang_thai_xac_minh.ToString(),
            hoSo.ngay_tao);
    }
}
