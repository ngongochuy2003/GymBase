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
                $"{await TenAsync(loTrinh.nguoi_tao_id)} mời bạn tham gia lộ trình",
                $"\"{loTrinh.ten_lo_trinh}\" đang chờ bạn trả lời.",
                LoaiDoiTuong,
                loTrinh.Id,
                $"loi_moi_lo_trinh:{loTrinh.Id}"));
        }
    }

    /// <summary>Báo người quản lý khi học viên tham gia hoặc từ chối.</summary>
    public Task BLBaoTraLoiAsync(lo_trinh loTrinh, lo_trinh_thanh_vien thanhVien) => GuiAsync(loTrinh, async () =>
    {
        var ten = await TenAsync(thanhVien.hoc_vien_id);
        var tieuDe = thanhVien.trang_thai == TrangThaiThanhVien.tham_gia
            ? $"{ten} đã tham gia lộ trình"
            : $"{ten} đã từ chối lời mời";
        return new TaoThongBaoRequest(
            loTrinh.nguoi_tao_id,
            nameof(LoaiThongBao.cap_nhat_lo_trinh),
            tieuDe,
            $"\"{loTrinh.ten_lo_trinh}\".",
            LoaiDoiTuong,
            loTrinh.Id,
            $"tra_loi_loi_moi:{thanhVien.Id}");
    });

    /// <summary>
    /// Báo thành viên đang tham gia (trừ người sửa) rằng lộ trình vừa được sửa. Mã chống trùng theo lộ trình và ngày nên sửa
    /// nhiều lần trong ngày chỉ báo một lần. Chỉ đổi tên, ghi chú, ảnh bìa, mục tiêu (<paramref name="doiLich"/> là false) có mã
    /// riêng, để không nuốt thông báo đổi lịch sau đó trong ngày.
    /// </summary>
    public async Task BLBaoSuaAsync(
        lo_trinh loTrinh, IReadOnlyCollection<lo_trinh_thanh_vien> thanhVien, DateOnly ngay, bool doiLich)
    {
        var noiDung = doiLich ? "Lịch mới áp dụng từ ngày mai." : "Thông tin lộ trình đã thay đổi, lịch giữ nguyên.";
        var maViec = doiLich ? "sua_lo_trinh" : "sua_thong_tin_lo_trinh";
        foreach (var nguoi in thanhVien.Where(
            t => t.trang_thai == TrangThaiThanhVien.tham_gia && t.hoc_vien_id != loTrinh.nguoi_tao_id))
        {
            await GuiAsync(loTrinh, () => Task.FromResult(new TaoThongBaoRequest(
                nguoi.hoc_vien_id,
                nameof(LoaiThongBao.cap_nhat_lo_trinh),
                $"\"{loTrinh.ten_lo_trinh}\" vừa được cập nhật",
                noiDung,
                LoaiDoiTuong,
                loTrinh.Id,
                string.Create(CultureInfo.InvariantCulture, $"{maViec}:{loTrinh.Id}:{ngay:yyyy-MM-dd}"))));
        }
    }

    /// <summary>Báo người quản lý khi lộ trình tự đóng.</summary>
    public Task BLBaoTuDongAsync(lo_trinh loTrinh) => GuiAsync(loTrinh, () => Task.FromResult(new TaoThongBaoRequest(
        loTrinh.nguoi_tao_id,
        nameof(LoaiThongBao.cap_nhat_lo_trinh),
        $"\"{loTrinh.ten_lo_trinh}\" đã tự đóng",
        $"{loTrinh.ly_do_dong}.",
        LoaiDoiTuong,
        loTrinh.Id,
        $"dong_lo_trinh:{loTrinh.Id}")));

    /// <summary>
    /// Báo lộ trình đã đóng (tay hay hết hạn) cho người vừa chuyển sang đã kết thúc và người có lời mời vừa bị hủy, trừ chính
    /// người đóng. Mỗi lộ trình một dòng, không gộp. Không ghi lý do: đó là chữ tự do, có thể có chuyện sức khỏe, mà thông báo hiện cả trên màn hình khóa.
    /// </summary>
    public async Task BLBaoDongAsync(lo_trinh loTrinh, IReadOnlyCollection<lo_trinh_thanh_vien> thanhVien)
    {
        // Thất bại cũng chỉ nói "đã kết thúc": thông báo hiện cả trên màn hình khóa.
        var tieuDeKetQua = loTrinh.trang_thai == TrangThaiLoTrinh.hoan_thanh
            ? "Lộ trình đã hoàn thành"
            : "Lộ trình đã kết thúc";
        foreach (var nguoi in thanhVien.Where(
            t => t.trang_thai is TrangThaiThanhVien.da_ket_thuc or TrangThaiThanhVien.da_huy
                && t.hoc_vien_id != loTrinh.nguoi_dong_id))
        {
            var huy = nguoi.trang_thai == TrangThaiThanhVien.da_huy;
            var tieuDe = huy ? "Lời mời không còn hiệu lực" : tieuDeKetQua;
            var noiDung = huy
                ? $"\"{loTrinh.ten_lo_trinh}\" đã đóng nên lời mời tham gia không còn hiệu lực."
                : $"\"{loTrinh.ten_lo_trinh}\".";
            await GuiAsync(loTrinh, () => Task.FromResult(new TaoThongBaoRequest(
                nguoi.hoc_vien_id,
                nameof(LoaiThongBao.cap_nhat_lo_trinh),
                tieuDe,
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
            $"{await TenAsync(nhatKy.hoc_vien_id)} vừa check-in",
            $"{tenNhiemVu} · \"{loTrinh.ten_lo_trinh}\". Bấm để xem và duyệt.",
            nameof(LoaiDoiTuongTepTin.nhat_ky_hoat_dong),
            nhatKy.Id,
            $"check_in:{nhatKy.Id}"));

    /// <summary>Báo học viên PT vừa duyệt hoặc yêu cầu bổ sung. Mỗi phiên bản được đánh giá báo một lần.</summary>
    public Task BLBaoDanhGiaAsync(lo_trinh loTrinh, nhat_ky_hoat_dong nhatKy, string tenNhiemVu) =>
        GuiAsync(loTrinh, async () =>
        {
            var duyet = nhatKy.trang_thai == TrangThaiNhatKy.dat;
            var pt = await TenAsync(loTrinh.pt_id!.Value);
            return new TaoThongBaoRequest(
                nhatKy.hoc_vien_id,
                nameof(LoaiThongBao.danh_gia),
                duyet ? $"{pt} đã duyệt check-in của bạn" : $"{pt} cần bạn bổ sung check-in",
                duyet
                    ? $"{tenNhiemVu} · \"{loTrinh.ten_lo_trinh}\"."
                    : $"{tenNhiemVu} · \"{loTrinh.ten_lo_trinh}\". Bấm để xem {pt} cần gì.",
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
