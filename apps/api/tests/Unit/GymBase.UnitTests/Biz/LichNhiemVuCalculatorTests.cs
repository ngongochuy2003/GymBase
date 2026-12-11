using GymBase.BLBiz.BLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.UnitTests.Biz;

/// <summary>Bộ tính lịch nhiệm vụ: hàm thuần, ngày giờ trong test là giờ Việt Nam.</summary>
public class LichNhiemVuCalculatorTests
{
    /// <summary>Thứ Tư, để tuần của lộ trình lệch với tuần lịch.</summary>
    private static readonly DateOnly BatDau = new(2026, 12, 2);

    /// <summary>4 tuần: 02/12 đến 29/12.</summary>
    private static readonly DateOnly KetThuc = new(2026, 12, 29);

    private static DateOnly Ngay(int day) => new(2026, 12, day);

    private static DateTimeOffset Luc(int day, int gio, int phut = 0, int giay = 0) =>
        new(2026, 12, day, gio, phut, giay, TimeSpan.FromHours(7));

    private static lich_nhiem_vu Dong(
        string gio,
        LoaiNhiemVu loai = LoaiNhiemVu.bua_an,
        int[]? thu = null,
        int? tuan = null,
        int chuKy = 1,
        DateOnly? tu = null,
        DateOnly? den = null) =>
        new()
        {
            Id = Guid.CreateVersion7(),
            loai_nhiem_vu = loai,
            tieu_de = $"{loai} {gio}",
            gio_du_kien = TimeOnly.Parse(gio, System.Globalization.CultureInfo.InvariantCulture),
            cac_thu_trong_tuan = [.. thu ?? [1, 2, 3, 4, 5, 6, 7]],
            tuan = tuan,
            chu_ky_tuan = chuKy,
            hieu_luc_tu = tu ?? BatDau,
            hieu_luc_den = den,
        };

    private static LichLoTrinh Lich(params lich_nhiem_vu[] dong) => new(BatDau, KetThuc, null, dong);

    private static HoatDongThanhVien ThanhVien(
        int thamGia = 2,
        nhat_ky_hoat_dong[]? checkIn = null,
        chi_so_co_the[]? ghiNhan = null) =>
        new(Utc(thamGia, 0), null, checkIn ?? [], ghiNhan ?? []);

    /// <summary>Mốc UTC ứng với giờ Việt Nam đã cho.</summary>
    private static DateTime Utc(int day, int gio, int phut = 0) => Luc(day, gio, phut).UtcDateTime;

    private static IReadOnlyList<NhiemVuTrongNgay> NhiemVu(
        LichLoTrinh lich, int ngay, HoatDongThanhVien? thanhVien = null, DateTimeOffset? bayGio = null) =>
        LichNhiemVuCalculator.BLTinhNhiemVu(lich, thanhVien ?? ThanhVien(), Ngay(ngay), bayGio ?? Luc(ngay, 0));

    private static IEnumerable<Guid> Ids(IEnumerable<NhiemVuTrongNgay> nhiemVu) => nhiemVu.Select(n => n.dong_lich.Id);

    [Fact]
    public void Day_lists_rows_of_that_weekday_ordered_by_time()
    {
        var toi = Dong("19:00");
        var tapThu2 = Dong("17:00", LoaiNhiemVu.buoi_tap, thu: [1]);
        var tapThu3 = Dong("17:00", LoaiNhiemVu.buoi_tap, thu: [2]);
        var chuNhat = Dong("07:00", thu: [7]);

        // 07/12/2026 là Thứ Hai, 13/12 là Chủ nhật.
        Assert.Equal([tapThu2.Id, toi.Id], Ids(NhiemVu(Lich(toi, tapThu3, tapThu2, chuNhat), 7)));
        Assert.Equal([chuNhat.Id, toi.Id], Ids(NhiemVu(Lich(toi, tapThu2, chuNhat), 13)));
    }

