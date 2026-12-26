using GymBase.Base;
using GymBase.Base.Exceptions;
using GymBase.BLBiz.BLGoiDichVu;
using GymBase.BLBiz.BLNguoiDung;
using GymBase.DLBiz.Contract.DLThongKe;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.DanhMuc;
using GymBase.ModuleContracts.TaiKhoan;

namespace GymBase.BLBiz.BLTongQuan;

/// <summary>Số liệu trang tổng quan của Admin.</summary>
public sealed class TongQuanService(
    IThongKeRepository thongKes,
    ITaiKhoanTraCuu taiKhoans,
    GoiDichVuQuanTriService gois,
    NguoiDungNganService nguoiDungs,
    IDanhMucTraCuu danhMucs,
    TimeProvider timeProvider)
{
    public const int SoNgayMacDinh = 30;

    private const int SoNgayToiDa = 90;
    private const int SoNgayDungGanDay = 7;
    private const int SoViecUuTien = 6;
    private const int SoMucTieu = 6;

    /// <param name="soNgay">Độ dài kỳ báo cáo, tính cả hôm nay (giờ Việt Nam), 7 đến 90.</param>
    /// <exception cref="ValidationFailedException">Số ngày ngoài khoảng cho phép.</exception>
    public async Task<TongQuanDto> BLLayTongQuanAsync(int soNgay, CancellationToken cancellationToken)
    {
        if (soNgay is < 7 or > SoNgayToiDa)
        {
            throw new ValidationFailedException("so_ngay", $"Số ngày phải từ 7 đến {SoNgayToiDa}.");
        }

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var ngayDau = GioVietNam.NgayCua(now).AddDays(1 - soNgay);
        var tu = GioVietNam.DauNgayUtc(ngayDau);

        // Lấy gấp đôi khoảng thời gian để có số của kỳ trước mà không phải truy vấn thêm.
        var taiKhoan = await taiKhoans.BLThongKeAsync(tu.AddDays(-soNgay), now.AddDays(-SoNgayDungGanDay), cancellationToken);
        var theoVaiTro = await thongKes.DLCountLoaiNguoiDungAsync(cancellationToken);
        var pts = await thongKes.DLCountPtAsync(cancellationToken);
        var nguoiDung = TinhNguoiDung(taiKhoan, theoVaiTro, ngayDau);

        return new TongQuanDto(
            soNgay,
            nguoiDung,
            new TongQuanPtDto(
                pts.Values.Sum(),
                pts.GetValueOrDefault(TrangThaiXacMinh.da_xac_minh),
                pts.GetValueOrDefault(TrangThaiXacMinh.chua_xac_minh) + pts.GetValueOrDefault(TrangThaiXacMinh.dang_xem_xet),
                pts.GetValueOrDefault(TrangThaiXacMinh.tu_choi)),
            await LayGoiAsync(nguoiDung.tong, cancellationToken),
            await LayLoTrinhAsync(tu, cancellationToken),
            await LayNoiDungAsync(tu, cancellationToken),
            await BLLayViecChoAsync(cancellationToken),
            await LayViecUuTienAsync(cancellationToken),
            await LayTheoNgayAsync(ngayDau, soNgay, tu, taiKhoan.MoiTheoNgay, cancellationToken),
            await LayMucTieuAsync(cancellationToken),
            (await thongKes.DLCountThietBiAsync(cancellationToken))
                .Select(t => new NhanSoLuongDto(t.Key.ToString(), t.Key == NenTang.ios ? "iOS" : "Android", t.Value))
                .OrderByDescending(t => t.so_luong)
                .ToList());
    }

    public async Task<ViecChoDto> BLLayViecChoAsync(CancellationToken cancellationToken)
    {
        var s = await thongKes.DLCountViecChoAsync(cancellationToken);

        // Tệp có khiếu nại đã nằm trong hàng chờ kiểm duyệt nên không cộng khiếu nại vào tổng.
        return new ViecChoDto(
            s.PtChoDuyet, s.KiemDuyet, s.BaoCao, s.BaoCaoNghiemTrong, s.KhieuNai, s.PtChoDuyet + s.KiemDuyet + s.BaoCao);
    }

    /// <summary>Người dùng không tính tài khoản quản trị.</summary>
    private static TongQuanNguoiDungDto TinhNguoiDung(
        ThongKeTaiKhoan taiKhoan, IReadOnlyDictionary<LoaiNguoiDung, int> theoVaiTro, DateOnly ngayDau)
    {
        var tong = taiKhoan.Tong - taiKhoan.QuanTri;
        return new TongQuanNguoiDungDto(
            tong,
            theoVaiTro.GetValueOrDefault(LoaiNguoiDung.hoc_vien),
            theoVaiTro.GetValueOrDefault(LoaiNguoiDung.pt),
            theoVaiTro.GetValueOrDefault(LoaiNguoiDung.ca_hai),
            Math.Max(0, tong - theoVaiTro.Values.Sum()),
            taiKhoan.QuanTri,
            taiKhoan.BiKhoa,
            taiKhoan.DungGanDay,
            taiKhoan.MoiTheoNgay.Where(n => n.Key >= ngayDau).Sum(n => n.Value),
            taiKhoan.MoiTheoNgay.Where(n => n.Key < ngayDau).Sum(n => n.Value));
    }

    private async Task<IReadOnlyList<TongQuanGoiDto>> LayGoiAsync(int tongNguoiDung, CancellationToken cancellationToken)
    {
        var danhSach = await gois.BLLayDanhSachAsync(cancellationToken);
        var daGan = danhSach.Where(g => !g.mac_dinh).Sum(g => g.so_nguoi_dung);
        return danhSach
            .Select(g => new TongQuanGoiDto(
                g.id, g.ma, g.ten, g.mac_dinh, g.mac_dinh ? Math.Max(0, tongNguoiDung - daGan) : g.so_nguoi_dung, g.sap_het_han))
            .OrderByDescending(g => g.so_nguoi_dung)
            .ToList();
    }

    private async Task<TongQuanLoTrinhDto> LayLoTrinhAsync(DateTime tu, CancellationToken cancellationToken)
    {
        var s = await thongKes.DLCountLoTrinhAsync(tu, cancellationToken);
        return new TongQuanLoTrinhDto(
            s.TheoTrangThai.GetValueOrDefault(TrangThaiLoTrinh.dang_hoat_dong),
            s.TheoTrangThai.GetValueOrDefault(TrangThaiLoTrinh.tam_dung),
            s.TheoTrangThai.GetValueOrDefault(TrangThaiLoTrinh.hoan_thanh),
            s.TheoTrangThai.GetValueOrDefault(TrangThaiLoTrinh.that_bai),
            s.MoiTao,
            s.HocVienDangTap);
    }

    private async Task<TongQuanNoiDungDto> LayNoiDungAsync(DateTime tu, CancellationToken cancellationToken)
    {
        var s = await thongKes.DLCountNoiDungAsync(tu, cancellationToken);
        return new TongQuanNoiDungDto(
            s.TongBaiViet, s.BaiVietDangAn, s.BaiVietMoi, s.BinhLuanMoi, s.LuotThichMoi, s.TinNhanMoi, s.CuocGoiMoi, s.KetBanMoi);
    }

    private async Task<IReadOnlyList<ViecUuTienDto>> LayViecUuTienAsync(CancellationToken cancellationToken)
    {
        var viecs = await thongKes.DLGetViecCanXuLyAsync(SoViecUuTien, cancellationToken);
        var nguois = await nguoiDungs.BLLayAsync(viecs.Select(v => (Guid?)v.NguoiLienQuanId), cancellationToken);
        return viecs
            .Select(v => new ViecUuTienDto(
                v.Loai, v.Id, nguois.GetValueOrDefault(v.NguoiLienQuanId), v.ChiTiet, v.NghiemTrong, v.TuLuc))
            .ToList();
    }

    /// <summary>Đủ mọi ngày trong kỳ, ngày không phát sinh thì là 0.</summary>
    private async Task<IReadOnlyList<DiemTheoNgayDto>> LayTheoNgayAsync(
        DateOnly ngayDau, int soNgay, DateTime tu, IReadOnlyDictionary<DateOnly, int> taiKhoanMoi, CancellationToken cancellationToken)
    {
        var baiViets = await thongKes.DLCountBaiVietTheoNgayAsync(tu, cancellationToken);
        var checkIns = await thongKes.DLCountCheckInTheoNgayAsync(ngayDau, cancellationToken);
        return Enumerable.Range(0, soNgay)
            .Select(i => ngayDau.AddDays(i))
            .Select(ngay => new DiemTheoNgayDto(
                ngay, taiKhoanMoi.GetValueOrDefault(ngay), baiViets.GetValueOrDefault(ngay), checkIns.GetValueOrDefault(ngay)))
            .ToList();
    }

    private async Task<IReadOnlyList<NhanSoLuongDto>> LayMucTieuAsync(CancellationToken cancellationToken)
    {
        var theoId = await thongKes.DLCountMucTieuAsync(SoMucTieu, cancellationToken);
        var tens = await danhMucs.BLLayTenDayDuAsync(theoId.Keys.ToList(), cancellationToken);
        return theoId
            .Where(m => tens.ContainsKey(m.Key))
            .Select(m => new NhanSoLuongDto(m.Key.ToString(), tens[m.Key], m.Value))
            .OrderByDescending(m => m.so_luong)
            .ToList();
    }
}
