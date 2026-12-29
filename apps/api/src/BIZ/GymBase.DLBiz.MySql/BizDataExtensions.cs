using GymBase.DLBiz.Contract.DLXoaDuLieu;
using GymBase.DLBiz.MySql.DLXoaDuLieu;
using GymBase.DLBiz.Contract;
using GymBase.DLBiz.Contract.DLBaoCao;
using GymBase.DLBiz.Contract.DLTimKiem;
using GymBase.DLBiz.MySql.DLTimKiem;
using GymBase.DLBiz.Contract.DLChanTaiKhoan;
using GymBase.DLBiz.Contract.DLCuocGoi;
using GymBase.DLBiz.Contract.DLChiSoCoThe;
using GymBase.DLBiz.Contract.DLGoiDichVu;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.DLBiz.Contract.DLKetBan;
using GymBase.DLBiz.Contract.DLNhatKyHoatDong;
using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.DLBiz.Contract.DLTheoDoi;
using GymBase.DLBiz.MySql.DLBaoCao;
using GymBase.DLBiz.MySql.DLChanTaiKhoan;
using GymBase.DLBiz.MySql.DLCuocGoi;
using GymBase.DLBiz.MySql.DLChiSoCoThe;
using GymBase.DLBiz.MySql.DLGoiDichVu;
using GymBase.DLBiz.MySql.DLLoTrinh;
using GymBase.DLBiz.MySql.DLHoSoNguoiDung;
using GymBase.DLBiz.MySql.DLKetBan;
using GymBase.DLBiz.MySql.DLNhatKyHoatDong;
using GymBase.DLBiz.MySql.DLNhanTin;
using GymBase.DLBiz.MySql.DLTheoDoi;
using Microsoft.Extensions.DependencyInjection;

using GymBase.DLBiz.Contract.DLBaiVietQuanTri;
using GymBase.DLBiz.Contract.DLHoSoPt;
using GymBase.DLBiz.Contract.DLLichSuChinhSua;
using GymBase.DLBiz.Contract.DLThongKe;
using GymBase.DLBiz.MySql.DLBaiVietQuanTri;
using GymBase.DLBiz.MySql.DLHoSoPt;
using GymBase.DLBiz.MySql.DLLichSuChinhSua;
using GymBase.DLBiz.MySql.DLThongKe;

namespace GymBase.DLBiz.MySql;

public static class BizDataExtensions
{
    /// <summary>
    /// Đăng ký repository MySQL của nhóm Biz: bài viết và tương tác, hồ sơ, chỉ số cơ thể, kết nối PT. Thêm repository
    /// mới của nhóm thì thêm ở đây.
    /// </summary>
    public static IServiceCollection AddBizData(this IServiceCollection services)
    {
        services.AddScoped<IBaiVietRepository, BaiVietRepository>();
        services.AddScoped<ITuongTacBaiVietRepository, TuongTacBaiVietRepository>();
        services.AddScoped<IHoSoNguoiDungRepository, HoSoNguoiDungRepository>();
        services.AddScoped<IChiSoCoTheRepository, ChiSoCoTheRepository>();
        services.AddScoped<IKetBanRepository, KetBanRepository>();
        services.AddScoped<ILoTrinhRepository, LoTrinhRepository>();
        services.AddScoped<ILoTrinhNhapRepository, LoTrinhNhapRepository>();
        services.AddScoped<INhatKyHoatDongRepository, NhatKyHoatDongRepository>();
        services.AddScoped<IGoiDichVuRepository, GoiDichVuRepository>();
        services.AddScoped<ITheoDoiRepository, TheoDoiRepository>();
        services.AddScoped<IChanTaiKhoanRepository, ChanTaiKhoanRepository>();
        services.AddScoped<ILoTrinhThanhVienRepository, LoTrinhThanhVienRepository>();
        services.AddScoped<ICuocTroChuyenRepository, CuocTroChuyenRepository>();
        services.AddScoped<ITinNhanRepository, TinNhanRepository>();
        services.AddScoped<ICuocGoiRepository, CuocGoiRepository>();
        services.AddScoped<IBaoCaoViPhamRepository, BaoCaoViPhamRepository>();
        services.AddScoped<ITimKiemRepository, TimKiemRepository>();
        services.AddScoped<IXoaDuLieuRepository, XoaDuLieuRepository>();
        AddQuanTri(services);
        return services;
    }

    /// <summary>Repository chỉ dùng cho trang quản trị.</summary>
    private static void AddQuanTri(IServiceCollection services)
    {
        services.AddScoped<ITaiKhoanGoiRepository, TaiKhoanGoiRepository>();
        services.AddScoped<ILichSuChinhSuaRepository, LichSuChinhSuaRepository>();
        services.AddScoped<IHoSoPtRepository, HoSoPtRepository>();
        services.AddScoped<IBaiVietQuanTriRepository, BaiVietQuanTriRepository>();
        services.AddScoped<ILoTrinhQuanTriRepository, LoTrinhQuanTriRepository>();
        services.AddScoped<IHoatDongTaiKhoanRepository, HoatDongTaiKhoanRepository>();
        services.AddScoped<IThongKeRepository, ThongKeRepository>();
    }
}
