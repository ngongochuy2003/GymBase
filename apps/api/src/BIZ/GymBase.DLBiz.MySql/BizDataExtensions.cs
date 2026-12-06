using GymBase.DLBiz.Contract;
using GymBase.DLBiz.Contract.DLChanTaiKhoan;
using GymBase.DLBiz.Contract.DLChiSoCoThe;
using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.DLBiz.Contract.DLKetBan;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.DLBiz.Contract.DLTheoDoi;
using GymBase.DLBiz.MySql.DLChanTaiKhoan;
using GymBase.DLBiz.MySql.DLChiSoCoThe;
using GymBase.DLBiz.MySql.DLHoSoNguoiDung;
using GymBase.DLBiz.MySql.DLKetBan;
using GymBase.DLBiz.MySql.DLLoTrinh;
using GymBase.DLBiz.MySql.DLNhanTin;
using GymBase.DLBiz.MySql.DLTheoDoi;
using Microsoft.Extensions.DependencyInjection;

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
        services.AddScoped<ITheoDoiRepository, TheoDoiRepository>();
        services.AddScoped<IChanTaiKhoanRepository, ChanTaiKhoanRepository>();
        services.AddScoped<ILoTrinhRepository, LoTrinhRepository>();
        services.AddScoped<ILoTrinhThanhVienRepository, LoTrinhThanhVienRepository>();
        services.AddScoped<ICuocTroChuyenRepository, CuocTroChuyenRepository>();
        services.AddScoped<ITinNhanRepository, TinNhanRepository>();
        return services;
    }
}