    [Fact]
    public void Week_one_is_seven_days_from_start_even_when_starting_midweek()
    {
        var tuan1 = Dong("07:00", tuan: 1);
        var tuan2 = Dong("08:00", tuan: 2);
        var lich = Lich(tuan1, tuan2);

        Assert.Equal([tuan1.Id], Ids(NhiemVu(lich, 8)));
        Assert.Equal([tuan2.Id], Ids(NhiemVu(lich, 9)));
        Assert.Equal(1, LichNhiemVuCalculator.BLTinhTuan(lich, Ngay(8)));
        Assert.Equal(2, LichNhiemVuCalculator.BLTinhTuan(lich, Ngay(9)));
    }

    [Fact]
    public void Current_week_stays_within_the_route()
    {
        Assert.Equal(1, LichNhiemVuCalculator.BLTinhTuan(Lich(), Ngay(1)));
        Assert.Equal(4, LichNhiemVuCalculator.BLTinhTuan(Lich(), new DateOnly(2027, 1, 20)));
    }

    [Theory]
    [InlineData(1, 1, false)] // trước ngày bắt đầu
    [InlineData(29, 2, true)]
    [InlineData(30, 2, false)] // sau ngày kết thúc
    [InlineData(9, 10, false)] // trước ngày tham gia
    [InlineData(10, 10, true)]
    public void No_tasks_outside_the_route_or_before_joining(int ngay, int thamGia, bool coNhiemVu)
    {
        var lich = Lich(Dong("07:00", tu: Ngay(1)));

        Assert.Equal(coNhiemVu, NhiemVu(lich, ngay, ThanhVien(thamGia)).Count == 1);
    }

    [Fact]
    public void Edited_schedule_applies_from_the_next_day()
    {
        // Sửa ngày 10: dòng cũ đóng hết ngày 10, dòng mới mở từ ngày 11.
        var cu = Dong("07:00", den: Ngay(10));
        var moi = Dong("08:00", tu: Ngay(11));
        var lich = Lich(cu, moi);

        Assert.Equal([cu.Id], Ids(NhiemVu(lich, 9)));
        Assert.Equal([cu.Id], Ids(NhiemVu(lich, 10)));
        Assert.Equal([moi.Id], Ids(NhiemVu(lich, 11)));
    }

    [Fact]
    public void Two_week_cycle_counts_from_the_start_week()
    {
        var anh = Dong("07:00", LoaiNhiemVu.anh_co_the, thu: [4], chuKy: 2);
        var lich = Lich(anh);

        // Thứ Năm: ngày 3 (tuần 1), 10 (tuần 2), 17 (tuần 3), 24 (tuần 4).
        Assert.Equal([true, false, true, false], new[] { 3, 10, 17, 24 }.Select(d => NhiemVu(lich, d).Count == 1));
    }

    [Theory]
    [InlineData(1, new[] { 1 })]
    [InlineData(2, new[] { 1, 4 })]
    [InlineData(3, new[] { 1, 3, 5 })]
    [InlineData(4, new[] { 1, 2, 4, 6 })]
    [InlineData(7, new[] { 1, 2, 3, 4, 5, 6, 7 })]
    public void Times_per_week_map_to_fixed_weekdays(int soLan, int[] thu) =>
        Assert.Equal(thu, LichNhiemVuCalculator.BLChiaThuTrongTuan(soLan));

    private static nhat_ky_hoat_dong CheckIn(
        lich_nhiem_vu dong,
        int ngay,
        TrangThaiNhatKy trangThai = TrangThaiNhatKy.cho_kiem_tra,
        KetQuaCheckIn ketQua = KetQuaCheckIn.da_an) =>
        new() { lich_nhiem_vu_id = dong.Id, ngay_hoat_dong = Ngay(ngay), trang_thai = trangThai, ket_qua = ketQua };

    private static (string, string) Khung(NhiemVuTrongNgay nhiemVu) =>
        (nhiemVu.mo_tu.ToString("HH:mm", System.Globalization.CultureInfo.InvariantCulture),
            nhiemVu.dong_luc.ToString("HH:mm", System.Globalization.CultureInfo.InvariantCulture));

