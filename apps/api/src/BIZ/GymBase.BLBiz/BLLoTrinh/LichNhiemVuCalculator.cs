using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>Tính nhiệm vụ từ lịch của lộ trình. Hàm thuần: không đọc database, không đọc đồng hồ.</summary>
public static class LichNhiemVuCalculator
{
    // V1 mọi lộ trình dùng giờ Asia/Ho_Chi_Minh (N66): UTC+7, không có giờ mùa hè.
    internal static readonly TimeSpan GioVietNam = TimeSpan.FromHours(7);

    private static readonly TimeOnly CuoiNgay = new(23, 59);

    private const int PhutMoSom = 15;

    /// <summary>Ngày theo giờ Việt Nam của một mốc UTC, ví dụ ngày tham gia của thành viên.</summary>
    public static DateOnly BLNgayVietNam(DateTime utc) => DateOnly.FromDateTime(utc + GioVietNam);

    /// <summary>
    /// Nhiệm vụ của thành viên trong <paramref name="ngay"/>, xếp theo giờ dự kiến. Nhiệm vụ đã đóng khung trước lúc tham gia,
    /// hoặc chưa đóng khung lúc lộ trình đóng hay thành viên thôi tham gia, thì không tính, trừ khi đã gửi hoặc đã ghi.
    /// </summary>
    public static IReadOnlyList<NhiemVuTrongNgay> BLTinhNhiemVu(
        LichLoTrinh lich, HoatDongThanhVien thanhVien, DateOnly ngay, DateTimeOffset bayGio)
    {
        var dongTrongNgay = DongTrongNgay(lich, thanhVien, ngay).ToList();
        var gioAnTap = dongTrongNgay.Where(LaAnHoacTap).Select(d => d.gio_du_kien).ToList();
        var hienTai = bayGio.ToOffset(GioVietNam).DateTime;
        var thamGia = thanhVien.ngay_tham_gia + GioVietNam;
        var dung = Som(lich.ngay_dong, thanhVien.ngay_ket_thuc) + GioVietNam;

        var nhiemVu = new List<NhiemVuTrongNgay>();

        foreach (var dong in dongTrongNgay)
        {
            var (moTu, dongLuc) = LaAnHoacTap(dong) ? TinhKhung(dong.gio_du_kien, gioAnTap) : (TimeOnly.MinValue, CuoiNgay);
            var checkIn = thanhVien.check_in.FirstOrDefault(
                c => c.lich_nhiem_vu_id == dong.Id && c.ngay_hoat_dong == ngay && c.trang_thai != TrangThaiNhatKy.nhap);
            // Một ngày ghi nhiều lần thì lấy lần mới nhất, để màn sửa điền đúng số đang dùng.
            var ghiNhan = thanhVien.ghi_nhan
                .Where(g => g.lich_nhiem_vu_id == dong.Id && BLNgayVietNam(g.ngay_do) == ngay)
                .MaxBy(g => g.ngay_do);

            var hetKhung = ngay.ToDateTime(dongLuc).AddMinutes(1);
            var trongThoiGianThamGia = hetKhung > thamGia && (dung is null || hetKhung <= dung);
            if (checkIn is null && ghiNhan is null && !trongThoiGianThamGia)
            {
                continue;
            }

            var trangThai = checkIn is not null ? TrangThaiCheckIn(checkIn.trang_thai)
                : ghiNhan is not null ? TrangThaiNhiemVuTrongNgay.da_ghi
                : hienTai < ngay.ToDateTime(moTu) ? TrangThaiNhiemVuTrongNgay.chua_toi_khung
                : hienTai < hetKhung ? TrangThaiNhiemVuTrongNgay.trong_khung
                : TrangThaiNhiemVuTrongNgay.bo_lo;

            nhiemVu.Add(new NhiemVuTrongNgay(dong, moTu, dongLuc, trangThai, checkIn, ghiNhan));
        }

        return nhiemVu;
    }

