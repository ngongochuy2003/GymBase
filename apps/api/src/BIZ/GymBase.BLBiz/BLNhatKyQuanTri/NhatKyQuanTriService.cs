using System.Text.Json;
using GymBase.Base;
using GymBase.Base.Auth;
using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.BLBiz.BLNguoiDung;
using GymBase.DLBiz.Contract.DLLichSuChinhSua;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.QuanTri;

namespace GymBase.BLBiz.BLNhatKyQuanTri;

/// <summary>Ghi và đọc nhật ký quản trị: ai đã làm gì, lúc nào, trước và sau ra sao.</summary>
public sealed class NhatKyQuanTriService(
    ILichSuChinhSuaRepository lichSus,
    NguoiDungNganService nguoiDungs,
    ICurrentUser currentUser,
    TimeProvider timeProvider) : INhatKyQuanTri
{
    private static readonly LoaiDoiTuongLichSu[] LoaiLaNguoi = [LoaiDoiTuongLichSu.tai_khoan, LoaiDoiTuongLichSu.ho_so_pt];

    private static readonly JsonSerializerOptions Json = new()
    {
        Encoder = System.Text.Encodings.Web.JavaScriptEncoder.UnsafeRelaxedJsonEscaping,
    };

    public async Task BLGhiAsync(MucNhatKy muc, CancellationToken cancellationToken)
    {
        if (currentUser.UserId is not { } nguoiThucHienId)
        {
            return;
        }

        await lichSus.DLInsertAsync(
            new lich_su_chinh_sua
            {
                loai_doi_tuong = Enum.Parse<LoaiDoiTuongLichSu>(muc.LoaiDoiTuong),
                doi_tuong_id = muc.DoiTuongId,
                hanh_dong = Enum.Parse<HanhDongLichSu>(muc.HanhDong),
                nguoi_thuc_hien_id = nguoiThucHienId,
                du_lieu_truoc = ThanhJson(muc.Truoc),
                du_lieu_sau = ThanhJson(muc.Sau),
                ngay_thuc_hien = timeProvider.GetUtcNow().UtcDateTime,
            },
            cancellationToken);
    }

    /// <summary>Nhật ký mới nhất trước.</summary>
    /// <exception cref="ValidationFailedException">Loại đối tượng hoặc hành động không có trong danh sách.</exception>
    public async Task<PagingResult<NhatKyQuanTriDto>> BLLayDanhSachAsync(NhatKyQuanTriQuery query, CancellationToken cancellationToken)
    {
        var boLoc = new BoLocNhatKy(
            ThamSoQuery.DocEnum<LoaiDoiTuongLichSu>(query.loai_doi_tuong, nameof(query.loai_doi_tuong)),
            ThamSoQuery.DocEnum<HanhDongLichSu>(query.hanh_dong, nameof(query.hanh_dong)),
            query.doi_tuong_id,
            query.nguoi_thuc_hien_id,
            query.tu_ngay is { } tu ? GioVietNam.DauNgayUtc(tu) : null,
            query.den_ngay is { } den ? GioVietNam.DauNgayUtc(den.AddDays(1)) : null);
        var trang = new PagingRequest { page = query.page, page_size = query.page_size }.Normalize();

        var ketQua = await lichSus.DLFindAsync(boLoc, trang, cancellationToken);
        var nguois = await nguoiDungs.BLLayAsync(
            ketQua.data.Select(e => (Guid?)e.nguoi_thuc_hien_id)
                .Concat(ketQua.data.Where(e => LoaiLaNguoi.Contains(e.loai_doi_tuong)).Select(e => (Guid?)e.doi_tuong_id)),
            cancellationToken);

        return ketQua.Map(e => new NhatKyQuanTriDto(
            e.Id,
            e.loai_doi_tuong.ToString(),
            e.doi_tuong_id,
            LoaiLaNguoi.Contains(e.loai_doi_tuong) ? nguois.GetValueOrDefault(e.doi_tuong_id)?.ten : null,
            e.hanh_dong.ToString(),
            nguois.GetValueOrDefault(e.nguoi_thuc_hien_id),
            DocJson(e.du_lieu_truoc),
            DocJson(e.du_lieu_sau),
            e.ngay_thuc_hien));
    }

    private static string? ThanhJson(object? giaTri) => giaTri is null ? null : JsonSerializer.Serialize(giaTri, Json);

    private static JsonElement? DocJson(string? json) => json is null ? null : JsonSerializer.Deserialize<JsonElement>(json);
}
