using GymBase.Entities.Biz.Enums;

namespace GymBase.DLBiz.Contract.DLThongKe;

/// <summary>Số nội dung và tương tác phát sinh từ một mốc thời gian; <paramref name="TongBaiViet"/> và <paramref name="BaiVietDangAn"/> là toàn hệ thống.</summary>
public sealed record SoLieuNoiDung(
    int TongBaiViet, int BaiVietDangAn, int BaiVietMoi, int BinhLuanMoi, int LuotThichMoi, int TinNhanMoi, int CuocGoiMoi, int KetBanMoi);

/// <summary>Số việc đang chờ Admin xử lý.</summary>
public sealed record SoLieuViecCho(int PtChoDuyet, int KiemDuyet, int BaoCao, int BaoCaoNghiemTrong, int KhieuNai);

/// <summary>Một việc chờ xử lý trong danh sách ưu tiên.</summary>
/// <param name="Loai"><c>pt</c>, <c>bao_cao</c> hoặc <c>khieu_nai</c>.</param>
/// <param name="NguoiLienQuanId">PT chờ duyệt, người báo cáo hoặc người khiếu nại.</param>
/// <param name="ChiTiet">Lý do báo cáo; null với loại khác.</param>
public sealed record ViecCanXuLy(string Loai, Guid Id, Guid NguoiLienQuanId, string? ChiTiet, bool NghiemTrong, DateTime TuLuc);

/// <summary>Số người dùng một gói trả phí còn hiệu lực, và số sắp hết hạn trong đó.</summary>
public sealed record SoLieuGoi(Guid GoiDichVuId, int SoNguoiDung, int SapHetHan);

/// <summary>Số lộ trình theo trạng thái và số tạo mới từ mốc được hỏi.</summary>
public sealed record SoLieuLoTrinh(IReadOnlyDictionary<TrangThaiLoTrinh, int> TheoTrangThai, int MoiTao, int HocVienDangTap);