    /// <summary>
    /// Số ngày đã qua (không tính hôm nay) trên tổng số ngày của lộ trình, từ 0 đến 1; lộ trình đã đóng thì dừng ở ngày đóng.
    /// </summary>
    public static double BLTinhTienDo(LichLoTrinh lich, DateTimeOffset bayGio)
    {
        var tongSoNgay = lich.ngay_ket_thuc.DayNumber - lich.ngay_bat_dau.DayNumber + 1;
        var daQua = BLNgayVietNam(Som(bayGio.UtcDateTime, lich.ngay_dong)!.Value).DayNumber - lich.ngay_bat_dau.DayNumber;
        return Math.Clamp((double)daQua / tongSoNgay, 0, 1);
    }

    /// <summary>
    /// Tuân thủ kế hoạch từ ngày tham gia, từ 0 đến 1; null khi chưa có nhiệm vụ nào đến hạn. Đến hạn là bữa ăn, buổi tập đã
    /// đóng khung hoặc đã có check-in (đã duyệt hay chưa). Bỏ bữa, nghỉ tập tính 0; tập một phần tính nửa.
    /// </summary>
    public static double? BLTinhTuanThu(LichLoTrinh lich, HoatDongThanhVien thanhVien, DateTimeOffset bayGio)
    {
        var diem = BLTinhNhiemVuDenHan(lich, thanhVien, bayGio)
            .Select(n => DiemTuanThu(n.nhiem_vu.check_in?.ket_qua))
            .ToList();

        return diem.Count == 0 ? null : diem.Average();
    }

    /// <summary>
    /// Bữa ăn, buổi tập đã đến hạn của thành viên: đã đóng khung mà chưa gửi (bỏ lỡ) hoặc đã có check-in. Từ ngày tham gia
    /// (hoặc <paramref name="tuNgay"/> nếu muộn hơn) tới hôm nay, xếp theo ngày rồi giờ dự kiến.
    /// </summary>
    public static IReadOnlyList<(DateOnly ngay, NhiemVuTrongNgay nhiem_vu)> BLTinhNhiemVuDenHan(
        LichLoTrinh lich, HoatDongThanhVien thanhVien, DateTimeOffset bayGio, DateOnly? tuNgay = null)
    {
        var dau = Math.Max(lich.ngay_bat_dau.DayNumber, BLNgayVietNam(thanhVien.ngay_tham_gia).DayNumber);
        dau = Math.Max(dau, tuNgay?.DayNumber ?? dau);
        var cuoi = Math.Min(lich.ngay_ket_thuc.DayNumber, BLNgayVietNam(bayGio.UtcDateTime).DayNumber);

        return Enumerable.Range(dau, Math.Max(0, cuoi - dau + 1))
            .Select(DateOnly.FromDayNumber)
            .SelectMany(ngay => BLTinhNhiemVu(lich, thanhVien, ngay, bayGio).Select(n => (ngay, nhiem_vu: n)))
            .Where(n => LaAnHoacTap(n.nhiem_vu.dong_lich))
            .Where(n => n.nhiem_vu.check_in is not null || n.nhiem_vu.trang_thai == TrangThaiNhiemVuTrongNgay.bo_lo)
            .ToList();
    }

    /// <summary>Tuần của lộ trình chứa <paramref name="ngay"/>; ngày ngoài lộ trình lấy tuần đầu hoặc tuần cuối.</summary>
    public static int BLTinhTuan(LichLoTrinh lich, DateOnly ngay)
    {
        var trongLoTrinh = Math.Clamp(ngay.DayNumber, lich.ngay_bat_dau.DayNumber, lich.ngay_ket_thuc.DayNumber);
        return (trongLoTrinh - lich.ngay_bat_dau.DayNumber) / 7 + 1;
    }