    [Fact]
    public void Window_runs_from_15_minutes_early_to_the_next_meal_or_workout()
    {
        var sang = Dong("07:00");
        var can = Dong("09:00", LoaiNhiemVu.can_nang);
        var trua = Dong("12:00");
        var tapTrua = Dong("12:00", LoaiNhiemVu.buoi_tap);
        var toi = Dong("19:00");

        var theoId = NhiemVu(Lich(sang, can, trua, tapTrua, toi), 7).ToDictionary(n => n.dong_lich.Id, Khung);

        Assert.Equal(("06:45", "12:00"), theoId[sang.Id]);
        Assert.Equal(("11:45", "19:00"), theoId[trua.Id]); // trùng giờ dùng chung khung
        Assert.Equal(("11:45", "19:00"), theoId[tapTrua.Id]);
        Assert.Equal(("18:45", "23:59"), theoId[toi.Id]); // nhiệm vụ cuối ngày
        Assert.Equal(("00:00", "23:59"), theoId[can.Id]); // cân nặng mở cả ngày, không cắt khung bữa sáng
    }

    [Fact]
    public void Window_never_opens_before_the_day_starts() =>
        Assert.Equal(("00:00", "23:59"), Khung(Assert.Single(NhiemVu(Lich(Dong("00:10")), 7))));

    [Theory]
    [InlineData(6, 23, 59, 0, TrangThaiNhiemVuTrongNgay.chua_toi_khung)]
    [InlineData(7, 6, 44, 59, TrangThaiNhiemVuTrongNgay.chua_toi_khung)]
    [InlineData(7, 6, 45, 0, TrangThaiNhiemVuTrongNgay.trong_khung)]
    [InlineData(7, 12, 0, 59, TrangThaiNhiemVuTrongNgay.trong_khung)] // còn mở hết phút đóng
    [InlineData(7, 12, 1, 0, TrangThaiNhiemVuTrongNgay.bo_lo)]
    [InlineData(8, 7, 0, 0, TrangThaiNhiemVuTrongNgay.bo_lo)]
    public void State_without_a_check_in_follows_the_clock(
        int ngayBayGio, int gio, int phut, int giay, TrangThaiNhiemVuTrongNgay trangThai)
    {
        var lich = Lich(Dong("07:00"), Dong("12:00"));

        Assert.Equal(trangThai, NhiemVu(lich, 7, bayGio: Luc(ngayBayGio, gio, phut, giay))[0].trang_thai);
    }

    [Fact]
    public void Current_time_is_read_in_vietnam_time()
    {
        // 23:50 UTC ngày 06 là 06:50 ngày 07 ở Việt Nam.
        var bayGio = new DateTimeOffset(2026, 12, 6, 23, 50, 0, TimeSpan.Zero);

        var nhiemVu = Assert.Single(NhiemVu(Lich(Dong("07:00")), 7, bayGio: bayGio));

        Assert.Equal(TrangThaiNhiemVuTrongNgay.trong_khung, nhiemVu.trang_thai);
    }

    [Theory]
    [InlineData(TrangThaiNhatKy.cho_kiem_tra, TrangThaiNhiemVuTrongNgay.da_gui)]
    [InlineData(TrangThaiNhatKy.dat, TrangThaiNhiemVuTrongNgay.da_duyet)]
    [InlineData(TrangThaiNhatKy.hoan_thanh, TrangThaiNhiemVuTrongNgay.da_duyet)]
    [InlineData(TrangThaiNhatKy.can_dieu_chinh, TrangThaiNhiemVuTrongNgay.can_bo_sung)]
    [InlineData(TrangThaiNhatKy.nhap, TrangThaiNhiemVuTrongNgay.bo_lo)] // nháp chưa gửi
    public void Check_in_decides_the_state(TrangThaiNhatKy nhatKy, TrangThaiNhiemVuTrongNgay trangThai)
    {
        var bua = Dong("07:00");
        var checkIn = CheckIn(bua, 7, nhatKy);

        var nhiemVu = Assert.Single(NhiemVu(Lich(bua), 7, ThanhVien(checkIn: [checkIn]), Luc(8, 0)));

        Assert.Equal(trangThai, nhiemVu.trang_thai);
        Assert.Equal(nhatKy == TrangThaiNhatKy.nhap ? null : checkIn, nhiemVu.check_in);
    }

