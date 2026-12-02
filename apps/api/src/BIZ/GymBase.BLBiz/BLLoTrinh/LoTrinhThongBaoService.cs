using System.Globalization;
using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.Base.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.ThongBao;
using Microsoft.Extensions.Logging;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>
/// Thông báo của lộ trình. Gọi sau khi nghiệp vụ đã ghi xong nên lỗi chỉ ghi log, không làm request thất bại (người dùng bấm
/// lại sẽ tạo trùng lộ trình hoặc nhận "đã trả lời").
/// </summary>
public sealed class LoTrinhThongBaoService(
    IThongBaoTao thongBaoTao,
    IHoSoNguoiDungRepository hoSos,
    ITaiKhoanHoTenProvider hoTens,
    ILogger<LoTrinhThongBaoService> logger)
{
    private const string LoaiDoiTuong = "lo_trinh";

    /// <summary>Báo lời mời cho từng thành viên đang chờ trả lời.</summary>
    public async Task BLBaoLoiMoiAsync(lo_trinh loTrinh, IReadOnlyCollection<lo_trinh_thanh_vien> thanhVien)
    {
        foreach (var nguoi in thanhVien.Where(t => t.trang_thai == TrangThaiThanhVien.cho_chap_nhan))
        {
            await GuiAsync(loTrinh, async () => new TaoThongBaoRequest(
                nguoi.hoc_vien_id,
                nameof(LoaiThongBao.loi_moi_lo_trinh),
                "Lời mời tham gia lộ trình",
                $"{await TenAsync(loTrinh.nguoi_tao_id)} mời bạn vào lộ trình \"{loTrinh.ten_lo_trinh}\".",
                LoaiDoiTuong,
                loTrinh.Id,
                $"loi_moi_lo_trinh:{loTrinh.Id}"));
        }
    }

    /// <summary>Báo người quản lý khi học viên tham gia hoặc từ chối.</summary>
    public Task BLBaoTraLoiAsync(lo_trinh loTrinh, lo_trinh_thanh_vien thanhVien) => GuiAsync(loTrinh, async () =>
    {
        var cach = thanhVien.trang_thai == TrangThaiThanhVien.tham_gia ? "đã tham gia" : "đã từ chối";
        return new TaoThongBaoRequest(
            loTrinh.nguoi_tao_id,
            nameof(LoaiThongBao.cap_nhat_lo_trinh),
            "Học viên đã trả lời lời mời",
            $"{await TenAsync(thanhVien.hoc_vien_id)} {cach} lộ trình \"{loTrinh.ten_lo_trinh}\".",
            LoaiDoiTuong,
            loTrinh.Id,
            $"tra_loi_loi_moi:{thanhVien.Id}");
    });

    /// <summary>
    /// Báo thành viên đang tham gia (trừ người sửa) rằng lộ trình vừa được sửa. Mã chống trùng theo lộ trình và ngày nên sửa
    /// nhiều lần trong ngày chỉ báo một lần.
    /// </summary>
    public async Task BLBaoSuaAsync(lo_trinh loTrinh, IReadOnlyCollection<lo_trinh_thanh_vien> thanhVien, DateOnly ngay)
    {
        foreach (var nguoi in thanhVien.Where(
            t => t.trang_thai == TrangThaiThanhVien.tham_gia && t.hoc_vien_id != loTrinh.nguoi_tao_id))
        {
            await GuiAsync(loTrinh, () => Task.FromResult(new TaoThongBaoRequest(
                nguoi.hoc_vien_id,
                nameof(LoaiThongBao.cap_nhat_lo_trinh),
                "Lộ trình được cập nhật",
                $"Lộ trình \"{loTrinh.ten_lo_trinh}\" vừa được cập nhật. Thay đổi về lịch, nếu có, áp dụng từ ngày mai.",
                LoaiDoiTuong,
                loTrinh.Id,
                string.Create(CultureInfo.InvariantCulture, $"sua_lo_trinh:{loTrinh.Id}:{ngay:yyyy-MM-dd}"))));
        }
    }

    /// <summary>Báo người quản lý khi lộ trình tự đóng.</summary>
    public Task BLBaoTuDongAsync(lo_trinh loTrinh) => GuiAsync(loTrinh, () => Task.FromResult(new TaoThongBaoRequest(
        loTrinh.nguoi_tao_id,
        nameof(LoaiThongBao.cap_nhat_lo_trinh),
        "Lộ trình đã đóng",
        $"Lộ trình \"{loTrinh.ten_lo_trinh}\" đã đóng: {loTrinh.ly_do_dong}.",
        LoaiDoiTuong,
        loTrinh.Id,
        $"dong_lo_trinh:{loTrinh.Id}")));

    /// <summary>
    /// Báo lộ trình đã đóng (tay hay hết hạn) cho người vừa chuyển sang đã kết thúc và người có lời mời vừa bị hủy, trừ chính
    /// người đóng. Mỗi lộ trình một dòng, không gộp. Không ghi lý do: đó là chữ tự do, có thể có chuyện sức khỏe, mà thông báo hiện cả trên màn hình khóa.
    /// </summary>
    public async Task BLBaoDongAsync(lo_trinh loTrinh, IReadOnlyCollection<lo_trinh_thanh_vien> thanhVien)
    {
        var ketQua = loTrinh.trang_thai == TrangThaiLoTrinh.hoan_thanh ? "hoàn thành" : "thất bại";
        foreach (var nguoi in thanhVien.Where(
            t => t.trang_thai is TrangThaiThanhVien.da_ket_thuc or TrangThaiThanhVien.da_huy
                && t.hoc_vien_id != loTrinh.nguoi_dong_id))
        {
            var noiDung = nguoi.trang_thai == TrangThaiThanhVien.da_huy
                ? $"Lộ trình \"{loTrinh.ten_lo_trinh}\" đã đóng nên lời mời tham gia không còn hiệu lực."
                : $"Lộ trình \"{loTrinh.ten_lo_trinh}\" đã đóng với kết quả {ketQua}.";
            await GuiAsync(loTrinh, () => Task.FromResult(new TaoThongBaoRequest(
                nguoi.hoc_vien_id,
                nameof(LoaiThongBao.cap_nhat_lo_trinh),
                "Lộ trình đã đóng",
                noiDung,
                LoaiDoiTuong,
                loTrinh.Id,
                $"dong_lo_trinh:{loTrinh.Id}")));
        }
    }

    /// <summary>
    /// Báo PT có check-in mới cần duyệt. Chỉ gọi lúc gửi lần đầu: học viên sửa hay gửi lại sau yêu cầu bổ sung đều không báo thêm (adr.md, N76).
    /// </summary>
    public Task BLBaoCheckInAsync(lo_trinh loTrinh, nhat_ky_hoat_dong nhatKy, string tenNhiemVu) =>
        GuiAsync(loTrinh, async () => new TaoThongBaoRequest(
            loTrinh.pt_id!.Value,
            nameof(LoaiThongBao.check_in),
            "Check-in mới",
            $"{await TenAsync(nhatKy.hoc_vien_id)} vừa check-in \"{tenNhiemVu}\" trong lộ trình \"{loTrinh.ten_lo_trinh}\".",
            nameof(LoaiDoiTuongTepTin.nhat_ky_hoat_dong),
            nhatKy.Id,
            $"check_in:{nhatKy.Id}"));

    /// <summary>Báo học viên PT vừa duyệt hoặc yêu cầu bổ sung. Mỗi phiên bản được đánh giá báo một lần.</summary>
    public Task BLBaoDanhGiaAsync(lo_trinh loTrinh, nhat_ky_hoat_dong nhatKy, string tenNhiemVu) =>
        GuiAsync(loTrinh, async () =>
        {
            var duyet = nhatKy.trang_thai == TrangThaiNhatKy.dat;
            var cach = duyet ? "đã duyệt" : "yêu cầu bổ sung";
            return new TaoThongBaoRequest(
                nhatKy.hoc_vien_id,
                nameof(LoaiThongBao.danh_gia),
                duyet ? "Check-in đã được duyệt" : "PT yêu cầu bổ sung check-in",
                $"{await TenAsync(loTrinh.pt_id!.Value)} {cach} check-in \"{tenNhiemVu}\" trong lộ trình \"{loTrinh.ten_lo_trinh}\".",
                nameof(LoaiDoiTuongTepTin.nhat_ky_hoat_dong),
                nhatKy.Id,
                $"danh_gia:{nhatKy.Id}:{nhatKy.phien_ban}");
        });

    private async Task GuiAsync(lo_trinh loTrinh, Func<Task<TaoThongBaoRequest>> tao)
    {
        try
        {
            await thongBaoTao.BLTaoAsync(await tao(), CancellationToken.None);
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Không tạo được thông báo của lộ trình {LoTrinhId}.", loTrinh.Id);
        }
    }

    private async Task<string> TenAsync(Guid taiKhoanId) =>
        (await hoSos.DLFindByTaiKhoanIdsAsync([taiKhoanId], CancellationToken.None)).FirstOrDefault()?.ten_hien_thi
            ?? await hoTens.BLDocHoTenAsync(taiKhoanId, CancellationToken.None)
            ?? string.Empty;
}