    /// <summary>Chia đều <paramref name="soLanMoiTuan"/> lần (1 đến 7) vào các thứ cố định, 1 là Thứ Hai.</summary>
    public static IReadOnlyList<int> BLChiaThuTrongTuan(int soLanMoiTuan)
    {
        ArgumentOutOfRangeException.ThrowIfLessThan(soLanMoiTuan, 1);
        ArgumentOutOfRangeException.ThrowIfGreaterThan(soLanMoiTuan, 7);
        return Enumerable.Range(0, soLanMoiTuan).Select(i => 1 + i * 7 / soLanMoiTuan).ToList();
    }

    // Mốc sớm hơn trong hai mốc; null là chưa có mốc đó.
    private static DateTime? Som(DateTime? a, DateTime? b) => a is null || b < a ? b ?? a : a;

    private static bool LaAnHoacTap(lich_nhiem_vu dong) => dong.loai_nhiem_vu is LoaiNhiemVu.bua_an or LoaiNhiemVu.buoi_tap;

    // Đóng ở giờ của bữa ăn hoặc buổi tập kế tiếp; trùng giờ thì cùng "kế tiếp" nên dùng chung khung.
    private static (TimeOnly MoTu, TimeOnly DongLuc) TinhKhung(TimeOnly gio, IEnumerable<TimeOnly> gioAnTap)
    {
        var moTu = gio.ToTimeSpan() < TimeSpan.FromMinutes(PhutMoSom) ? TimeOnly.MinValue : gio.AddMinutes(-PhutMoSom);
        var dongLuc = gioAnTap.Where(g => g > gio).DefaultIfEmpty(CuoiNgay).Min();
        return (moTu, dongLuc);
    }

    private static TrangThaiNhiemVuTrongNgay TrangThaiCheckIn(TrangThaiNhatKy trangThai) => trangThai switch
    {
        TrangThaiNhatKy.cho_kiem_tra => TrangThaiNhiemVuTrongNgay.da_gui,
        TrangThaiNhatKy.can_dieu_chinh => TrangThaiNhiemVuTrongNgay.can_bo_sung,
        TrangThaiNhatKy.dat or TrangThaiNhatKy.hoan_thanh => TrangThaiNhiemVuTrongNgay.da_duyet,
        _ => throw new ArgumentOutOfRangeException(nameof(trangThai), trangThai, "Bản nháp không phải check-in đã gửi."),
    };

    private static double DiemTuanThu(KetQuaCheckIn? ketQua) => ketQua switch
    {
        KetQuaCheckIn.da_an or KetQuaCheckIn.da_tap => 1,
        KetQuaCheckIn.tap_mot_phan => 0.5,
        _ => 0,
    };

    // Không xét trang_thai của dòng: dòng đã đóng vẫn là lịch của những ngày cũ, hiệu lực chỉ do khoảng từ–đến quyết định.
    private static IEnumerable<lich_nhiem_vu> DongTrongNgay(LichLoTrinh lich, HoatDongThanhVien thanhVien, DateOnly ngay)
    {
        if (ngay < lich.ngay_bat_dau || ngay > lich.ngay_ket_thuc || ngay < BLNgayVietNam(thanhVien.ngay_tham_gia))
        {
            return [];
        }

        var thu = ((int)ngay.DayOfWeek + 6) % 7 + 1;
        var tuan = BLTinhTuan(lich, ngay);
        return lich.cac_dong
            .Where(d => d.hieu_luc_tu <= ngay && (d.hieu_luc_den is null || ngay <= d.hieu_luc_den))
            .Where(d => d.cac_thu_trong_tuan.Contains(thu))
            .Where(d => d.tuan is null ? (tuan - 1) % d.chu_ky_tuan == 0 : d.tuan == tuan)
            .OrderBy(d => d.gio_du_kien)
            .ThenBy(d => d.loai_nhiem_vu)
            .ThenBy(d => d.Id);
    }
}
