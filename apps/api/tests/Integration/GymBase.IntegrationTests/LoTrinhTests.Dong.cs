using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using GymBase.BLBiz.BLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.TestDoubles;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;

namespace GymBase.IntegrationTests;

/// <summary>Người quản lý đóng sớm lộ trình và job tự hoàn thành lộ trình hết hạn.</summary>
public sealed partial class LoTrinhTests
{
    private async Task<(HttpStatusCode Status, string? Code)> Dong(
        Guid nguoi, Guid loTrinhId, string? ketQua = "hoan_thanh", string? lyDo = "Đã đạt mục tiêu")
    {
        Lay<DongHoThu>().CoDinh = null;
        var response = await Client(nguoi).PostAsJsonAsync(
            $"{LoTrinh}/{loTrinhId}/dong", new { ket_qua = ketQua, ly_do = lyDo });
        if (response.StatusCode == HttpStatusCode.NoContent)
        {
            return (response.StatusCode, null);
        }

        var json = await response.Content.ReadFromJsonAsync<JsonElement>();
        return (response.StatusCode, json.TryGetProperty("code", out var code) ? code.GetString() : null);
    }

    private lo_trinh LoTrinhCua(Guid id) => Bang<lo_trinh>().Find(id)!;

    private thong_bao[] ThongBaoDong(Guid nguoiNhan) =>
        ThongBao(nguoiNhan)
            .Where(t => t.tieu_de is "Lộ trình đã hoàn thành" or "Lộ trình đã kết thúc" or "Lời mời không còn hiệu lực"
                || t.tieu_de!.EndsWith("đã tự đóng"))
            .ToArray();

    [Theory]
    [InlineData("hoan_thanh")]
    [InlineData("that_bai")]
    public async Task Nguoi_quan_ly_dong_som_thi_ghi_ket_qua_ly_do_va_nguoi_dong(string ketQua)
    {
        var id = await TaoId(_pt, _hocVien);

        Assert.Equal((HttpStatusCode.NoContent, null), await Dong(_pt, id, ketQua, "  Học viên bận công việc  "));

        var chiTiet = await Doc(_pt, $"/{id}");
        Assert.Equal(ketQua, chiTiet.GetProperty("trang_thai").GetString());
        Assert.Equal("Học viên bận công việc", chiTiet.GetProperty("ly_do_dong").GetString());
        Assert.Equal(_pt, LoTrinhCua(id).nguoi_dong_id);
        Assert.NotNull(LoTrinhCua(id).ngay_dong);
    }

    [Fact]
    public async Task Dong_thi_nguoi_tham_gia_ket_thuc_loi_moi_cho_bi_huy_nguoi_da_tu_choi_giu_nguyen()
    {
        var hocVien3 = Guid.CreateVersion7();
        TaoNguoi(hocVien3, "Tuấn Kiệt", LoaiNguoiDung.hoc_vien);
        KetBan(_pt, hocVien3);
        var id = await TaoId(_pt, _hocVien, _hocVien2, hocVien3);
        await TraLoi(_hocVien, id, "tham-gia");
        await TraLoi(hocVien3, id, "tu-choi");

        await Dong(_pt, id);

        var thamGia = ThanhVienCua(id, _hocVien);
        Assert.Equal(TrangThaiThanhVien.da_ket_thuc, thamGia.trang_thai);
        Assert.Equal(LoTrinhCua(id).ngay_dong, thamGia.ngay_ket_thuc);
        Assert.Equal(TrangThaiThanhVien.da_huy, ThanhVienCua(id, _hocVien2).trang_thai);
        Assert.Equal(TrangThaiThanhVien.tu_choi, ThanhVienCua(id, hocVien3).trang_thai);
        var cuaToi = await Doc(_hocVien, "/cua-toi");
        Assert.Empty(Ids(cuaToi.GetProperty("dang_thuc_hien")));
        Assert.Equal([id], Ids(cuaToi.GetProperty("da_ket_thuc")));
        // Thẻ "Đã kết thúc" của thành viên mang lý do đóng; người đã từ chối từ trước không được báo.
        Assert.Equal("Đã đạt mục tiêu", cuaToi.GetProperty("da_ket_thuc")[0].GetProperty("ly_do_dong").GetString());
        Assert.Empty(ThongBaoDong(hocVien3));
        Assert.Empty(Ids((await Doc(_hocVien2, "/cua-toi")).GetProperty("loi_moi")));
        Assert.Equal((HttpStatusCode.UnprocessableEntity, "ROADMAP_CLOSED"), await TraLoi(_hocVien2, id, "tham-gia"));
    }

