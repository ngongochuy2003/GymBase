using System.Buffers.Text;
using System.Text.Json;
using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.Base.Validation;
using GymBase.BLBiz.BaiViet;
using GymBase.DLBiz.Contract.DLTimKiem;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLTimKiem;

/// <summary>Tìm người và bài viết (docs/architecture/tim-kiem-nguoi-va-bai-viet.md).</summary>
public sealed class TimKiemService(
    ITimKiemRepository repository,
    BaiVietService baiVietService,
    ITaiKhoanTrangThaiProvider taiKhoans,
    ICurrentUser currentUser,
    IValidator<TimKiemRequest> baiVietValidator,
    IValidator<TimNguoiRequest> nguoiValidator)
{
    public async Task<CursorResult<NguoiTimKiemDto>> BLTimNguoiAsync(TimNguoiRequest request, CancellationToken cancellationToken)
    {
        await nguoiValidator.ValidateOrThrowAsync(request, cancellationToken);
        var soLuong = SoLuong(request.page_size);
        var loai = string.IsNullOrEmpty(request.loai) ? (LoaiNguoiDung?)null : Enum.Parse<LoaiNguoiDung>(request.loai);

        // Lấy dư một dòng để biết còn đoạn sau mà không phải đếm.
        var loaiTru = await taiKhoans.BLLayIdCanAnAsync(gomAdmin: true, cancellationToken);
        var rows = await repository.DLFindNguoiAsync(
            NguoiTim(), request.search!.Trim(), loai, loaiTru, GiaiConTro<ConTroNguoi>(request.cursor), soLuong + 1, cancellationToken);
        var trang = rows.Take(soLuong).ToList();
        var anh = await baiVietService.BLLayUrlAnhAsync(
            trang.Where(n => n.anh_dai_dien_tep_tin_id is not null).Select(n => n.anh_dai_dien_tep_tin_id!.Value).ToList(),
            cancellationToken);

        var data = trang.Select(n => new NguoiTimKiemDto(
            n.tai_khoan_id,
            n.ten_hien_thi,
            n.ten_nguoi_dung,
            n.anh_dai_dien_tep_tin_id is { } tep && anh.TryGetValue(tep, out var url) ? url : null,
            n.loai_nguoi_dung is LoaiNguoiDung.pt or LoaiNguoiDung.ca_hai,
            n.nhom switch { NhomQuanHe.BanBe => "ban_be", NhomQuanHe.DangTheoDoi => "dang_theo_doi", _ => null })).ToList();

        var cuoi = rows.Count > soLuong ? trang[^1] : null;
        return new CursorResult<NguoiTimKiemDto>(
            data, soLuong, cuoi is null ? null : MaConTro(new ConTroNguoi(cuoi.nhom, cuoi.ten_hien_thi, cuoi.tai_khoan_id)));
    }

    public async Task<CursorResult<BaiVietDto>> BLTimBaiVietAsync(TimKiemRequest request, CancellationToken cancellationToken)
    {
        await baiVietValidator.ValidateOrThrowAsync(request, cancellationToken);
        var soLuong = SoLuong(request.page_size);

        // Bài công khai của Admin vẫn hiện, chỉ loại bài của tài khoản bị khóa.
        var biKhoa = await taiKhoans.BLLayIdCanAnAsync(gomAdmin: false, cancellationToken);
        var rows = await repository.DLFindBaiVietAsync(
            NguoiTim(), request.search!.Trim(), biKhoa, GiaiConTro<ConTroBaiViet>(request.cursor), soLuong + 1, cancellationToken);
        var trang = rows.Take(soLuong).ToList();
        var data = await baiVietService.BLDungDtoAsync(trang, cancellationToken);

        var cuoi = rows.Count > soLuong ? trang[^1] : null;
        return new CursorResult<BaiVietDto>(
            data, soLuong, cuoi?.ngay_dang is { } ngay ? MaConTro(new ConTroBaiViet(ngay, cuoi.Id)) : null);
    }

    private Guid NguoiTim() => currentUser.UserId ?? throw new UnauthorizedException();

    private static int SoLuong(int pageSize) =>
        pageSize < 1 ? TimKiemRequest.DefaultPageSize : Math.Min(pageSize, TimKiemRequest.MaxPageSize);

    private static string MaConTro<T>(T conTro) => Base64Url.EncodeToString(JsonSerializer.SerializeToUtf8Bytes(conTro));

    private static T? GiaiConTro<T>(string? cursor) where T : class
    {
        if (string.IsNullOrEmpty(cursor))
        {
            return null;
        }

        try
        {
            return JsonSerializer.Deserialize<T>(Base64Url.DecodeFromChars(cursor));
        }
        catch (Exception ex) when (ex is FormatException or JsonException)
        {
            throw new ValidationFailedException(new Dictionary<string, string[]> { ["cursor"] = ["Con trỏ không hợp lệ."] });
        }
    }
}
