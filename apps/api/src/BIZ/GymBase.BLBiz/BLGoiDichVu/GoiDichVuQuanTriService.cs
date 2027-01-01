using FluentValidation;
using GymBase.Base;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Entities;
using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.Base.Validation;
using GymBase.BLBiz.BLNguoiDung;
using GymBase.DLBiz.Contract.DLGoiDichVu;
using GymBase.DLBiz.Contract.DLThongKe;
using GymBase.Entities.Biz;
using GymBase.ModuleContracts.QuanTri;
using GymBase.ModuleContracts.TaiKhoan;

namespace GymBase.BLBiz.BLGoiDichVu;

/// <summary>Admin quản lý gói dịch vụ, hạn mức và gán gói cho tài khoản. Chưa có thanh toán: gán bằng tay.</summary>
public sealed class GoiDichVuQuanTriService(
    IGoiDichVuRepository gois,
    ITaiKhoanGoiRepository taiKhoanGois,
    IThongKeRepository thongKes,
    ITaiKhoanTraCuu taiKhoans,
    NguoiDungNganService nguoiDungs,
    INhatKyQuanTri nhatKy,
    IGiaoDich giaoDich,
    ICurrentUser currentUser,
    TimeProvider timeProvider,
    IValidator<GoiDichVuCreateDto> createValidator,
    IValidator<GoiDichVuUpdateDto> updateValidator)
{
    /// <summary>Gói còn hạn ít hơn khoảng này được coi là sắp hết hạn.</summary>
    public static readonly TimeSpan SapHetHan = TimeSpan.FromDays(7);

    private const string LoaiGoi = "goi_dich_vu";

    private DateTime UtcNow => timeProvider.GetUtcNow().UtcDateTime;

    public async Task<IReadOnlyList<GoiDichVuDto>> BLLayDanhSachAsync(CancellationToken cancellationToken)
    {
        var now = UtcNow;
        var soLieu = (await thongKes.DLCountGoiAsync(now, now + SapHetHan, cancellationToken)).ToDictionary(s => s.GoiDichVuId);
        return (await gois.DLGetTatCaAsync(cancellationToken)).Select(g => ToDto(g, soLieu.GetValueOrDefault(g.Id))).ToList();
    }

    public async Task<GoiDichVuDto> BLThemAsync(GoiDichVuCreateDto dto, CancellationToken cancellationToken)
    {
        await createValidator.ValidateOrThrowAsync(dto, cancellationToken);
        if (await gois.DLFindByMaAsync(dto.ma, cancellationToken) is not null)
        {
            throw new ConflictException(nameof(dto.ma), $"Mã gói '{dto.ma}' đã có.", ErrorCodes.Duplicate);
        }

        var goi = new goi_dich_vu { ma = dto.ma };
        ApDung(goi, dto);
        goi.MarkCreated(currentUser.UserName, UtcNow);
        await giaoDich.ExecuteAsync(
            async ct =>
            {
                await gois.DLInsertAsync(goi, ct);
                await nhatKy.BLGhiAsync(new MucNhatKy(LoaiGoi, goi.Id, "tao", Sau: HanMuc(goi)), ct);
            },
            cancellationToken);
        return ToDto(goi, null);
    }

    /// <summary>Đổi tên và hạn mức. Hạn mức mới chỉ chặn việc tạo thêm, không đụng lộ trình đang có.</summary>
    public async Task<GoiDichVuDto> BLSuaAsync(Guid id, GoiDichVuUpdateDto dto, CancellationToken cancellationToken)
    {
        await updateValidator.ValidateOrThrowAsync(dto, cancellationToken);
        var goi = await LayGoiAsync(id, cancellationToken);
        var truoc = HanMuc(goi);
        ApDung(goi, dto);
        goi.MarkUpdated(currentUser.UserName, UtcNow);
        await giaoDich.ExecuteAsync(
            async ct =>
            {
                await gois.DLUpdateAsync(goi, ct);
                await nhatKy.BLGhiAsync(new MucNhatKy(LoaiGoi, id, "cap_nhat", truoc, HanMuc(goi)), ct);
            },
            cancellationToken);
        return ToDto(goi, null);
    }

    public async Task<PagingResult<TaiKhoanDungGoiDto>> BLLayTaiKhoanAsync(Guid goiId, PagingRequest trang, CancellationToken cancellationToken)
    {
        var ketQua = await taiKhoanGois.DLFindDangDungAsync(goiId, UtcNow, trang.Normalize(), cancellationToken);
        var nguois = await nguoiDungs.BLLayAsync(ketQua.data.Select(t => (Guid?)t.tai_khoan_id), cancellationToken);
        return ketQua.Map(t => new TaiKhoanDungGoiDto(
            nguois.GetValueOrDefault(t.tai_khoan_id), t.tai_khoan_id, t.ngay_bat_dau, t.ngay_ket_thuc));
    }

    /// <summary>
    /// Đổi gói của tài khoản ngay lập tức: kết thúc gói cũ rồi bắt đầu gói mới. Gán gói mặc định nghĩa là chỉ kết thúc gói cũ.
    /// </summary>
    public async Task BLGanAsync(Guid goiId, GanGoiDto dto, CancellationToken cancellationToken)
    {
        var goi = await LayGoiAsync(goiId, cancellationToken);
        if (!(await taiKhoans.BLLayTomTatAsync([dto.tai_khoan_id], cancellationToken)).TryGetValue(dto.tai_khoan_id, out var taiKhoan) || taiKhoan.DaXoa)
        {
            throw new NotFoundException("Không tìm thấy tài khoản.");
        }

        var now = UtcNow;
        DateTime? ketThuc = dto.den_ngay is { } ngay ? GioVietNam.DauNgayUtc(ngay.AddDays(1)) : null;
        if (ketThuc <= now)
        {
            throw new ValidationFailedException(nameof(dto.den_ngay), "Ngày hết hạn phải từ hôm nay trở đi.");
        }

        await giaoDich.ExecuteAsync(
            async ct =>
            {
                await taiKhoanGois.DLKetThucTatCaAsync(dto.tai_khoan_id, now, currentUser.UserName, ct);
                if (goi.ma != GoiDichVuService.GoiMacDinh)
                {
                    var dong = new tai_khoan_goi
                    {
                        tai_khoan_id = dto.tai_khoan_id, goi_dich_vu_id = goiId, ngay_bat_dau = now, ngay_ket_thuc = ketThuc,
                    };
                    dong.MarkCreated(currentUser.UserName, now);
                    await taiKhoanGois.DLInsertAsync(dong, ct);
                }

                await nhatKy.BLGhiAsync(
                    new MucNhatKy("tai_khoan", dto.tai_khoan_id, "gan_goi", Sau: new { goi = goi.ma, goi.ten, dto.den_ngay }), ct);
            },
            cancellationToken);
    }

    /// <summary>Lịch sử gói của một tài khoản; không có gói nào còn hiệu lực thì dòng đầu là gói mặc định.</summary>
    public async Task<IReadOnlyList<GoiCuaTaiKhoanDto>> BLLayGoiCuaTaiKhoanAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        var now = UtcNow;
        var theoId = (await gois.DLGetTatCaAsync(cancellationToken)).ToDictionary(g => g.Id);
        var lichSu = (await taiKhoanGois.DLFindByTaiKhoanAsync(taiKhoanId, cancellationToken))
            .Where(t => theoId.ContainsKey(t.goi_dich_vu_id))
            .Select(t => new GoiCuaTaiKhoanDto(
                theoId[t.goi_dich_vu_id].ma, theoId[t.goi_dich_vu_id].ten, t.ngay_bat_dau, t.ngay_ket_thuc,
                t.ngay_bat_dau <= now && (t.ngay_ket_thuc is null || t.ngay_ket_thuc > now)))
            .ToList();
        if (!lichSu.Any(g => g.dang_dung) && theoId.Values.FirstOrDefault(g => g.ma == GoiDichVuService.GoiMacDinh) is { } macDinh)
        {
            lichSu.Insert(0, new GoiCuaTaiKhoanDto(macDinh.ma, macDinh.ten, null, null, true));
        }

        return lichSu;
    }

    private async Task<goi_dich_vu> LayGoiAsync(Guid id, CancellationToken cancellationToken) =>
        await gois.DLGetByIdAsync(id, cancellationToken) ?? throw new NotFoundException("Không tìm thấy gói dịch vụ.");

    private static void ApDung(goi_dich_vu goi, GoiDichVuLuuDto dto)
    {
        goi.ten = dto.ten.Trim();
        goi.so_lo_trinh_pt_toi_da = dto.so_lo_trinh_pt_toi_da;
        goi.so_lo_trinh_tu_tao_toi_da = dto.so_lo_trinh_tu_tao_toi_da;
        goi.so_tuan_tu_tao_toi_da = dto.so_tuan_tu_tao_toi_da;
    }

    private static object HanMuc(goi_dich_vu g) =>
        new { g.ma, g.ten, g.so_lo_trinh_pt_toi_da, g.so_lo_trinh_tu_tao_toi_da, g.so_tuan_tu_tao_toi_da };

    private static GoiDichVuDto ToDto(goi_dich_vu g, SoLieuGoi? soLieu) => new(
        g.Id, g.ma, g.ten, g.so_lo_trinh_pt_toi_da, g.so_lo_trinh_tu_tao_toi_da, g.so_tuan_tu_tao_toi_da,
        g.ma == GoiDichVuService.GoiMacDinh, soLieu?.SoNguoiDung ?? 0, soLieu?.SapHetHan ?? 0);
}
