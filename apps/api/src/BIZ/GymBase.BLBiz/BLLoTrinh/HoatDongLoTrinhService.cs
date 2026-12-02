using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.BLBiz.BLTruyCap;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLNhatKyHoatDong;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>
/// "Hoạt động gần đây" của người quản lý lộ trình, dựng từ dữ liệu đã có: học viên tham gia hoặc từ chối, gửi check-in, PT
/// đánh giá, lộ trình đóng. Chỉ có tên người và tên nhiệm vụ: không có ảnh, ghi chú, nhận xét hay số đo, vì đó là nội dung riêng
/// của học viên. Chưa có: sửa kế hoạch, ghi cân nặng và ảnh cơ thể (không lưu lúc nào xảy ra hoặc không nên lộ).
/// </summary>
public sealed class HoatDongLoTrinhService(
    ILoTrinhRepository loTrinhs,
    INhatKyHoatDongRepository nhatKys,
    NguoiLoTrinhService nguoiLoTrinh,
    TruyCapService truyCap,
    ICurrentUser currentUser)
{
    /// <summary>Một trang hoạt động của lộ trình, mới nhất trước.</summary>
    /// <exception cref="ForbiddenException">Không phải người quản lý lộ trình.</exception>
    /// <exception cref="NotFoundException">Không có lộ trình.</exception>
    public async Task<TrangHoatDongLoTrinhDto> BLLayHoatDongAsync(
        Guid loTrinhId, PagingRequest request, CancellationToken cancellationToken)
    {
        var taiKhoanId = currentUser.UserId ?? throw new UnauthorizedException();
        var loTrinh = await loTrinhs.DLGetByIdAsync(loTrinhId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lộ trình.");
        truyCap.BLKiemTraNguoiQuanLy(loTrinh, taiKhoanId, "Chỉ người quản lý lộ trình xem được hoạt động.");

        var thanhVien = await loTrinhs.DLFindThanhVienAsync([loTrinhId], cancellationToken);
        var coDuLieu = thanhVien.Where(truyCap.BLCoDuLieu).ToList();
        var nhatKy = coDuLieu.Count == 0
            ? []
            : await nhatKys.DLFindByThanhVienAsync(
                coDuLieu.Select(t => t.Id).ToList(), loTrinh.ngay_bat_dau, LoTrinhService.NgayKetThuc(loTrinh),
                cancellationToken);
        var tieuDe = (await loTrinhs.DLFindLichAsync([loTrinhId], cancellationToken))
            .ToDictionary(d => d.Id, d => d.tieu_de);

        var viec = new List<(string Id, string Loai, DateTime Luc, Guid? Nguoi, Func<IReadOnlyDictionary<Guid, NguoiDto>, string> NoiDung)>();
        // Người tự tạo vào thẳng lộ trình của mình nên không tính là "tham gia".
        foreach (var t in thanhVien.Where(t => t.hoc_vien_id != loTrinh.nguoi_tao_id && t.ngay_phan_hoi is not null))
        {
            if (t.trang_thai == TrangThaiThanhVien.tu_choi)
            {
                viec.Add(($"tu_choi:{t.Id}", "tu_choi", t.ngay_phan_hoi!.Value, t.hoc_vien_id,
                    n => $"{n[t.hoc_vien_id].ten_hien_thi} đã từ chối lời mời."));
            }
            else if (truyCap.BLCoDuLieu(t))
            {
                viec.Add(($"tham_gia:{t.Id}", "tham_gia", t.ngay_phan_hoi!.Value, t.hoc_vien_id,
                    n => $"{n[t.hoc_vien_id].ten_hien_thi} đã tham gia lộ trình."));
            }
        }

        foreach (var n in nhatKy)
        {
            var ten = n.lich_nhiem_vu_id is { } dong && tieuDe.TryGetValue(dong, out var tieu) ? tieu : "nhiệm vụ";
            viec.Add(($"check_in:{n.Id}", "check_in", n.ngay_tao, n.hoc_vien_id,
                nguoi => $"{nguoi[n.hoc_vien_id].ten_hien_thi} đã check-in \"{ten}\"."));
            if (n is { ngay_danh_gia: { } luc, nguoi_danh_gia_id: { } ptId })
            {
                var cach = n.trang_thai == TrangThaiNhatKy.dat ? "đã duyệt" : "yêu cầu bổ sung";
                viec.Add(($"danh_gia:{n.Id}", "danh_gia", luc, ptId,
                    nguoi => $"{nguoi[ptId].ten_hien_thi} {cach} check-in \"{ten}\" của {nguoi[n.hoc_vien_id].ten_hien_thi}."));
            }
        }

        if (loTrinh.ngay_dong is { } ngayDong)
        {
            var ketQua = loTrinh.trang_thai == TrangThaiLoTrinh.hoan_thanh ? "hoàn thành" : "thất bại";
            viec.Add(($"dong:{loTrinh.Id}", "dong", ngayDong, loTrinh.nguoi_dong_id,
                _ => $"Lộ trình đã đóng với kết quả {ketQua}."));
        }

        var trang = request.Normalize();
        var sapXep = viec.OrderByDescending(v => v.Luc).ThenBy(v => v.Id).ToList();
        var trangNay = sapXep.Skip(trang.Skip).Take(trang.page_size).ToList();
        var nguoiIds = trangNay.SelectMany(v => new[] { v.Nguoi }).OfType<Guid>()
            .Concat(nhatKy.Select(n => n.hoc_vien_id));
        var nguoiDto = await nguoiLoTrinh.BLLayNguoiAsync(taiKhoanId, nguoiIds, cancellationToken);

        return new TrangHoatDongLoTrinhDto(
            trangNay.Select(v => new HoatDongLoTrinhDto(
                v.Id,
                v.Loai,
                DateTime.SpecifyKind(v.Luc, DateTimeKind.Utc),
                v.Nguoi is { } id ? nguoiDto[id] : null,
                v.NoiDung(nguoiDto))).ToList(),
            new PagingMeta(trang.page, trang.page_size, sapXep.Count));
    }
}
