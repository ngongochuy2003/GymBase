using System.Globalization;
using System.Text.Json;
using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.BLBiz.BLCheckIn;
using GymBase.BLBiz.BLChiSo;
using GymBase.BLBiz.BLLoTrinh;
using GymBase.BLBiz.BLTruyCap;
using GymBase.DLBiz.Contract.DLChiSoCoThe;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLNhatKyHoatDong;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.DanhMuc;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BLTienDo;

/// <summary>
/// Tiến độ của học viên trong một lộ trình, cho chính học viên và người quản lý lộ trình, kể cả sau khi đóng. Chỉ đọc dữ
/// liệu của đúng lộ trình đó.
/// </summary>
public sealed class TienDoService(
    ILoTrinhRepository loTrinhs,
    INhatKyHoatDongRepository nhatKys,
    IChiSoCoTheRepository chiSos,
    NguoiLoTrinhService nguoiLoTrinh,
    TruyCapService truyCap,
    IDanhMucTraCuu danhMuc,
    IFileLienKet fileLienKet,
    IFileUrlProvider fileUrls,
    ICurrentUser currentUser,
    TimeProvider timeProvider)
{
    private const string DaCheck = "da_check";
    private const string BoLo = "bo_lo";
    private const string DaDanhGia = "da_danh_gia";

    /// <summary>Tổng quan của <paramref name="hocVienId"/>, bỏ trống là của người gọi.</summary>
    /// <exception cref="ForbiddenException">Người gọi không phải học viên đó và không quản lý lộ trình.</exception>
    /// <exception cref="NotFoundException">Không có lộ trình, hoặc học viên chưa từng tham gia.</exception>
    public async Task<TienDoDto> BLXemTienDoAsync(Guid loTrinhId, Guid? hocVienId, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var loTrinh = await LayLoTrinhAsync(loTrinhId, cancellationToken);
        var thanhVien = truyCap.BLKiemTraDocThanhVien(
            loTrinh,
            await loTrinhs.DLFindThanhVienAsync([loTrinhId], cancellationToken),
            hocVienId ?? taiKhoanId,
            taiKhoanId);

        var bayGio = timeProvider.GetUtcNow();
        var homNay = LichNhiemVuCalculator.BLNgayVietNam(bayGio.UtcDateTime);
        var lich = LoTrinhService.Lich(loTrinh, await loTrinhs.DLFindLichAsync([loTrinhId], cancellationToken));
        var checkIn = await nhatKys.DLFindByThanhVienAsync(
            [thanhVien.Id], loTrinh.ngay_bat_dau, homNay, cancellationToken);
        // Số đo lưu mốc UTC: lấy dư một ngày mỗi đầu.
        var ghiNhan = (await chiSos.DLFindByThanhVienAsync(
                [thanhVien.Id],
                loTrinh.ngay_bat_dau.AddDays(-1).ToDateTime(TimeOnly.MinValue),
                homNay.AddDays(2).ToDateTime(TimeOnly.MinValue),
                cancellationToken))
            .OrderBy(c => c.ngay_do)
            .ToList();
        var hoatDong = HoatDong(thanhVien, checkIn, ghiNhan);

        var denHan = LichNhiemVuCalculator.BLTinhNhiemVuDenHan(lich, hoatDong, bayGio);
        SoDaCheckDto Dem(LoaiNhiemVu loai)
        {
            var cungLoai = denHan.Where(n => n.nhiem_vu.dong_lich.loai_nhiem_vu == loai).ToList();
            return new SoDaCheckDto(cungLoai.Count(n => n.nhiem_vu.check_in is not null), cungLoai.Count);
        }

        var tuanThu = LichNhiemVuCalculator.BLTinhTuanThu(lich, hoatDong, bayGio);
        int Tuan(chi_so_co_the c) =>
            LichNhiemVuCalculator.BLTinhTuan(lich, LichNhiemVuCalculator.BLNgayVietNam(c.ngay_do));
        var dongAnh = lich.cac_dong.Where(d => d.loai_nhiem_vu == LoaiNhiemVu.anh_co_the).Select(d => d.Id).ToHashSet();
        var (anh, soAnhAn) = await LayAnhAsync(
            loTrinh,
            ghiNhan.Where(c => c.lich_nhiem_vu_id is { } dong && dongAnh.Contains(dong)).ToList(),
            taiKhoanId,
            Tuan,
            cancellationToken);

        return new TienDoDto(
            loTrinh.ten_lo_trinh,
            lich.ngay_ket_thuc,
            loTrinh.muc_tieu_id is { } mucTieuId ? await danhMuc.BLTimMaTheoIdAsync(mucTieuId, cancellationToken) : null,
            CanNangMucTieuDto.Tu(thanhVien),
            ghiNhan.Where(c => c.can_nang_kg is not null)
                .Select(c => new LanCanDto(Utc(c.ngay_do), Tuan(c), c.can_nang_kg!.Value))
                .ToList(),
            Dem(LoaiNhiemVu.buoi_tap),
            Dem(LoaiNhiemVu.bua_an),
            tuanThu is { } t ? (int)Math.Round(t * 100) : null,
            anh,
            soAnhAn,
            await NhanXetMoiNhatAsync(checkIn, taiKhoanId, cancellationToken));
    }

    /// <summary>
    /// Bữa ăn, buổi tập đã đến hạn, gồm cả bỏ lỡ. Bỏ trống <paramref name="hocVienId"/> thì người quản lý thấy mọi thành viên
    /// đã từng tham gia, người khác thấy của mình. <c>search</c>, <c>sort</c>, <c>filter</c> của <paramref name="request"/>
    /// không dùng.
    /// </summary>
    /// <exception cref="ForbiddenException">Người gọi không được xem dữ liệu đó.</exception>
    /// <exception cref="ValidationFailedException">Giá trị lọc không hợp lệ.</exception>
    public async Task<LichSuCheckInDto> BLLayLichSuCheckInAsync(
        Guid loTrinhId, Guid? hocVienId, LichSuCheckInLocDto loc, PagingRequest request, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var loTrinh = await LayLoTrinhAsync(loTrinhId, cancellationToken);
        var tatCa = await loTrinhs.DLFindThanhVienAsync([loTrinhId], cancellationToken);
        IReadOnlyList<lo_trinh_thanh_vien> thanhVien =
            hocVienId is null && truyCap.BLLaNguoiQuanLy(loTrinh, taiKhoanId)
                ? tatCa.Where(truyCap.BLCoDuLieu).ToList()
                : [truyCap.BLKiemTraDocThanhVien(loTrinh, tatCa, hocVienId ?? taiKhoanId, taiKhoanId)];

        KiemTraBoLoc(loc.loai, "loai", nameof(LoaiNhiemVu.bua_an), nameof(LoaiNhiemVu.buoi_tap));
        KiemTraBoLoc(loc.ket_qua, "ket_qua", DaCheck, BoLo);
        KiemTraBoLoc(
            loc.trang_thai,
            "trang_thai",
            nameof(TrangThaiNhatKy.cho_kiem_tra),
            nameof(TrangThaiNhatKy.dat),
            nameof(TrangThaiNhatKy.can_dieu_chinh),
            DaDanhGia);

        var bayGio = timeProvider.GetUtcNow();
        var lich = LoTrinhService.Lich(loTrinh, await loTrinhs.DLFindLichAsync([loTrinhId], cancellationToken));
        var checkIn = (await nhatKys.DLFindByThanhVienAsync(
                thanhVien.Select(t => t.Id).ToList(),
                loTrinh.ngay_bat_dau,
                LichNhiemVuCalculator.BLNgayVietNam(bayGio.UtcDateTime),
                cancellationToken))
            .ToLookup(n => n.lo_trinh_thanh_vien_id!.Value);

        var cungLoai = thanhVien
            .SelectMany(t => LichNhiemVuCalculator
                .BLTinhNhiemVuDenHan(lich, HoatDong(t, checkIn[t.Id].ToList(), []), bayGio)
                .Select(n => new Muc(t.hoc_vien_id, n.ngay, n.nhiem_vu)))
            .Where(m => loc.loai is null || m.NhiemVu.dong_lich.loai_nhiem_vu.ToString() == loc.loai)
            .ToList();
        var daLoc = cungLoai
            .Where(m => loc.ket_qua is null || (m.NhiemVu.check_in is null ? BoLo : DaCheck) == loc.ket_qua)
            .Where(m => loc.trang_thai is null || (loc.trang_thai == DaDanhGia
                ? TrangThai(m) is nameof(TrangThaiNhatKy.dat) or nameof(TrangThaiNhatKy.can_dieu_chinh)
                : TrangThai(m) == loc.trang_thai))
            .OrderByDescending(m => m.Ngay)
            .ThenByDescending(m => m.NhiemVu.dong_lich.gio_du_kien)
            .ThenBy(m => m.HocVienId)
            .ThenBy(m => m.NhiemVu.dong_lich.Id)
            .ToList();

        var trang = request.Normalize();
        var trongTrang = daLoc.Skip(trang.Skip).Take(trang.page_size).ToList();
        var nguoi = await nguoiLoTrinh.BLLayNguoiAsync(
            taiKhoanId, trongTrang.Select(m => m.HocVienId).Distinct(), cancellationToken);
        var noiDung = trongTrang
            .Select(m => m.NhiemVu.check_in)
            .OfType<nhat_ky_hoat_dong>()
            .ToDictionary(n => n.Id, CheckInService.Doc);
        var urls = await fileUrls.BLLayUrlsAsync(
            taiKhoanId, noiDung.Values.SelectMany(c => c.anh_tep_tin_ids.Take(1)).Distinct().ToList(), cancellationToken);

        var dong = trongTrang.Select(m => Dong(m, lich, nguoi[m.HocVienId], noiDung, urls)).ToList();
        int So(string trangThai) => cungLoai.Count(m => TrangThai(m) == trangThai);
        return new LichSuCheckInDto(
            dong,
            new PagingMeta(trang.page, trang.page_size, daLoc.Count),
            new SoLuongLichSuDto(
                So(nameof(TrangThaiNhatKy.cho_kiem_tra)),
                So(nameof(TrangThaiNhatKy.dat)),
                So(nameof(TrangThaiNhatKy.can_dieu_chinh)),
                So(BoLo)));
    }

    private static DongLichSuDto Dong(
        Muc muc, LichLoTrinh lich, NguoiDto hocVien, IReadOnlyDictionary<Guid, ChiTietCheckIn> noiDung,
        IReadOnlyDictionary<Guid, FileUrlDto> urls)
    {
        var dong = muc.NhiemVu.dong_lich;
        var nhatKy = muc.NhiemVu.check_in;
        var tuan = LichNhiemVuCalculator.BLTinhTuan(lich, muc.Ngay);
        var loai = dong.loai_nhiem_vu.ToString();
        if (nhatKy is not null)
        {
            var banChup = noiDung[nhatKy.Id];
            var anh = CheckInService.AnhDaGui(banChup, urls).FirstOrDefault();
            return new DongLichSuDto(
                nhatKy.Id, dong.Id, hocVien, muc.Ngay, tuan, loai, banChup.tieu_de, banChup.gio, banChup.mo_ta,
                banChup.nhom_co, banChup.kcal, TrangThai(muc), nhatKy.ket_qua?.ToString(),
                Utc(nhatKy.thoi_gian_thuc_hien), anh?.url);
        }

        var buaAn = dong.loai_nhiem_vu == LoaiNhiemVu.bua_an
            ? JsonSerializer.Deserialize<ChiTietBuaAn>(dong.chi_tiet)
            : null;
        var buoiTap = dong.loai_nhiem_vu == LoaiNhiemVu.buoi_tap
            ? JsonSerializer.Deserialize<ChiTietBuoiTap>(dong.chi_tiet)
            : null;
        return new DongLichSuDto(
            null, dong.Id, hocVien, muc.Ngay, tuan, loai, dong.tieu_de,
            dong.gio_du_kien.ToString("HH:mm", CultureInfo.InvariantCulture), buaAn?.mo_ta, buoiTap?.nhom_co, buaAn?.kcal,
            BoLo, null, null, null);
    }

    // Check-in đã duyệt có thể mang một trong hai giá trị; ra ngoài chỉ một.
    private static string TrangThai(Muc muc) => muc.NhiemVu.trang_thai switch
    {
        TrangThaiNhiemVuTrongNgay.da_gui => nameof(TrangThaiNhatKy.cho_kiem_tra),
        TrangThaiNhiemVuTrongNgay.da_duyet => nameof(TrangThaiNhatKy.dat),
        TrangThaiNhiemVuTrongNgay.can_bo_sung => nameof(TrangThaiNhatKy.can_dieu_chinh),
        _ => BoLo,
    };

    private static void KiemTraBoLoc(string? giaTri, string truong, params string[] choPhep)
    {
        if (giaTri is not null && !choPhep.Contains(giaTri))
        {
            throw new ValidationFailedException(truong, "Giá trị lọc không hợp lệ.");
        }
    }

    // Ảnh không được xem thì chỉ đếm, không đọc tệp. URL xin qua IFileUrlProvider nên chính sách tệp kiểm lại lần nữa,
    // kể cả khi chủ ảnh vừa đổi chế độ xem giữa chừng.
    private async Task<(List<AnhMocDto> Anh, int SoAnhAn)> LayAnhAsync(
        lo_trinh loTrinh, IReadOnlyList<chi_so_co_the> cacLanGhi, Guid taiKhoanId, Func<chi_so_co_the, int> tuan,
        CancellationToken cancellationToken)
    {
        var xemDuoc = new List<(chi_so_co_the ChiSo, Guid TepId)>();
        var soAnhAn = 0;
        foreach (var chiSo in cacLanGhi)
        {
            if (!truyCap.BLDuocXemAnhCoThe(loTrinh, chiSo, taiKhoanId))
            {
                soAnhAn++;
                continue;
            }

            var tepIds = await fileLienKet.BLLayTepAsync(
                new DoiTuongTep(nameof(LoaiDoiTuongTepTin.chi_so_co_the), chiSo.Id),
                ChiSoService.MucDichAnh,
                cancellationToken);
            // Một bản ghi dính hai ảnh (TODO(DB) ở ChiSoService) thì không biết ảnh nào theo chế độ đã chọn: chỉ chủ ảnh xem.
            if (tepIds.Count > 1 && chiSo.hoc_vien_id != taiKhoanId)
            {
                soAnhAn++;
            }
            else if (tepIds.Count > 0)
            {
                xemDuoc.Add((chiSo, tepIds[0]));
            }
        }

        var urls = await fileUrls.BLLayUrlsAsync(taiKhoanId, xemDuoc.Select(a => a.TepId).ToList(), cancellationToken);
        var anh = xemDuoc
            .Where(a => urls.ContainsKey(a.TepId))
            .Select(a => new AnhMocDto(
                a.ChiSo.Id, Utc(a.ChiSo.ngay_do), tuan(a.ChiSo), urls[a.TepId].Url, a.ChiSo.che_do_xem_anh.ToString()))
            .ToList();
        return (anh, soAnhAn);
    }

    // Nhận xét PT gần nhất trên một check-in (adr.md, N19).
    private async Task<NhanXetPtDto?> NhanXetMoiNhatAsync(
        IReadOnlyList<nhat_ky_hoat_dong> checkIn, Guid taiKhoanId, CancellationToken cancellationToken)
    {
        var moiNhat = checkIn
            .Where(n => n is { nhan_xet.Length: > 0, nguoi_danh_gia_id: not null, ngay_danh_gia: not null })
            .MaxBy(n => n.ngay_danh_gia);
        if (moiNhat is null)
        {
            return null;
        }

        var nguoiId = moiNhat.nguoi_danh_gia_id!.Value;
        var nguoi = await nguoiLoTrinh.BLLayNguoiAsync(taiKhoanId, [nguoiId], cancellationToken);
        return new NhanXetPtDto(nguoi[nguoiId], moiNhat.nhan_xet!, Utc(moiNhat.ngay_danh_gia!.Value));
    }

    private async Task<lo_trinh> LayLoTrinhAsync(Guid id, CancellationToken cancellationToken) =>
        await loTrinhs.DLGetByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lộ trình.");

    private Guid TaiKhoanIdHienTai() => currentUser.UserId ?? throw new UnauthorizedException();

    private static HoatDongThanhVien HoatDong(
        lo_trinh_thanh_vien t, IReadOnlyCollection<nhat_ky_hoat_dong> checkIn, IReadOnlyCollection<chi_so_co_the> ghiNhan) =>
        new(t.ngay_bat_dau ?? DateTime.MaxValue.AddDays(-1), t.ngay_ket_thuc, checkIn, ghiNhan);

    private static DateTime Utc(DateTime luc) => DateTime.SpecifyKind(luc, DateTimeKind.Utc);

    private sealed record Muc(Guid HocVienId, DateOnly Ngay, NhiemVuTrongNgay NhiemVu);
}