    [Fact]
    public async Task Chi_nguoi_quan_ly_dong_duoc()
    {
        var id = await TaoId(_pt, _hocVien);
        await TraLoi(_hocVien, id, "tham-gia");

        Assert.Equal(HttpStatusCode.Forbidden, (await Dong(_hocVien, id)).Status);
        Assert.Equal(HttpStatusCode.Forbidden, (await Dong(_hocVien2, id)).Status);
        Assert.Equal(HttpStatusCode.NotFound, (await Dong(_pt, Guid.CreateVersion7())).Status);
        Assert.Equal(TrangThaiLoTrinh.dang_hoat_dong, LoTrinhCua(id).trang_thai);
        Assert.Equal(TrangThaiThanhVien.tham_gia, ThanhVienCua(id, _hocVien).trang_thai);
    }

    [Fact]
    public async Task Lo_trinh_da_dong_thi_khong_dong_lai_duoc()
    {
        var id = await TaoId(_pt, _hocVien);
        await Dong(_pt, id, "hoan_thanh", "Lần đầu");

        Assert.Equal((HttpStatusCode.UnprocessableEntity, "ROADMAP_CLOSED"), await Dong(_pt, id, "that_bai", "Lần hai"));

        Assert.Equal(TrangThaiLoTrinh.hoan_thanh, LoTrinhCua(id).trang_thai);
        Assert.Equal("Lần đầu", LoTrinhCua(id).ly_do_dong);
    }

    [Theory]
    [InlineData(null, "Lý do")]
    [InlineData("tam_dung", "Lý do")]
    [InlineData("dang_hoat_dong", "Lý do")]
    [InlineData("hoan_thanh", null)]
    [InlineData("hoan_thanh", "   ")]
    public async Task Dong_phai_chon_ket_qua_va_nhap_ly_do(string? ketQua, string? lyDo)
    {
        var id = await TaoId(_pt, _hocVien);

        Assert.Equal(HttpStatusCode.BadRequest, (await Dong(_pt, id, ketQua, lyDo)).Status);
        Assert.Equal(TrangThaiLoTrinh.dang_hoat_dong, LoTrinhCua(id).trang_thai);
    }

    [Fact]
    public async Task Ly_do_dong_toi_da_300_ky_tu()
    {
        var id = await TaoId(_pt, _hocVien);

        Assert.Equal(HttpStatusCode.BadRequest, (await Dong(_pt, id, lyDo: new string('a', 301))).Status);
        Assert.Equal(HttpStatusCode.NoContent, (await Dong(_pt, id, lyDo: new string('a', 300))).Status);
    }

