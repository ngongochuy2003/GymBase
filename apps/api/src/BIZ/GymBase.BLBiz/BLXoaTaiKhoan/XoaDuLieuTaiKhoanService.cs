using GymBase.BLBiz.BLLoTrinh;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLXoaDuLieu;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.TaiKhoan;

namespace GymBase.BLBiz.BLXoaTaiKhoan;

/// <summary>Phần dữ liệu nghiệp vụ của việc xóa tài khoản.</summary>
public sealed class XoaDuLieuTaiKhoanService(
    IXoaDuLieuRepository xoaDuLieu,
    ILoTrinhRepository loTrinhs,
    LoTrinhThongBaoService thongBao,
    NhomChatDongBoService nhomChat,
    TimeProvider timeProvider) : IDuLieuTaiKhoan
{
    private const string LyDoNguoiQuanLyXoa = "Tài khoản người quản lý lộ trình đã bị xóa";
    private const string LyDoKhongConHocVien = "Không còn học viên tham gia";
    private const string TenDaXoa = "Người dùng đã xóa";

    private DateTime UtcNow => timeProvider.GetUtcNow().UtcDateTime;

    public async Task BLRoiLoTrinhAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        foreach (var loTrinh in await xoaDuLieu.DLFindLoTrinhQuanLyAsync(taiKhoanId, cancellationToken))
        {
            var daKetThuc = await DongAsync(loTrinh, LyDoNguoiQuanLyXoa, cancellationToken);
            if (daKetThuc is not null)
            {
                await thongBao.BLBaoDongAsync(loTrinh, daKetThuc);
            }
        }

        foreach (var loTrinh in await xoaDuLieu.DLDeleteThanhVienDangThamGiaAsync(taiKhoanId, UtcNow, cancellationToken))
        {
            var conNguoi = (await loTrinhs.DLFindThanhVienAsync([loTrinh.Id], cancellationToken))
                .Any(t => t.trang_thai is TrangThaiThanhVien.cho_chap_nhan or TrangThaiThanhVien.tham_gia);
            if (!conNguoi && await DongAsync(loTrinh, LyDoKhongConHocVien, cancellationToken) is not null)
            {
                await thongBao.BLBaoTuDongAsync(loTrinh);
            }

            await nhomChat.BLDongBoAsync(loTrinh.Id);
        }
    }

    public Task BLXoaDuLieuAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        xoaDuLieu.DLDeleteDuLieuAsync(taiKhoanId, TenDaXoa, UtcNow, cancellationToken);

    private Task<IReadOnlyList<lo_trinh_thanh_vien>?> DongAsync(lo_trinh loTrinh, string lyDo, CancellationToken cancellationToken) =>
        DongLoTrinhService.GhiDongAsync(
            loTrinhs, loTrinh, TrangThaiLoTrinh.that_bai, lyDo, null, null, UtcNow, cancellationToken);
}
