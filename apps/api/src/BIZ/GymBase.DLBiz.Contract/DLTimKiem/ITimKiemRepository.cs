using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.DLBiz.Contract.DLTimKiem;

/// <summary>Quan hệ của người trong kết quả với người đang tìm; cũng là thứ tự xếp nhóm.</summary>
public enum NhomQuanHe
{
    BanBe = 0,
    DangTheoDoi = 1,
    Khac = 2,
}

public sealed record NguoiTimThay(
    Guid tai_khoan_id,
    string ten_hien_thi,
    string? ten_nguoi_dung,
    LoaiNguoiDung loai_nguoi_dung,
    Guid? anh_dai_dien_tep_tin_id,
    NhomQuanHe nhom);

/// <summary>Vị trí của người cuối đoạn trước, theo đúng thứ tự xếp (nhóm, tên, Id).</summary>
public sealed record ConTroNguoi(NhomQuanHe nhom, string ten, Guid id);

/// <summary>Vị trí của bài cuối đoạn trước, theo đúng thứ tự xếp: ngày đăng giảm dần, rồi Id tăng dần.</summary>
public sealed record ConTroBaiViet(DateTime ngay_dang, Guid id);

/// <summary>Tìm người và bài viết. Mọi điều kiện ai thấy gì nằm trong truy vấn, không lọc sau khi đã cắt đoạn.</summary>
public interface ITimKiemRepository
{
    /// <summary>
    /// Người có tên hiển thị hoặc tên người dùng chứa từ khóa: bỏ <paramref name="loaiTru"/> và hai bên đã chặn nhau.
    /// </summary>
    /// <param name="loaiTru">Tài khoản không được hiện (bị khóa, Admin); BL lấy từ nhóm Auth.</param>
    /// <param name="loai"><c>pt</c> hoặc <c>hoc_vien</c> (người vừa là cả hai khớp cả hai); null là tất cả.</param>
    Task<IReadOnlyList<NguoiTimThay>> DLFindNguoiAsync(
        Guid nguoiTimId, string tuKhoa, LoaiNguoiDung? loai, IReadOnlyCollection<Guid> loaiTru, ConTroNguoi? sau, int soLuong,
        CancellationToken ct = default);

    /// <summary>
    /// Bài đã đăng có nội dung chứa từ khóa mà người tìm được xem, mới nhất trước: bỏ bài của <paramref name="tacGiaLoaiTru"/>, của hai bên đã chặn
    /// nhau và bài người tìm đã báo cáo.
    /// </summary>
    Task<IReadOnlyList<bai_viet>> DLFindBaiVietAsync(
        Guid nguoiTimId, string tuKhoa, IReadOnlyCollection<Guid> tacGiaLoaiTru, ConTroBaiViet? sau, int soLuong,
        CancellationToken ct = default);
}