    [Fact]
    public async Task Dong_thi_nguoi_tham_gia_va_nguoi_co_loi_moi_bi_huy_duoc_bao_con_nguoi_dong_thi_khong()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);
        await TraLoi(_hocVien, id, "tham-gia");

        await Dong(_pt, id, "that_bai", "Chấn thương đầu gối");

        var thongBao = Assert.Single(ThongBaoDong(_hocVien));
        Assert.Equal(LoaiThongBao.cap_nhat_lo_trinh, thongBao.loai_thong_bao);
        Assert.Equal("lo_trinh", thongBao.loai_doi_tuong);
        Assert.Equal(id, thongBao.doi_tuong_id);
        Assert.Equal("Lộ trình đã kết thúc", thongBao.tieu_de);
        Assert.DoesNotContain("thất bại", thongBao.tieu_de + thongBao.noi_dung);
        // Lý do là chữ tự do, có thể có chuyện sức khỏe nên không đưa lên màn hình khóa.
        Assert.DoesNotContain("Chấn thương", thongBao.noi_dung);
        // Người có lời mời đang chờ bị hủy cũng được báo, bằng câu nói về lời mời và không kèm lý do.
        var loiMoiHuy = Assert.Single(ThongBaoDong(_hocVien2));
        Assert.Equal(id, loiMoiHuy.doi_tuong_id);
        Assert.Contains("lời mời", loiMoiHuy.noi_dung);
        Assert.DoesNotContain("Chấn thương", loiMoiHuy.noi_dung);
        Assert.Empty(ThongBaoDong(_pt));
    }

    [Fact]
    public async Task Thong_bao_dong_khong_gop_giua_cac_lo_trinh()
    {
        var mot = await TaoId(_pt, _hocVien);
        var hai = await TaoId(_pt, _hocVien);
        await TraLoi(_hocVien, mot, "tham-gia");
        await TraLoi(_hocVien, hai, "tham-gia");

        await Dong(_pt, mot);
        await Dong(_pt, hai);

        Assert.Equal(2, ThongBaoDong(_hocVien).Length);
    }

    [Fact]
    public async Task Dong_that_qua_api_thi_khoa_check_in_so_do_va_danh_gia()
    {
        var (id, checkInId, dong) = await CoCheckInChoDuyet();

        await Dong(_pt, id);

        Assert.Equal("ROADMAP_CLOSED", await Ma(await DanhGia(_pt, checkInId, "dat")));
        var sua = await Client(_hocVien).PutAsJsonAsync($"{CheckIn}/{checkInId}", NoiDung(dong, "bo_bua"));
        Assert.Equal("ROADMAP_CLOSED", await Ma(sua));
        Assert.Equal("ROADMAP_CLOSED", await Ma(await Gui(_hocVien, id, NoiDung(dong, "da_an"), GioVietNam(ThuHai, 7))));
        var canNang = Bang<lich_nhiem_vu>().All().First(d => d.lo_trinh_id == id && d.loai_nhiem_vu == LoaiNhiemVu.can_nang).Id;
        Lay<DongHoThu>().CoDinh = null;
        var ghi = await Client(_hocVien).PutAsJsonAsync($"{LoTrinh}/{id}/chi-so/{canNang}", new { can_nang = 70 });
        Assert.Equal("ROADMAP_CLOSED", await Ma(ghi));
    }

    private static async Task<string?> Ma(HttpResponseMessage response)
    {
        var json = await response.Content.ReadFromJsonAsync<JsonElement>();
        return json.TryGetProperty("code", out var code) ? code.GetString() : null;
    }

    // Job chạy lúc 00:05 giờ Việt Nam của <paramref name="ngay"/>.
    private async Task ChayJob(DateOnly ngay)
    {
        Lay<DongHoThu>().CoDinh = new DateTimeOffset(ngay.ToDateTime(new TimeOnly(0, 5)), TimeSpan.FromHours(7));
        await using var scope = _app.Services.CreateAsyncScope();
        await scope.ServiceProvider.GetRequiredService<DongLoTrinhService>().BLTuHoanThanhAsync(CancellationToken.None);
        Lay<DongHoThu>().CoDinh = null;
    }

    [Fact]
    public async Task Job_hoan_thanh_lo_trinh_sang_ngay_sau_ngay_ket_thuc()
    {
        var id = await TaoId(_pt, _hocVien, _hocVien2);
        await TraLoi(_hocVien, id, "tham-gia");
        var ngayKetThuc = HomNay.AddDays(27);

        // 00:05 của ngày cuối (còn là ngày hôm trước theo UTC) thì chưa đóng.
        await ChayJob(ngayKetThuc);
        Assert.Equal(TrangThaiLoTrinh.dang_hoat_dong, LoTrinhCua(id).trang_thai);

        await ChayJob(ngayKetThuc.AddDays(1));

        var loTrinh = LoTrinhCua(id);
        Assert.Equal(TrangThaiLoTrinh.hoan_thanh, loTrinh.trang_thai);
        Assert.Equal("Hết thời gian", loTrinh.ly_do_dong);
        Assert.Null(loTrinh.nguoi_dong_id);
        Assert.NotNull(loTrinh.ngay_dong);
        Assert.Equal(TrangThaiThanhVien.da_ket_thuc, ThanhVienCua(id, _hocVien).trang_thai);
        Assert.Equal(TrangThaiThanhVien.da_huy, ThanhVienCua(id, _hocVien2).trang_thai);
        Assert.Equal(id, Assert.Single(ThongBaoDong(_hocVien)).doi_tuong_id);
        Assert.Equal(id, Assert.Single(ThongBaoDong(_hocVien2)).doi_tuong_id);
    }

    [Fact]
    public async Task Job_bao_nguoi_tu_tao_va_chay_lai_khong_dong_hay_bao_them()
    {
        var tuTao = await TaoId(_hocVien, _hocVien);

        await ChayJob(HomNay.AddDays(28));
        var ngayDong = LoTrinhCua(tuTao).ngay_dong;
        await ChayJob(HomNay.AddDays(29));

        Assert.Equal(ngayDong, LoTrinhCua(tuTao).ngay_dong);
        Assert.Single(ThongBaoDong(_hocVien));
    }

    [Fact]
    public async Task Doc_thanh_vien_loi_sau_khi_dong_tay_thi_van_dong_va_van_bao()
    {
        var id = await TaoId(_pt, _hocVien);
        await TraLoi(_hocVien, id, "tham-gia");
        Lay<GiaLapSuCo>().LoiKhiDocThanhVienSauDong = true;

        Assert.Equal((HttpStatusCode.NoContent, null), await Dong(_pt, id));

        Assert.Equal(TrangThaiLoTrinh.hoan_thanh, LoTrinhCua(id).trang_thai);
        Assert.Single(ThongBaoDong(_hocVien));
    }

    [Fact]
    public async Task Doc_thanh_vien_loi_sau_khi_job_dong_thi_van_bao()
    {
        var id = await TaoId(_pt, _hocVien);
        await TraLoi(_hocVien, id, "tham-gia");
        Lay<GiaLapSuCo>().LoiKhiDocThanhVienSauDong = true;

        await ChayJob(HomNay.AddDays(28));

        Assert.Equal(TrangThaiLoTrinh.hoan_thanh, LoTrinhCua(id).trang_thai);
        Assert.Single(ThongBaoDong(_hocVien));
    }

    // Chạy worker thật tới khi nó hẹn giờ cho lượt sau, trả khoảng hẹn đó.
    private async Task<TimeSpan> KhoangHenSauMotLuot(DateTimeOffset bayGio)
    {
        var dongHo = new DongHoHenGio(bayGio);
        using var worker = new DongLoTrinhWorker(
            _app.Services.GetRequiredService<IServiceScopeFactory>(), dongHo, NullLogger<DongLoTrinhWorker>.Instance);
        await worker.StartAsync(CancellationToken.None);
        var khoang = await dongHo.KhoangHen.Task.WaitAsync(TimeSpan.FromSeconds(10));
        // Dừng worker cũng có hạn: nếu nó không chịu dừng thì test lỗi sau 10 giây thay vì treo cả lượt chạy.
        using var hanDung = new CancellationTokenSource(TimeSpan.FromSeconds(10));
        await worker.StopAsync(hanDung.Token);
        return khoang;
    }

    // Đồng hồ đứng yên, ghi lại khoảng hẹn đầu tiên và không bao giờ đánh thức.
    private sealed class DongHoHenGio(DateTimeOffset bayGio) : TimeProvider
    {
        public TaskCompletionSource<TimeSpan> KhoangHen { get; } = new(TaskCreationOptions.RunContinuationsAsynchronously);

        public override DateTimeOffset GetUtcNow() => bayGio;

        public override ITimer CreateTimer(TimerCallback callback, object? state, TimeSpan dueTime, TimeSpan period)
        {
            KhoangHen.TrySetResult(dueTime);
            return System.CreateTimer(callback, state, Timeout.InfiniteTimeSpan, Timeout.InfiniteTimeSpan);
        }
    }

    [Theory]
    [InlineData(false, 65)]
    [InlineData(true, 5)]
    public async Task Worker_hen_toi_0005_hom_sau_luot_loi_thi_thu_lai_sau_5_phut(bool loi, int soPhut)
    {
        Lay<GiaLapSuCo>().LoiKhiTimLoTrinhQuaHan = loi;

        var khoang = await KhoangHenSauMotLuot(new DateTimeOffset(2026, 12, 2, 23, 0, 0, TimeSpan.FromHours(7)));

        Assert.Equal(TimeSpan.FromMinutes(soPhut), khoang);
    }

    [Fact]
    public async Task Job_khong_dung_toi_lo_trinh_da_dong_tay()
    {
        var id = await TaoId(_pt, _hocVien);
        await Dong(_pt, id, "that_bai", "Dừng sớm");

        await ChayJob(HomNay.AddDays(28));

        Assert.Equal(TrangThaiLoTrinh.that_bai, LoTrinhCua(id).trang_thai);
        Assert.Equal("Dừng sớm", LoTrinhCua(id).ly_do_dong);
        Assert.Equal(_pt, LoTrinhCua(id).nguoi_dong_id);
    }
}
