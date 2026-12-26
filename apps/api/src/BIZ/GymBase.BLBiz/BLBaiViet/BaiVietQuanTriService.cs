using FluentValidation;
using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.Base.Validation;
using GymBase.BLBiz.BLNguoiDung;
using GymBase.DLBiz.Contract;
using GymBase.DLBiz.Contract.DLBaiVietQuanTri;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.QuanTri;
using GymBase.ModuleContracts.ThongBao;

namespace GymBase.BLBiz.BaiViet;

/// <summary>Admin xem, ẩn và hiện lại bài viết, bình luận. Ẩn chứ không xóa, nên bấm nhầm thì mở lại được.</summary>
public sealed class BaiVietQuanTriService(
    IBaiVietQuanTriRepository quanTris,
    IBaiVietRepository baiViets,
    ITuongTacBaiVietRepository tuongTacs,
    NguoiDungNganService nguoiDungs,
    IThongBaoTao thongBaos,
    INhatKyQuanTri nhatKy,
    IGiaoDich giaoDich,
    TimeProvider timeProvider,
    IValidator<AnNoiDungDto> anValidator)
{
    private const string LoaiBaiViet = "bai_viet";
    private const string LoaiBinhLuan = "tuong_tac_bai_viet";

    public async Task<PagingResult<BaiVietQuanTriDto>> BLLayDanhSachAsync(
        string? trangThai, Guid? tacGiaId, PagingRequest trang, CancellationToken cancellationToken)
    {
        var ketQua = await quanTris.DLFindBaiVietAsync(
            ThamSoQuery.DocEnum<TrangThaiBaiViet>(trangThai, "trang_thai"), tacGiaId, trang.Normalize(), cancellationToken);
        var teps = await baiViets.DLGetMediaByPostIdsAsync(ketQua.data.Select(d => d.BaiViet.Id).ToList(), cancellationToken);
        var tacGias = await nguoiDungs.BLLayAsync(ketQua.data.Select(d => (Guid?)d.BaiViet.tac_gia_id), cancellationToken);

        return ketQua.Map(d => new BaiVietQuanTriDto(
            d.BaiViet.Id,
            tacGias.GetValueOrDefault(d.BaiViet.tac_gia_id),
            d.BaiViet.noi_dung,
            d.BaiViet.loai_bai_viet.ToString(),
            d.BaiViet.che_do_hien_thi.ToString(),
            d.BaiViet.trang_thai.ToString(),
            d.SoLuotThich,
            d.SoBinhLuan,
            d.SoBaoCaoMo,
            d.BaiViet.ngay_tao,
            (teps.GetValueOrDefault(d.BaiViet.Id) ?? []).Select(ToTep).ToList()));
    }

    public async Task<PagingResult<BinhLuanQuanTriDto>> BLLayBinhLuanAsync(
        Guid? baiVietId, bool? dangHien, PagingRequest trang, CancellationToken cancellationToken)
    {
        var ketQua = await quanTris.DLFindBinhLuanAsync(baiVietId, dangHien, trang.Normalize(), cancellationToken);
        var nguoiViets = await nguoiDungs.BLLayAsync(ketQua.data.Select(t => (Guid?)t.tai_khoan_id), cancellationToken);
        return ketQua.Map(t => new BinhLuanQuanTriDto(
            t.Id, t.bai_viet_id, nguoiViets.GetValueOrDefault(t.tai_khoan_id), t.noi_dung, t.ngay_xoa is null, t.ngay_tao));
    }

    /// <summary>Ẩn bài khỏi bảng tin và báo cho tác giả. Bài đang ẩn sẵn thì giữ nguyên.</summary>
    public async Task BLAnBaiVietAsync(Guid id, AnNoiDungDto dto, CancellationToken cancellationToken)
    {
        await anValidator.ValidateOrThrowAsync(dto, cancellationToken);
        var baiViet = await LayBaiVietAsync(id, cancellationToken);
        if (baiViet.trang_thai is TrangThaiBaiViet.an or TrangThaiBaiViet.go_bo)
        {
            return;
        }

        var lyDo = dto.ly_do.Trim();
        await DoiTrangThaiBaiVietAsync(
            baiViet, TrangThaiBaiViet.an, "an", lyDo,
            ct => BaoNguoiDangAsync(baiViet.tac_gia_id, "Một bài viết của bạn đã bị ẩn", lyDo, LoaiBaiViet, id, ct),
            cancellationToken);
    }

    public async Task BLHienBaiVietAsync(Guid id, CancellationToken cancellationToken)
    {
        var baiViet = await LayBaiVietAsync(id, cancellationToken);
        if (baiViet.trang_thai is TrangThaiBaiViet.an or TrangThaiBaiViet.go_bo)
        {
            await DoiTrangThaiBaiVietAsync(
                baiViet, TrangThaiBaiViet.da_dang, "hien", null, _ => Task.CompletedTask, cancellationToken);
        }
    }

    public async Task BLAnBinhLuanAsync(Guid id, AnNoiDungDto dto, CancellationToken cancellationToken)
    {
        await anValidator.ValidateOrThrowAsync(dto, cancellationToken);
        var binhLuan = await LayBinhLuanAsync(id, cancellationToken);
        if (binhLuan.ngay_xoa is not null)
        {
            return;
        }

        var lyDo = dto.ly_do.Trim();
        binhLuan.ngay_xoa = timeProvider.GetUtcNow().UtcDateTime;
        await giaoDich.ExecuteAsync(
            async ct =>
            {
                await tuongTacs.DLUpdateAsync(binhLuan, ct);
                await nhatKy.BLGhiAsync(new MucNhatKy(LoaiBinhLuan, id, "an", Sau: new { ly_do = lyDo }), ct);
                await BaoNguoiDangAsync(binhLuan.tai_khoan_id, "Một bình luận của bạn đã bị ẩn", lyDo, LoaiBinhLuan, id, ct);
            },
            cancellationToken);
    }

    public async Task BLHienBinhLuanAsync(Guid id, CancellationToken cancellationToken)
    {
        var binhLuan = await LayBinhLuanAsync(id, cancellationToken);
        if (binhLuan.ngay_xoa is null)
        {
            return;
        }

        binhLuan.ngay_xoa = null;
        await giaoDich.ExecuteAsync(
            async ct =>
            {
                await tuongTacs.DLUpdateAsync(binhLuan, ct);
                await nhatKy.BLGhiAsync(new MucNhatKy(LoaiBinhLuan, id, "hien"), ct);
            },
            cancellationToken);
    }

    private Task DoiTrangThaiBaiVietAsync(
        bai_viet baiViet, TrangThaiBaiViet sang, string hanhDong, string? lyDo,
        Func<CancellationToken, Task> kemTheo, CancellationToken cancellationToken)
    {
        var truoc = baiViet.trang_thai;
        baiViet.trang_thai = sang;
        return giaoDich.ExecuteAsync(
            async ct =>
            {
                await baiViets.DLUpdateAsync(baiViet, ct);
                await nhatKy.BLGhiAsync(
                    new MucNhatKy(
                        LoaiBaiViet, baiViet.Id, hanhDong,
                        new { trang_thai = truoc.ToString() },
                        new { trang_thai = sang.ToString(), ly_do = lyDo }),
                    ct);
                await kemTheo(ct);
            },
            cancellationToken);
    }

    private Task BaoNguoiDangAsync(
        Guid nguoiDangId, string tieuDe, string lyDo, string loaiDoiTuong, Guid doiTuongId, CancellationToken cancellationToken) =>
        thongBaos.BLTaoAsync(
            new TaoThongBaoRequest(
                nguoiDangId, nameof(LoaiThongBao.he_thong), tieuDe, $"Lý do: {lyDo}", loaiDoiTuong, doiTuongId,
                $"an:{doiTuongId}:{timeProvider.GetUtcNow().UtcTicks}"),
            cancellationToken);

    private async Task<bai_viet> LayBaiVietAsync(Guid id, CancellationToken cancellationToken) =>
        await baiViets.DLGetByIdAsync(id, cancellationToken) ?? throw new NotFoundException("Không tìm thấy bài viết.");

    private async Task<tuong_tac_bai_viet> LayBinhLuanAsync(Guid id, CancellationToken cancellationToken) =>
        await tuongTacs.DLGetByIdAsync(id, cancellationToken) is { loai_tuong_tac: LoaiTuongTac.binh_luan } binhLuan
            ? binhLuan
            : throw new NotFoundException("Không tìm thấy bình luận.");

    private static TepBaiVietQuanTriDto ToTep(tep_tin tep) =>
        new(tep.Id, tep.loai_mime, UrlNgoai(tep.s3_key), tep.trang_thai_kiem_duyet.ToString());

    /// <summary>Nội dung mẫu lưu thẳng URL trong <c>s3_key</c>, có thể kèm đuôi <c>#tep=</c> để không trùng khóa.</summary>
    private static string? UrlNgoai(string key) =>
        key.StartsWith("https://", StringComparison.OrdinalIgnoreCase) ? key.Split("#tep=")[0] : null;
}
