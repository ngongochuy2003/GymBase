using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.Base.Validation;
using GymBase.DLThongBao.Contract;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.QuanTri;
using GymBase.ModuleContracts.TaiKhoan;

namespace GymBase.BLThongBao.BLDotThongBao;

/// <summary>Admin tạo và theo dõi các đợt thông báo hàng loạt. Việc phát chạy nền ở <see cref="DotThongBaoGuiService"/>.</summary>
public sealed class DotThongBaoService(
    IDotThongBaoRepository dots,
    ITaiKhoanTraCuu taiKhoans,
    INhatKyQuanTri nhatKy,
    IGiaoDich giaoDich,
    ICurrentUser currentUser,
    TimeProvider timeProvider,
    IValidator<DotThongBaoCreateDto> validator)
{
    public async Task<PagingResult<DotThongBaoDto>> BLLayDanhSachAsync(PagingRequest trang, CancellationToken cancellationToken)
    {
        var ketQua = await dots.DLGetPagingAsync(trang.Normalize(), cancellationToken);
        var nguoiTaos = await taiKhoans.BLLayTomTatAsync(ketQua.data.Select(d => d.nguoi_tao_id).Distinct().ToList(), cancellationToken);
        return ketQua.Map(d => ToDto(d, nguoiTaos.GetValueOrDefault(d.nguoi_tao_id)?.HoTen));
    }

    public async Task<DotThongBaoDto> BLTaoAsync(DotThongBaoCreateDto dto, CancellationToken cancellationToken)
    {
        await validator.ValidateOrThrowAsync(dto, cancellationToken);
        var dot = new dot_thong_bao
        {
            tieu_de = dto.tieu_de.Trim(),
            noi_dung = dto.noi_dung.Trim(),
            nhom_nhan = Enum.Parse<NhomNhanThongBao>(dto.nhom_nhan),
            trang_thai = TrangThaiDotThongBao.cho_gui,
            nguoi_tao_id = currentUser.UserId ?? throw new UnauthorizedException(),
            ngay_tao = timeProvider.GetUtcNow().UtcDateTime,
        };
        await giaoDich.ExecuteAsync(
            async ct =>
            {
                await dots.DLInsertAsync(dot, ct);
                await nhatKy.BLGhiAsync(
                    new MucNhatKy("dot_thong_bao", dot.Id, "gui_thong_bao", Sau: new { dot.tieu_de, dto.nhom_nhan }), ct);
            },
            cancellationToken);
        return ToDto(dot, currentUser.UserName);
    }

    private static DotThongBaoDto ToDto(dot_thong_bao d, string? nguoiTaoTen) => new(
        d.Id, d.tieu_de, d.noi_dung, d.nhom_nhan.ToString(), d.trang_thai.ToString(), d.so_nguoi_nhan, nguoiTaoTen, d.ngay_tao, d.ngay_hoan_tat);
}
