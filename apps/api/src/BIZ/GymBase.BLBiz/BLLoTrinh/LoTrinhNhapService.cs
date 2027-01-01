using System.Text.Json;
using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Entities;
using GymBase.Base.Exceptions;
using GymBase.Base.Validation;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>Nháp của form tạo lộ trình. Mọi hàm chỉ đụng nháp của người gọi.</summary>
public sealed class LoTrinhNhapService(
    ILoTrinhNhapRepository nhaps,
    IFileLienKet fileLienKet,
    IFileUrlProvider fileUrls,
    IValidator<LoTrinhNhapLuuDto> validator,
    IGiaoDich giaoDich,
    ICurrentUser currentUser,
    TimeProvider timeProvider)
{
    public async Task<LoTrinhNhapDto> BLXemNhapAsync(CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        if (await nhaps.DLFindByNguoiTaoAsync(taiKhoanId, cancellationToken) is not { } nhap)
        {
            return new LoTrinhNhapDto(null, []);
        }

        var noiDung = JsonSerializer.Deserialize<NoiDungNhap>(nhap.du_lieu)!;
        var urls = await fileUrls.BLLayUrlsAsync(taiKhoanId, noiDung.anh_tep_tin_ids, cancellationToken);
        return new LoTrinhNhapDto(
            noiDung.du_lieu,
            noiDung.anh_tep_tin_ids.Where(urls.ContainsKey).Select(id => new AnhNhapDto(id, urls[id].Url)).ToList());
    }

    /// <summary>Ghi đè nháp, gắn ảnh vào nháp và gỡ ảnh không còn dùng.</summary>
    public async Task BLLuuNhapAsync(LoTrinhNhapLuuDto dto, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        await validator.ValidateOrThrowAsync(dto, cancellationToken);

        // Lưu nháp lần đầu hai lần cùng lúc: lần sau phải thấy nháp vừa tạo để ghi đè.
        await giaoDich.ExecuteKhoaTaiKhoanAsync([taiKhoanId], ct => LuuNhapAsync(taiKhoanId, dto, ct), cancellationToken);
    }

    private async Task LuuNhapAsync(Guid taiKhoanId, LoTrinhNhapLuuDto dto, CancellationToken cancellationToken)
    {
        var cu = await nhaps.DLFindByNguoiTaoAsync(taiKhoanId, cancellationToken);
        var nhap = cu ?? new lo_trinh_nhap { nguoi_tao_id = taiKhoanId };
        var anhIds = dto.anh_tep_tin_ids!.Distinct().ToList();
        var doiTuong = LoTrinhNhapTep.DoiTuong(nhap.Id);

        // Gắn ảnh trước khi lưu để tệp sai thì nháp cũ giữ nguyên.
        await fileLienKet.BLGanLaiAsync(
            taiKhoanId, anhIds, doiTuong.Loai, doiTuong.Id, [LoTrinhService.MucDichAnh], doiTuong, cancellationToken);

        nhap.du_lieu = JsonSerializer.Serialize(new NoiDungNhap(dto.du_lieu, anhIds));
        var now = timeProvider.GetUtcNow().UtcDateTime;
        if (cu is null)
        {
            nhap.MarkCreated(currentUser.UserName, now);
            try
            {
                await nhaps.DLInsertAsync(nhap, cancellationToken);
            }
            catch
            {
                // Nháp không có thật: trả ảnh về chưa gắn để không mồ côi.
                await fileLienKet.BLGoAsync(doiTuong, LoTrinhService.MucDichAnh, [], CancellationToken.None);
                throw;
            }
        }
        else
        {
            nhap.MarkUpdated(currentUser.UserName, now);
            await nhaps.DLUpdateAsync(nhap, cancellationToken);
        }

        await fileLienKet.BLGoAsync(doiTuong, LoTrinhService.MucDichAnh, anhIds, cancellationToken);
    }

    public async Task BLXoaNhapAsync(CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        if (await nhaps.DLFindByNguoiTaoAsync(taiKhoanId, cancellationToken) is not { } nhap)
        {
            return;
        }

        // Gỡ ảnh trước: lỗi giữa chừng thì nháp còn đó, gọi lại vẫn dọn được.
        await fileLienKet.BLGoAsync(
            LoTrinhNhapTep.DoiTuong(nhap.Id), LoTrinhService.MucDichAnh, [], cancellationToken);
        await nhaps.DLDeleteByNguoiTaoAsync(taiKhoanId, cancellationToken);
    }

    private Guid TaiKhoanIdHienTai() => currentUser.UserId ?? throw new UnauthorizedException();

    // Cột du_lieu giữ form kèm danh sách ảnh, để đọc lại mà không phải hiểu hình dạng form.
    private sealed record NoiDungNhap(JsonElement du_lieu, List<Guid> anh_tep_tin_ids);
}

/// <summary>Ảnh đang gắn vào một nháp.</summary>
internal static class LoTrinhNhapTep
{
    public static DoiTuongTep DoiTuong(Guid nhapId) => new(nameof(LoaiDoiTuongTepTin.lo_trinh_nhap), nhapId);
}
