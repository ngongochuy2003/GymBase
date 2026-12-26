using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.Base.Validation;
using GymBase.BLBiz.BLNguoiDung;
using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.DLBiz.Contract.DLHoSoPt;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.DanhMuc;
using GymBase.ModuleContracts.QuanTri;
using GymBase.ModuleContracts.TaiKhoan;
using GymBase.ModuleContracts.TepTin;
using GymBase.ModuleContracts.ThongBao;

namespace GymBase.BLBiz.BLXacMinhPt;

/// <summary>
/// Admin duyệt, từ chối và thu hồi xác minh PT. Thu hồi không đụng lộ trình đang chạy: PT chỉ không mời thêm được học viên
/// (LoTrinhService kiểm trạng thái này mỗi lần mời).
/// </summary>
public sealed class XacMinhPtService(
    IHoSoPtRepository hoSoPts,
    IHoSoNguoiDungRepository hoSos,
    ITaiKhoanTraCuu taiKhoans,
    NguoiDungNganService nguoiDungs,
    IDanhMucTraCuu danhMucs,
    IFileUrlProvider fileUrls,
    IChungChiPtLienKet chungChiPdf,
    IThongBaoTao thongBaos,
    INhatKyQuanTri nhatKy,
    IGiaoDich giaoDich,
    ICurrentUser currentUser,
    TimeProvider timeProvider,
    IValidator<LyDoXacMinhDto> lyDoValidator)
{
    /// <summary>Giá trị lọc gộp hai trạng thái chưa có quyết định.</summary>
    public const string ChoDuyet = "cho_duyet";

    private const string ChuyenMonPt = "chuyen_mon_pt";
    private const string LoaiNhatKy = "ho_so_pt";

    private static readonly TrangThaiXacMinh[] TrangThaiChoDuyet = [TrangThaiXacMinh.chua_xac_minh, TrangThaiXacMinh.dang_xem_xet];

    private Guid AdminId => currentUser.UserId ?? throw new UnauthorizedException();

    /// <param name="trangThai"><see cref="ChoDuyet"/> (mặc định) hoặc một giá trị <c>TrangThaiXacMinh</c>.</param>
    public async Task<PagingResult<PtXacMinhDto>> BLLayDanhSachAsync(
        string? trangThai, PagingRequest trang, CancellationToken cancellationToken)
    {
        TrangThaiXacMinh[] trangThais = string.IsNullOrWhiteSpace(trangThai) || trangThai == ChoDuyet
            ? TrangThaiChoDuyet
            : [ThamSoQuery.DocEnum<TrangThaiXacMinh>(trangThai, "trang_thai")!.Value];

        var ketQua = await hoSoPts.DLFindTheoTrangThaiAsync(trangThais, trang.Normalize(), cancellationToken);
        var khuVucs = await danhMucs.BLLayTenDayDuAsync(
            ketQua.data.Select(d => d.HoSo.khu_vuc_hoat_dong_id).OfType<Guid>().ToList(), cancellationToken);
        var anhs = await fileUrls.BLLayUrlsAsync(
            AdminId, ketQua.data.Select(d => d.HoSo.anh_dai_dien_tep_tin_id).OfType<Guid>().ToList(), cancellationToken);

        return ketQua.Map(d => new PtXacMinhDto(
            d.HoSo.tai_khoan_id,
            d.HoSo.ten_hien_thi,
            d.HoSo.ten_nguoi_dung,
            d.HoSo.anh_dai_dien_tep_tin_id is { } anh ? anhs.GetValueOrDefault(anh)?.Url : null,
            d.HoSo.khu_vuc_hoat_dong_id is { } kv ? khuVucs.GetValueOrDefault(kv) : null,
            d.Pt.so_nam_kinh_nghiem,
            d.SoChungChi,
            d.Pt.trang_thai_xac_minh.ToString(),
            NgayGui(d.Pt)));
    }

    public async Task<PtXacMinhChiTietDto> BLLayChiTietAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        var hoSo = await hoSos.DLFindByTaiKhoanIdAsync(taiKhoanId, cancellationToken);
        var pt = await hoSos.DLFindPtByTaiKhoanIdAsync(taiKhoanId, cancellationToken);
        if (hoSo is null || pt is null)
        {
            throw KhongThay();
        }

        var taiKhoan = (await taiKhoans.BLLayTomTatAsync([taiKhoanId], cancellationToken)).GetValueOrDefault(taiKhoanId);
        var nguoiXacMinh = await nguoiDungs.BLLayAsync([pt.nguoi_xac_minh_id], cancellationToken);
        var tenChuyenMon = await danhMucs.BLLayTenTheoMaAsync(ChuyenMonPt, cancellationToken);
        var anh = hoSo.anh_dai_dien_tep_tin_id is { } anhId
            ? (await fileUrls.BLLayUrlsAsync(AdminId, [anhId], cancellationToken)).GetValueOrDefault(anhId)?.Url
            : null;

        return new PtXacMinhChiTietDto(
            taiKhoanId,
            hoSo.ten_hien_thi,
            hoSo.ten_nguoi_dung,
            taiKhoan?.HoTen,
            taiKhoan?.Email,
            taiKhoan?.DangHoatDong ?? false,
            anh,
            hoSo.gioi_thieu,
            hoSo.khu_vuc_hoat_dong_id is { } khuVuc ? await danhMucs.BLTimTenDayDuTheoIdAsync(khuVuc, cancellationToken) : null,
            (pt.chuyen_mon ?? []).Select(ma => tenChuyenMon.GetValueOrDefault(ma, ma)).ToList(),
            pt.so_nam_kinh_nghiem,
            pt.hinh_thuc_huan_luyen?.ToString(),
            pt.trang_thai_xac_minh.ToString(),
            pt.ly_do_tu_choi,
            pt.nguoi_xac_minh_id is { } nguoi ? nguoiXacMinh.GetValueOrDefault(nguoi) : null,
            pt.ngay_xac_minh,
            NgayGui(pt),
            await LayChungChiAsync(taiKhoanId, cancellationToken));
    }

    /// <summary>Duyệt được cả PT từng bị từ chối, để Admin sửa quyết định nhầm.</summary>
    public Task<PtXacMinhChiTietDto> BLDuyetAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        DoiTrangThaiAsync(
            taiKhoanId,
            [.. TrangThaiChoDuyet, TrangThaiXacMinh.tu_choi],
            TrangThaiXacMinh.da_xac_minh,
            null,
            "duyet",
            "Hồ sơ PT của bạn đã được xác minh",
            "Bạn có thể mời học viên vào lộ trình ngay bây giờ.",
            cancellationToken);

    public async Task<PtXacMinhChiTietDto> BLTuChoiAsync(Guid taiKhoanId, LyDoXacMinhDto dto, CancellationToken cancellationToken)
    {
        await lyDoValidator.ValidateOrThrowAsync(dto, cancellationToken);
        return await DoiTrangThaiAsync(
            taiKhoanId, TrangThaiChoDuyet, TrangThaiXacMinh.tu_choi, dto.ly_do.Trim(), "tu_choi",
            "Hồ sơ PT chưa được duyệt",
            $"Lý do: {dto.ly_do.Trim()} Bạn có thể sửa hồ sơ rồi lưu lại để gửi duyệt lần nữa.",
            cancellationToken);
    }

    public async Task<PtXacMinhChiTietDto> BLThuHoiAsync(Guid taiKhoanId, LyDoXacMinhDto dto, CancellationToken cancellationToken)
    {
        await lyDoValidator.ValidateOrThrowAsync(dto, cancellationToken);
        return await DoiTrangThaiAsync(
            taiKhoanId, [TrangThaiXacMinh.da_xac_minh], TrangThaiXacMinh.tu_choi, dto.ly_do.Trim(), "thu_hoi_xac_minh",
            "Xác minh PT của bạn đã bị thu hồi",
            $"Lý do: {dto.ly_do.Trim()} Lộ trình đang chạy vẫn tiếp tục, nhưng bạn chưa mời thêm được học viên.",
            cancellationToken);
    }

    private async Task<PtXacMinhChiTietDto> DoiTrangThaiAsync(
        Guid taiKhoanId,
        IReadOnlyCollection<TrangThaiXacMinh> tu,
        TrangThaiXacMinh sang,
        string? lyDo,
        string hanhDong,
        string tieuDe,
        string noiDung,
        CancellationToken cancellationToken)
    {
        var truoc = await hoSos.DLFindPtByTaiKhoanIdAsync(taiKhoanId, cancellationToken) ?? throw KhongThay();
        var luc = timeProvider.GetUtcNow().UtcDateTime;
        await giaoDich.ExecuteAsync(
            async ct =>
            {
                if (!await hoSoPts.DLDoiTrangThaiAsync(taiKhoanId, tu, sang, lyDo, AdminId, luc, ct))
                {
                    throw new BusinessRuleException(
                        "Trạng thái xác minh vừa thay đổi. Hãy tải lại hồ sơ.", BizErrorCodes.PtVerificationStateChanged);
                }

                await nhatKy.BLGhiAsync(
                    new MucNhatKy(
                        LoaiNhatKy, taiKhoanId, hanhDong,
                        new { trang_thai = truoc.trang_thai_xac_minh.ToString() },
                        new { trang_thai = sang.ToString(), ly_do = lyDo }),
                    ct);
                await thongBaos.BLTaoAsync(
                    new TaoThongBaoRequest(
                        taiKhoanId, nameof(LoaiThongBao.xac_minh_pt), tieuDe, noiDung, LoaiNhatKy, taiKhoanId,
                        $"xac_minh_pt:{taiKhoanId}:{luc.Ticks}"),
                    ct);
            },
            cancellationToken);
        return await BLLayChiTietAsync(taiKhoanId, cancellationToken);
    }

    /// <summary>Bảng chứng chỉ cộng tệp PDF của luồng nộp cũ, nếu tệp đó chưa có dòng trong bảng.</summary>
    private async Task<IReadOnlyList<ChungChiXacMinhDto>> LayChungChiAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        var ketQua = (await hoSos.DLGetChungChiByHoSoIdAsync(taiKhoanId, cancellationToken))
            .Select(c => new ChungChiXacMinhDto(c.tep_tin_id, c.ten, c.don_vi_cap, c.nam_cap))
            .ToList();
        if (await chungChiPdf.BLLayChungChiAsync(taiKhoanId, cancellationToken) is { } pdf && ketQua.All(c => c.tep_tin_id != pdf.FileId))
        {
            ketQua.Add(new ChungChiXacMinhDto(pdf.FileId, pdf.TenTep, null, null));
        }

        return ketQua;
    }

    private static DateTime NgayGui(ho_so_pt pt) => pt.ngay_chinh_sua ?? pt.ngay_tao;

    private static NotFoundException KhongThay() => new("Không tìm thấy hồ sơ PT.", BizErrorCodes.ProfileNotFound);
}