    [Fact]
    public void Check_in_of_another_day_does_not_count()
    {
        var bua = Dong("07:00");

        var nhiemVu = NhiemVu(Lich(bua), 7, ThanhVien(checkIn: [CheckIn(bua, 6)]), Luc(8, 0));

        Assert.Equal(TrangThaiNhiemVuTrongNgay.bo_lo, Assert.Single(nhiemVu).trang_thai);
    }

    [Fact]
    public void Body_record_marks_the_task_recorded_on_its_vietnam_date()
    {
        var can = Dong("07:00", LoaiNhiemVu.can_nang);
        // 18:00 UTC ngày 06 là 01:00 ngày 07 ở Việt Nam.
        var ghi = new chi_so_co_the { lich_nhiem_vu_id = can.Id, ngay_do = new DateTime(2026, 12, 6, 18, 0, 0, DateTimeKind.Utc) };
        var thanhVien = ThanhVien(ghiNhan: [ghi]);

        var ngay7 = Assert.Single(NhiemVu(Lich(can), 7, thanhVien, Luc(8, 0)));
        var ngay6 = Assert.Single(NhiemVu(Lich(can), 6, thanhVien, Luc(8, 0)));

        Assert.Equal(TrangThaiNhiemVuTrongNgay.da_ghi, ngay7.trang_thai);
        Assert.Same(ghi, ngay7.ghi_nhan);
        Assert.Equal(TrangThaiNhiemVuTrongNgay.bo_lo, ngay6.trang_thai);
    }

    [Theory]
    [InlineData(2, 0.0)] // ngày đầu: chưa ngày nào đã qua
    [InlineData(16, 0.5)]
    [InlineData(29, 27.0 / 28)] // ngày cuối
    [InlineData(30, 1.0)]
    [InlineData(1, 0.0)]
    public void Progress_is_days_passed_over_total_days(int homNay, double tienDo) =>
        Assert.Equal(tienDo, LichNhiemVuCalculator.BLTinhTienDo(Lich(), Luc(homNay, 12)), 10);

    [Fact]
    public void Compliance_counts_due_meals_and_workouts_since_joining()
    {
        var bua = Dong("07:00");
        var tap = Dong("17:00", LoaiNhiemVu.buoi_tap);
        var can = Dong("07:00", LoaiNhiemVu.can_nang);
        // Tham gia ngày 07, xem lúc 08:00 ngày 09: đến hạn là 2 nhiệm vụ ngày 07, 2 của ngày 08.
        // Bữa sáng ngày 09 còn trong khung và chưa gửi nên chưa tính.
        var thanhVien = ThanhVien(7, [
            CheckIn(bua, 3), // trước ngày tham gia
            CheckIn(bua, 7, TrangThaiNhatKy.cho_kiem_tra), // chưa duyệt vẫn tính: 1
            CheckIn(tap, 7, TrangThaiNhatKy.dat, KetQuaCheckIn.tap_mot_phan), // 0,5
            CheckIn(bua, 8, ketQua: KetQuaCheckIn.bo_bua), // 0
        ]);

        var tuanThu = LichNhiemVuCalculator.BLTinhTuanThu(Lich(bua, tap, can), thanhVien, Luc(9, 8));

        Assert.Equal(1.5 / 4, tuanThu);
    }

    [Theory]
    [InlineData(KetQuaCheckIn.da_an, 1.0)]
    [InlineData(KetQuaCheckIn.da_tap, 1.0)]
    [InlineData(KetQuaCheckIn.nghi_tap, 0.0)]
    public void Compliance_includes_a_check_in_sent_while_the_window_is_open(KetQuaCheckIn ketQua, double diem)
    {
        var bua = Dong("07:00");

        var thanhVien = ThanhVien(7, [CheckIn(bua, 7, ketQua: ketQua)]);

        Assert.Equal(diem, LichNhiemVuCalculator.BLTinhTuanThu(Lich(bua), thanhVien, Luc(7, 7)));
    }

    [Fact]
    public void Compliance_is_unknown_when_nothing_is_due() =>
        Assert.Null(LichNhiemVuCalculator.BLTinhTuanThu(Lich(Dong("07:00")), ThanhVien(), Luc(2, 5)));

