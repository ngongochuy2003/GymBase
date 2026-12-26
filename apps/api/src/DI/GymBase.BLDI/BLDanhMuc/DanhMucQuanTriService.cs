using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Entities;
using GymBase.Base.Exceptions;
using GymBase.Base.Validation;
using GymBase.DLDI.Contract.DLDanhMuc;
using GymBase.Entities.DI;
using GymBase.ModuleContracts.QuanTri;

namespace GymBase.BLDI.BLDanhMuc;

/// <summary>
/// Admin thêm, sửa, ngừng dùng danh mục. Không xóa vì hồ sơ người dùng đang trỏ tới; ngừng dùng thì mục biến khỏi dropdown.
/// </summary>
public sealed class DanhMucQuanTriService(
    IDanhMucRepository danhMucs,
    INhatKyQuanTri nhatKy,
    IGiaoDich giaoDich,
    TimeProvider timeProvider,
    ICurrentUser currentUser,
    IValidator<DanhMucCreateDto> createValidator,
    IValidator<DanhMucUpdateDto> updateValidator)
    : BaseService<danh_muc, DanhMucQuanTriDto, DanhMucCreateDto, DanhMucUpdateDto>(
        danhMucs, timeProvider, currentUser, createValidator, updateValidator)
{
    private const string LoaiNhatKy = "danh_muc";
    private const int CapGoc = 1;

    private readonly IValidator<DanhMucCreateDto> _createValidator = createValidator;
    private readonly IValidator<DanhMucUpdateDto> _updateValidator = updateValidator;

    protected override string EntityDisplayName => "mục danh mục";

    /// <summary>Các loại danh mục đang có.</summary>
    public async Task<IReadOnlyList<LoaiDanhMucDto>> BLLayLoaiAsync(CancellationToken cancellationToken) =>
        (await danhMucs.DLCountTheoLoaiAsync(cancellationToken))
            .Select(l => new LoaiDanhMucDto(l.MaDinhDanh, l.DangDung, l.Tong))
            .OrderBy(l => l.ma_dinh_danh, StringComparer.Ordinal)
            .ToList();

    public override async Task<DanhMucQuanTriDto> BLCreateAsync(DanhMucCreateDto dto, CancellationToken cancellationToken)
    {
        await _createValidator.ValidateOrThrowAsync(dto, cancellationToken);
        if (await danhMucs.DLExistsMaAsync(dto.ma_dinh_danh, dto.ma, cancellationToken))
        {
            throw new ConflictException(nameof(dto.ma), $"Mã '{dto.ma}' đã có trong loại danh mục này.", ErrorCodes.Duplicate);
        }

        if ((await danhMucs.DLCountTheoLoaiAsync(cancellationToken)).All(l => l.MaDinhDanh != dto.ma_dinh_danh))
        {
            throw new ValidationFailedException(nameof(dto.ma_dinh_danh), "Loại danh mục không có trong hệ thống.");
        }

        var cha = await LayMucChaAsync(dto, cancellationToken);
        var entity = BLCreateEntity(dto);
        entity.cap = CapGoc + (cha is null ? 0 : 1);
        entity.muc_luc = cha is null ? entity.ma : $"{cha.ten}/{entity.ten}";
        entity.muc_luc_ma = $"{cha?.muc_luc_ma ?? entity.ma_dinh_danh}/{entity.ma}";
        entity.MarkCreated(CurrentUser.UserName, TimeProvider.GetUtcNow().UtcDateTime);

        await giaoDich.ExecuteAsync(
            async ct =>
            {
                await danhMucs.DLInsertAsync(entity, ct);
                await nhatKy.BLGhiAsync(new MucNhatKy(LoaiNhatKy, entity.Id, "tao", Sau: TomTat(entity)), ct);
            },
            cancellationToken);
        return BLToDto(entity);
    }

    public override async Task<DanhMucQuanTriDto> BLUpdateAsync(Guid id, DanhMucUpdateDto dto, CancellationToken cancellationToken)
    {
        await _updateValidator.ValidateOrThrowAsync(dto, cancellationToken);
        var entity = await BLGetEntityOrThrowAsync(id, cancellationToken);
        var truoc = TomTat(entity);
        var doiTen = entity.ten != dto.ten.Trim();
        BLApplyUpdate(entity, dto);
        entity.MarkUpdated(CurrentUser.UserName, TimeProvider.GetUtcNow().UtcDateTime);

        // Đường dẫn theo tên của mục con chứa tên mục cha, nên đổi tên cha phải đổi theo.
        if (doiTen && entity.danh_muc_cap_tren_id is { } chaId && await danhMucs.DLGetByIdAsync(chaId, cancellationToken) is { } cha)
        {
            entity.muc_luc = $"{cha.ten}/{entity.ten}";
        }

        await giaoDich.ExecuteAsync(
            async ct =>
            {
                if (!await danhMucs.DLUpdateAsync(entity, ct))
                {
                    throw BLNotFound();
                }

                if (doiTen && entity.danh_muc_cap_tren_id is null)
                {
                    await danhMucs.DLDoiTenChaTrongMucLucAsync(id, entity.ten, ct);
                }

                await nhatKy.BLGhiAsync(new MucNhatKy(LoaiNhatKy, id, "cap_nhat", truoc, TomTat(entity)), ct);
            },
            cancellationToken);
        return BLToDto(entity);
    }

    /// <summary>Không hỗ trợ xóa; dùng <see cref="DanhMucUpdateDto.dang_dung"/>.</summary>
    public override Task BLDeleteAsync(Guid id, CancellationToken cancellationToken) =>
        throw new BusinessRuleException("Danh mục không xóa được, hãy chuyển sang ngừng dùng.");

    protected override DanhMucQuanTriDto BLToDto(danh_muc e) =>
        new(e.Id, e.ma_dinh_danh, e.ma, e.ten, e.mo_ta, e.cap, e.danh_muc_cap_tren_id, e.tinh_trang, e.ngay_tao);

    protected override danh_muc BLCreateEntity(DanhMucCreateDto dto) => new()
    {
        ma_dinh_danh = dto.ma_dinh_danh,
        ma = dto.ma,
        ten = dto.ten.Trim(),
        mo_ta = ChuanHoa(dto.mo_ta),
        danh_muc_cap_tren_id = dto.danh_muc_cap_tren_id,
    };

    protected override void BLApplyUpdate(danh_muc entity, DanhMucUpdateDto dto)
    {
        entity.ten = dto.ten.Trim();
        entity.mo_ta = ChuanHoa(dto.mo_ta);
        entity.tinh_trang = dto.dang_dung;
    }

    /// <summary>Cây danh mục hiện chỉ có hai cấp, nên mục cha phải là mục gốc cùng loại.</summary>
    private async Task<danh_muc?> LayMucChaAsync(DanhMucCreateDto dto, CancellationToken cancellationToken)
    {
        if (dto.danh_muc_cap_tren_id is not { } chaId)
        {
            return null;
        }

        var cha = await danhMucs.DLGetByIdAsync(chaId, cancellationToken);
        return cha is { danh_muc_cap_tren_id: null } && cha.ma_dinh_danh == dto.ma_dinh_danh
            ? cha
            : throw new ValidationFailedException(nameof(dto.danh_muc_cap_tren_id), "Mục cha không hợp lệ.");
    }

    private static string? ChuanHoa(string? giaTri) => string.IsNullOrWhiteSpace(giaTri) ? null : giaTri.Trim();

    private static object TomTat(danh_muc e) => new { e.ma_dinh_danh, e.ma, e.ten, e.mo_ta, dang_dung = e.tinh_trang };
}