    [Fact]
    public void Compliance_stops_at_the_end_date()
    {
        var bua = Dong("07:00");
        var thanhVien = ThanhVien(29, [CheckIn(bua, 29)]);

        Assert.Equal(1.0, LichNhiemVuCalculator.BLTinhTuanThu(Lich(bua), thanhVien, new DateTimeOffset(2027, 2, 1, 0, 0, 0, TimeSpan.Zero)));
    }

    [Fact]
    public void Latest_body_record_of_the_day_is_the_one_shown()
    {
        var can = Dong("07:00", LoaiNhiemVu.can_nang);
        chi_so_co_the Ghi(int gioUtc) =>
            new() { lich_nhiem_vu_id = can.Id, ngay_do = new DateTime(2026, 12, 7, gioUtc, 0, 0, DateTimeKind.Utc) };
        var moiNhat = Ghi(5);

        var nhiemVu = NhiemVu(Lich(can), 7, ThanhVien(ghiNhan: [Ghi(1), moiNhat, Ghi(3)]));

        Assert.Same(moiNhat, Assert.Single(nhiemVu).ghi_nhan);
    }

    [Fact]
    public void Joining_midday_drops_tasks_whose_window_already_closed()
    {
        var sang = Dong("07:00");
        var trua = Dong("12:00");
        var toi = Dong("19:00");
        var can = Dong("07:00", LoaiNhiemVu.can_nang);
        var thanhVien = ThanhVien() with { ngay_tham_gia = Utc(7, 12, 30) };

        var nhiemVu = NhiemVu(Lich(sang, trua, toi, can), 7, thanhVien, Luc(7, 13));

        // Bữa sáng đóng lúc 12:00, trước khi vào. Bữa trưa còn trong khung, cân nặng mở cả ngày.
        Assert.Equal(new[] { trua.Id, toi.Id, can.Id }.Order(), Ids(nhiemVu).Order());
    }

    [Theory]
    [InlineData(12, 0, true)] // còn trong phút đóng của bữa sáng
    [InlineData(12, 1, false)]
    public void Joining_keeps_a_task_until_its_closing_minute_ends(int gio, int phut, bool con)
    {
        var sang = Dong("07:00");
        var thanhVien = ThanhVien() with { ngay_tham_gia = Utc(7, gio, phut) };

        Assert.Equal(con, Ids(NhiemVu(Lich(sang, Dong("12:00")), 7, thanhVien)).Contains(sang.Id));
    }

    [Theory]
    [InlineData(true)] // lộ trình đóng
    [InlineData(false)] // thành viên bị chấm dứt
    public void Stopping_keeps_closed_windows_and_sent_tasks_only(bool dongLoTrinh)
    {
        var sang = Dong("07:00");
        var trua = Dong("12:00");
        var chieu = Dong("15:00", LoaiNhiemVu.buoi_tap);
        var toi = Dong("19:00");
        DateTime dung = Utc(7, 13);
        var lich = Lich(sang, trua, chieu, toi) with { ngay_dong = dongLoTrinh ? dung : null };
        // Đã gửi bữa trưa; bữa sáng đã qua khung; hai việc sau chưa tới hạn lúc dừng.
        var thanhVien = ThanhVien(7, [CheckIn(trua, 7)]) with { ngay_ket_thuc = dongLoTrinh ? null : dung };

        Assert.Equal([sang.Id, trua.Id], Ids(NhiemVu(lich, 7, thanhVien, Luc(20, 0))));
        Assert.Empty(NhiemVu(lich, 8, thanhVien, Luc(20, 0)));
        Assert.Equal(0.5, LichNhiemVuCalculator.BLTinhTuanThu(lich, thanhVien, Luc(20, 0)));
    }

    [Fact]
    public void Progress_stops_on_the_day_the_route_is_closed()
    {
        var lich = Lich() with { ngay_dong = Utc(16, 9) };

        Assert.Equal(0.5, LichNhiemVuCalculator.BLTinhTienDo(lich, Luc(29, 12)));
    }
}
