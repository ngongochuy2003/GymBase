using System.Globalization;
using System.Text.Json;
using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Crud;
using GymBase.Base.Entities;
using GymBase.Base.Exceptions;
using GymBase.Base.Paging;
using GymBase.Base.Validation;
using GymBase.BLBiz.BLGoiDichVu;
using GymBase.BLBiz.BLTruyCap;
using GymBase.DLBiz.Contract.DLKetBan;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLNhatKyHoatDong;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.DanhMuc;
using GymBase.ModuleContracts.TepTin;
using Microsoft.Extensions.Logging;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>Tạo lộ trình và đọc lộ trình mình quản lý hoặc tham gia.</summary>
public sealed class LoTrinhService(
    ILoTrinhRepository loTrinhs,
    ILoTrinhNhapRepository nhaps,
    IKetBanRepository ketBans,
    INhatKyHoatDongRepository nhatKys,
    NguoiLoTrinhService nguoiLoTrinh,
    IDanhMucTraCuu danhMuc,
    IQuyenHanProvider quyenHan,
    TruyCapService truyCap,
    GoiDichVuService goiDichVu,
    IFileLienKet fileLienKet,
    IFileUrlProvider fileUrls,
    LoTrinhThongBaoService thongBao,
    NhomChatDongBoService nhomChat,
    IGiaoDich giaoDich,
    IValidator<LoTrinhTaoDto> validator,
    ICurrentUser currentUser,
    TimeProvider timeProvider,
    ILogger<LoTrinhService> logger)
{
    internal const string MucTieuTapLuyen = "muc_tieu_tap_luyen";
    private const string MuiGio = "Asia/Ho_Chi_Minh";

    // Cảnh báo quá hạn và nhiệm vụ tiếp theo trên thẻ chỉ xét trong khoảng này.
    private const int SoNgayXetTrenThe = 7;

    /// <summary>Mục đích upload của ảnh món ăn và ảnh bài tập.</summary>
    internal const string MucDichAnh = "lo_trinh";

    private static readonly List<int> MoiNgay = [1, 2, 3, 4, 5, 6, 7];

    // Cân nặng và ảnh cơ thể mở cả ngày nên giờ chỉ để sắp xếp.
    private static readonly TimeOnly GioTheoDoi = new(7, 0);

    /// <summary>
    /// Lưu lộ trình, lịch nhiệm vụ và thành viên trong một transaction. Người được mời ở trạng thái chờ chấp nhận; lộ trình
    /// tự tạo thì người tạo vào thẳng trạng thái tham gia.
    /// </summary>
    /// <exception cref="ForbiddenException"><see cref="BizErrorCodes.PtNotVerified"/>: tạo cho người khác mà chưa xác minh.</exception>
    /// <exception cref="BusinessRuleException">
    /// <see cref="BizErrorCodes.RoadmapNotFriend"/> hoặc <see cref="BizErrorCodes.RoadmapQuotaExceeded"/>.
    /// </exception>
    public async Task<LoTrinhDaTaoDto> BLTaoLoTrinhAsync(LoTrinhTaoDto dto, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        await validator.ValidateOrThrowAsync(dto, cancellationToken);

        var tuTao = dto.hoc_vien_ids.Contains(taiKhoanId);
        if (tuTao && dto.hoc_vien_ids.Count > 1)
        {
            throw new ValidationFailedException(
                nameof(LoTrinhTaoDto.hoc_vien_ids), "Lộ trình cho chính mình thì không thêm người khác.");
        }

        if (!tuTao)
        {
            await KiemTraNguoiDuocMoiAsync(taiKhoanId, dto.hoc_vien_ids, cancellationToken);
        }

        var mucTieuId = await danhMuc.BLTimIdDangDungAsync(MucTieuTapLuyen, dto.muc_tieu, cancellationToken)
            ?? throw new ValidationFailedException(
                nameof(LoTrinhTaoDto.muc_tieu), "Mã mục tiêu không hợp lệ.", BizErrorCodes.CategoryInvalid);

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var loTrinh = new lo_trinh
        {
            Id = dto.ma_lo_trinh_client ?? Guid.CreateVersion7(),
            pt_id = tuTao ? null : taiKhoanId,
            nguoi_tao_id = taiKhoanId,
            loai_lo_trinh = dto.hoc_vien_ids.Count == 1 ? LoaiLoTrinh.don : LoaiLoTrinh.nhom,
            ten_lo_trinh = dto.ten_lo_trinh.Trim(),
            mo_ta = ChuanHoa(dto.mo_ta),
            muc_tieu_id = mucTieuId,
            anh_bia_tep_tin_id = dto.anh_bia_tep_tin_id,
            ngay_bat_dau = dto.ngay_bat_dau,
            ngay_ket_thuc = dto.ngay_bat_dau.AddDays(dto.so_tuan * 7 - 1),
            phien_ban = 1,
            trang_thai = TrangThaiLoTrinh.dang_hoat_dong,
        };
        var cacDong = TaoLich(loTrinh, dto, loTrinh.ngay_bat_dau);
        var thanhVien = dto.hoc_vien_ids.Select(hocVienId => new lo_trinh_thanh_vien
        {
            lo_trinh_id = loTrinh.Id,
            hoc_vien_id = hocVienId,
            trang_thai = tuTao ? TrangThaiThanhVien.tham_gia : TrangThaiThanhVien.cho_chap_nhan,
            ngay_moi = now,
            ngay_phan_hoi = tuTao ? now : null,
            ngay_bat_dau = tuTao ? now : null,
            chi_so_muc_tieu = dto.chi_so_muc_tieu is null ? null : ChiSoMucTieu.can_nang,
            gia_tri_bat_dau = dto.gia_tri_bat_dau,
            gia_tri_muc_tieu = dto.gia_tri_muc_tieu,
        }).ToList();
        foreach (var dong in new BaseAuditableEntity[] { loTrinh }.Concat(cacDong).Concat(thanhVien))
        {
            dong.MarkCreated(currentUser.UserName, now);
        }

        var (daTao, tuNhap) = await giaoDich.ExecuteKhoaTaiKhoanAsync<(bool, DoiTuongTep?)>(
            [taiKhoanId],
            async ct =>
            {
                if (dto.ma_lo_trinh_client is { } ma
                    && (await loTrinhs.DLGetByIdAsync(ma, ct))?.nguoi_tao_id == taiKhoanId)
                {
                    return (true, null);
                }

                if (tuTao)
                {
                    await KiemTraChuaThamGiaLoTrinhNaoAsync(loTrinhs, taiKhoanId, ct);
                }

                await goiDichVu.BLKiemHanMucTaoLoTrinhAsync(taiKhoanId, tuTao, dto.so_tuan, ct);
                return (false, await LuuLoTrinhAsync(loTrinh, cacDong, thanhVien, AnhCua(dto), ct));
            },
            cancellationToken);
        if (daTao)
        {
            return new LoTrinhDaTaoDto(loTrinh.Id);
        }

        if (tuNhap is not null)
        {
            await GoAnhThuaCuaNhapAsync(tuNhap);
        }

        // Lộ trình nhóm tự có Nhóm chat, mới chỉ có PT; học viên vào khi nhận lời.
        if (loTrinh.loai_lo_trinh == LoaiLoTrinh.nhom)
        {
            await nhomChat.BLDongBoAsync(loTrinh.Id);
        }

        await thongBao.BLBaoLoiMoiAsync(loTrinh, thanhVien);
        return new LoTrinhDaTaoDto(loTrinh.Id);
    }

    /// <summary>Gắn ảnh rồi lưu lộ trình; trả nháp của người tạo (nếu có) để dọn ảnh thừa.</summary>
    private async Task<DoiTuongTep?> LuuLoTrinhAsync(
        lo_trinh loTrinh,
        List<lich_nhiem_vu> cacDong,
        List<lo_trinh_thanh_vien> thanhVien,
        List<Guid> anhIds,
        CancellationToken cancellationToken)
    {
        var taiKhoanId = loTrinh.nguoi_tao_id;
        // Ảnh đã tải lên lúc soạn nháp đang gắn vào nháp nên phải cho phép chuyển sang lộ trình.
        var nhap = await nhaps.DLFindByNguoiTaoAsync(taiKhoanId, cancellationToken);
        var tuNhap = nhap is null ? null : LoTrinhNhapTep.DoiTuong(nhap.Id);
        // Gắn ảnh trước khi lưu để tệp sai thì không tạo lộ trình dở.
        if (tuNhap is null)
        {
            await fileLienKet.BLGanAsync(
                taiKhoanId, anhIds, nameof(LoaiDoiTuongTepTin.lo_trinh), loTrinh.Id, [MucDichAnh], cancellationToken);
        }
        else
        {
            await fileLienKet.BLGanLaiAsync(
                taiKhoanId, anhIds, nameof(LoaiDoiTuongTepTin.lo_trinh), loTrinh.Id, [MucDichAnh], tuNhap,
                cancellationToken);
        }

        var cuaLoTrinh = new DoiTuongTep(nameof(LoaiDoiTuongTepTin.lo_trinh), loTrinh.Id);
        try
        {
            await loTrinhs.DLInsertAsync(loTrinh, cacDong, thanhVien, cancellationToken);
        }
        catch
        {
            // Trả ảnh về nháp, không thì ảnh trỏ vào lộ trình không có và lần tạo sau bị từ chối.
            if (tuNhap is null)
            {
                await fileLienKet.BLGoAsync(cuaLoTrinh, MucDichAnh, [], CancellationToken.None);
            }
            else
            {
                await fileLienKet.BLGanLaiAsync(
                    taiKhoanId, anhIds, tuNhap.Loai, tuNhap.Id, [MucDichAnh], cuaLoTrinh, CancellationToken.None);
            }

            throw;
        }

        return tuNhap;
    }

    private static List<Guid> AnhCua(LoTrinhTaoDto dto) =>
        dto.bua_an.Select(b => b.anh_tep_tin_id)
            .Concat(dto.lich_tap.SelectMany(t => t.buoi).SelectMany(b => b.bai_tap ?? []).Select(b => b.anh_tep_tin_id))
            .Append(dto.anh_bia_tep_tin_id)
            .OfType<Guid>()
            .Distinct()
            .ToList();

    /// <summary>
    /// PT mời thêm một người bạn vào lộ trình mình đang phụ trách. Lộ trình đơn có thêm người thì thành lộ trình nhóm.
    /// </summary>
    /// <exception cref="ForbiddenException">Không phải lộ trình mình phụ trách, hoặc PT chưa xác minh.</exception>
    /// <exception cref="BusinessRuleException">
    /// <see cref="BizErrorCodes.RoadmapClosed"/>, <see cref="BizErrorCodes.RoadmapNotFriend"/>,
    /// <see cref="BizErrorCodes.RoadmapMemberInvalidState"/> hoặc <see cref="BizErrorCodes.RoadmapQuotaExceeded"/>.
    /// </exception>
    public async Task BLMoiHocVienAsync(Guid loTrinhId, MoiHocVienLoTrinhDto dto, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var loTrinh = await loTrinhs.DLGetByIdAsync(loTrinhId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lộ trình.");
        if (loTrinh.pt_id != taiKhoanId)
        {
            throw new ForbiddenException("Bạn không phụ trách lộ trình này.");
        }

        if (loTrinh.trang_thai != TrangThaiLoTrinh.dang_hoat_dong)
        {
            throw new BusinessRuleException("Lộ trình đã đóng nên không mời thêm được.", BizErrorCodes.RoadmapClosed);
        }

        await KiemTraNguoiDuocMoiAsync(taiKhoanId, [dto.hoc_vien_id], cancellationToken);

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var thanhVien = new lo_trinh_thanh_vien
        {
            lo_trinh_id = loTrinhId,
            hoc_vien_id = dto.hoc_vien_id,
            trang_thai = TrangThaiThanhVien.cho_chap_nhan,
            ngay_moi = now,
        };
        thanhVien.MarkCreated(currentUser.UserName, now);
        var thanhNhom = await giaoDich.ExecuteKhoaTaiKhoanAsync(
            [taiKhoanId],
            async ct =>
            {
                var hienCo = await loTrinhs.DLFindThanhVienAsync([loTrinhId], ct);
                // Mỗi người một dòng thành viên: trả lời lời mời và xem lộ trình tìm theo học viên.
                if (hienCo.Any(t => t.hoc_vien_id == dto.hoc_vien_id))
                {
                    throw new BusinessRuleException(
                        "Người này đã được mời vào lộ trình.", BizErrorCodes.RoadmapMemberInvalidState);
                }

                if (hienCo.Count(ConTrongLoTrinh) >= LoTrinhTaoValidator.ThanhVienToiDa)
                {
                    throw new BusinessRuleException("Lộ trình đã đủ học viên.", BizErrorCodes.RoadmapQuotaExceeded);
                }

                var laNhomMoi = loTrinh.loai_lo_trinh == LoaiLoTrinh.don && hienCo.Any(ConTrongLoTrinh);
                await loTrinhs.DLInsertThanhVienAsync(thanhVien, laNhomMoi, ct);
                return laNhomMoi;
            },
            cancellationToken);
        if (thanhNhom)
        {
            // Lộ trình đơn có thêm người thì thành nhóm: tạo Nhóm chat và đưa người đang tham gia vào.
            await nhomChat.BLDongBoAsync(loTrinhId);
        }

        await thongBao.BLBaoLoiMoiAsync(loTrinh, [thanhVien]);
    }

    /// <summary>
    /// Lộ trình mình tạo, kể cả lộ trình tự tạo, mới tạo trước. <paramref name="thang"/> dạng <c>yyyy-MM</c> lấy lộ trình có
    /// khoảng chạy giao với tháng đó; <c>search</c>, <c>sort</c>, <c>filter</c> của <paramref name="request"/> không dùng.
    /// </summary>
    public async Task<TrangLoTrinhQuanLyDto> BLLayLoTrinhQuanLyAsync(
        string? trangThai, string? thang, PagingRequest request, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var trang = request.Normalize();
        var (tuNgay, denNgay) = DocThang(thang);
        var tatCa = await loTrinhs.DLFindByNguoiTaoAsync(taiKhoanId, DocTrangThai(trangThai), tuNgay, denNgay, cancellationToken);
        var ids = tatCa.Select(l => l.Id).ToList();
        var thanhVien = await loTrinhs.DLFindThanhVienAsync(ids, cancellationToken);
        var choDuyet = await loTrinhs.DLCountCheckInChoDuyetAsync(thanhVien.Select(t => t.Id).ToList(), cancellationToken);
        var theoLoTrinh = thanhVien.ToLookup(t => t.lo_trinh_id);
        // Lộ trình đã đóng thì không đánh giá được nên bản còn chờ không tính là cần duyệt.
        var dangChayIds = tatCa.Where(l => l.trang_thai == TrangThaiLoTrinh.dang_hoat_dong).Select(l => l.Id).ToHashSet();
        int SoChoDuyet(Guid loTrinhId) => dangChayIds.Contains(loTrinhId)
            ? theoLoTrinh[loTrinhId].Sum(t => choDuyet.GetValueOrDefault(t.Id))
            : 0;

        var trongTrang = tatCa.Skip(trang.Skip).Take(trang.page_size).ToList();
        var nguoi = await nguoiLoTrinh.BLLayNguoiAsync(
            taiKhoanId, trongTrang.SelectMany(l => theoLoTrinh[l.Id]).Select(t => t.hoc_vien_id), cancellationToken);
        var bayGio = timeProvider.GetUtcNow();
        var nhiemVu = await LayNhiemVuTheAsync(
            trongTrang.Where(l => l.trang_thai == TrangThaiLoTrinh.dang_hoat_dong).ToList(),
            theoLoTrinh,
            bayGio,
            cancellationToken);
        var the = trongTrang.Select(l =>
        {
            var hienTren = theoLoTrinh[l.Id].Where(ConTrongLoTrinh).ToList();
            return new LoTrinhQuanLyDto(
                l.Id,
                l.ten_lo_trinh,
                l.loai_lo_trinh.ToString(),
                l.trang_thai.ToString(),
                l.pt_id is null,
                l.ngay_bat_dau,
                NgayKetThuc(l),
                SoTuan(l),
                TienDo(l, bayGio),
                l.ly_do_dong,
                // Không còn ai (mọi người từ chối) thì vẫn hiện người đã mời để thẻ có tên.
                (hienTren.Count > 0 ? hienTren : theoLoTrinh[l.Id].ToList())
                    .Select(t => ThanhVien(t, nguoi)).ToList(),
                SoChoDuyet(l.Id),
                nhiemVu.GetValueOrDefault(l.Id));
        }).ToList();

        ThongKeQuanLyDto? thongKe = null;
        if ((await quyenHan.BLLayQuyenHanAsync(taiKhoanId, cancellationToken)).la_pt_da_xac_minh)
        {
            thongKe = new ThongKeQuanLyDto(
                thanhVien
                    .Where(t => t.hoc_vien_id != taiKhoanId
                        && t.trang_thai is TrangThaiThanhVien.tham_gia or TrangThaiThanhVien.da_ket_thuc)
                    .Select(t => t.hoc_vien_id)
                    .Distinct()
                    .Count(),
                tatCa.Where(l => l.pt_id is not null).Sum(l => SoChoDuyet(l.Id)),
                await DemBuoiTapHomNayAsync(
                    tatCa.Where(l => l.trang_thai == TrangThaiLoTrinh.dang_hoat_dong
                        && theoLoTrinh[l.Id].Any(t => t.trang_thai == TrangThaiThanhVien.tham_gia)).ToList(),
                    bayGio,
                    cancellationToken));
        }

        return new TrangLoTrinhQuanLyDto(
            the, new PagingResult<LoTrinhQuanLyDto>(the, trang.page, trang.page_size, tatCa.Count).meta, thongKe);
    }

    /// <summary>
    /// "Lộ trình của tôi": lời mời đang chờ (mới mời trước), lộ trình đang thực hiện (tham gia trước đứng trước) và đã kết
    /// thúc (kết thúc muộn trước). Lời mời đã từ chối hoặc đã hủy không có ở đây.
    /// </summary>
    public async Task<LoTrinhCuaToiDanhSachDto> BLLayLoTrinhCuaToiAsync(CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var cuaToi = (await loTrinhs.DLFindThanhVienByHocVienAsync(taiKhoanId, cancellationToken))
            .Where(ConTrongLoTrinh)
            .ToList();
        var theoId = (await loTrinhs.DLFindByIdsAsync(cuaToi.Select(t => t.lo_trinh_id).ToList(), cancellationToken))
            .ToDictionary(l => l.Id);
        var nguoi = await nguoiLoTrinh.BLLayNguoiAsync(
            taiKhoanId, theoId.Values.Select(l => l.pt_id).OfType<Guid>(), cancellationToken);
        var bayGio = timeProvider.GetUtcNow();
        var homNay = LichNhiemVuCalculator.BLNgayVietNam(bayGio.UtcDateTime);
        var anhBia = await fileUrls.BLLayUrlsAsync(
            taiKhoanId, theoId.Values.Select(l => l.anh_bia_tep_tin_id).OfType<Guid>().Distinct().ToList(), cancellationToken);

        bool DangChay(lo_trinh_thanh_vien t) => theoId[t.lo_trinh_id].trang_thai == TrangThaiLoTrinh.dang_hoat_dong;
        LoTrinhCuaToiDto The(lo_trinh_thanh_vien t)
        {
            var l = theoId[t.lo_trinh_id];
            return new LoTrinhCuaToiDto(
                l.Id,
                l.ten_lo_trinh,
                l.loai_lo_trinh.ToString(),
                l.trang_thai.ToString(),
                l.pt_id is null,
                l.ngay_bat_dau,
                NgayKetThuc(l),
                SoTuan(l),
                LichNhiemVuCalculator.BLTinhTuan(Lich(l, []), homNay),
                TienDo(l, bayGio),
                l.ly_do_dong,
                l.anh_bia_tep_tin_id is { } bia && anhBia.TryGetValue(bia, out var url) ? url.Url : null,
                l.pt_id is { } ptId ? nguoi[ptId] : null);
        }

        return new LoTrinhCuaToiDanhSachDto(
            cuaToi.Where(t => t.trang_thai == TrangThaiThanhVien.cho_chap_nhan && DangChay(t))
                .Reverse()
                .Select(The)
                .ToList(),
            cuaToi.Where(t => t.trang_thai == TrangThaiThanhVien.tham_gia && DangChay(t))
                .OrderBy(t => t.ngay_bat_dau)
                .Select(The)
                .ToList(),
            cuaToi.Where(t => t.trang_thai != TrangThaiThanhVien.cho_chap_nhan && !DangChay(t))
                // Vừa đóng thì lên đầu; `ngay_ket_thuc` là ngày theo kế hoạch nên không dùng để xếp khi đã biết lúc đóng thật.
                .OrderByDescending(t => theoId[t.lo_trinh_id].ngay_dong)
                .ThenByDescending(t => NgayKetThuc(theoId[t.lo_trinh_id]))
                .Select(The)
                .ToList());
    }

    /// <summary>
    /// Đầu màn chi tiết lộ trình, cho người quản lý và thành viên đang được mời, đang tham gia hoặc đã kết thúc. Người không
    /// quản lý chỉ thấy dòng thành viên của mình.
    /// </summary>
    public async Task<LoTrinhChiTietDto> BLXemLoTrinhAsync(Guid id, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var (loTrinh, thanhVien) = await LayLoTrinhXemDuocAsync(id, taiKhoanId, cancellationToken);
        var loiNhan = thanhVien.FirstOrDefault(t => t.hoc_vien_id == taiKhoanId)?.loi_nhan;
        if (!truyCap.BLLaNguoiQuanLy(loTrinh, taiKhoanId))
        {
            thanhVien = thanhVien.Where(t => t.hoc_vien_id == taiKhoanId).ToList();
        }

        var ids = thanhVien.Select(t => t.hoc_vien_id);
        var nguoi = await nguoiLoTrinh.BLLayNguoiAsync(
            taiKhoanId, loTrinh.pt_id is { } ptId ? ids.Append(ptId) : ids, cancellationToken);
        var bayGio = timeProvider.GetUtcNow();
        var lich = Lich(loTrinh, []);

        return new LoTrinhChiTietDto(
            loTrinh.Id,
            loTrinh.ten_lo_trinh,
            loTrinh.loai_lo_trinh.ToString(),
            loTrinh.trang_thai.ToString(),
            loTrinh.pt_id is null,
            loTrinh.ngay_bat_dau,
            NgayKetThuc(loTrinh),
            SoTuan(loTrinh),
            LichNhiemVuCalculator.BLTinhTuan(lich, LichNhiemVuCalculator.BLNgayVietNam(bayGio.UtcDateTime)),
            TienDo(loTrinh, bayGio),
            loTrinh.muc_tieu_id is { } mucTieuId ? await danhMuc.BLTimMaTheoIdAsync(mucTieuId, cancellationToken) : null,
            loTrinh.mo_ta,
            loTrinh.ly_do_dong,
            loTrinh.anh_bia_tep_tin_id is { } bia
                && (await fileUrls.BLLayUrlsAsync(taiKhoanId, [bia], cancellationToken)).TryGetValue(bia, out var anhBia)
                ? anhBia.Url
                : null,
            loTrinh.pt_id is { } pt ? nguoi[pt] : null,
            thanhVien.Select(t => ThanhVien(t, nguoi)).ToList(),
            loiNhan);
    }

    /// <summary>
    /// Kế hoạch đang hiệu lực hôm nay (lộ trình chưa chạy thì của ngày bắt đầu, đã qua thì của ngày cuối), cùng người xem
    /// được như <see cref="BLXemLoTrinhAsync"/>.
    /// </summary>
    public async Task<KeHoachDto> BLXemKeHoachAsync(Guid id, CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var (loTrinh, _) = await LayLoTrinhXemDuocAsync(id, taiKhoanId, cancellationToken);
        var homNay = LichNhiemVuCalculator.BLNgayVietNam(timeProvider.GetUtcNow().UtcDateTime);
        var ngayXem = DateOnly.FromDayNumber(
            Math.Clamp(homNay.DayNumber, loTrinh.ngay_bat_dau.DayNumber, NgayKetThuc(loTrinh).DayNumber));
        var dong = (await loTrinhs.DLFindLichAsync([id], cancellationToken))
            .Where(d => d.hieu_luc_tu <= ngayXem && (d.hieu_luc_den is null || ngayXem <= d.hieu_luc_den))
            .OrderBy(d => d.gio_du_kien)
            .ThenBy(d => d.Id)
            .ToList();

        var buaAn = dong.Where(d => d.loai_nhiem_vu == LoaiNhiemVu.bua_an)
            .Select(d => (Dong: d, ChiTiet: Doc<ChiTietBuaAn>(d)))
            .ToList();
        var buoiTap = dong.Where(d => d.loai_nhiem_vu == LoaiNhiemVu.buoi_tap)
            .Select(d => (Dong: d, ChiTiet: Doc<ChiTietBuoiTap>(d)))
            .ToList();
        var anhIds = buaAn.Select(b => b.ChiTiet.anh_tep_tin_id)
            .Concat(buoiTap.SelectMany(b => b.ChiTiet.bai_tap).Select(b => b.anh_tep_tin_id))
            .OfType<Guid>()
            .Distinct()
            .ToList();
        var urls = await fileUrls.BLLayUrlsAsync(taiKhoanId, anhIds, cancellationToken);
        string? Url(Guid? anhId) => anhId is { } a && urls.TryGetValue(a, out var url) ? url.Url : null;

        return new KeHoachDto(
            buaAn.Select(b => new BuaAnDto(
                b.Dong.Id, b.Dong.tieu_de, Gio(b.Dong), b.ChiTiet.mo_ta, b.ChiTiet.kcal, Url(b.ChiTiet.anh_tep_tin_id))).ToList(),
            buoiTap.GroupBy(b => b.Dong.tuan ?? 1)
                .OrderBy(t => t.Key)
                .Select(t => new TuanTapDto(t.Key, t
                    .SelectMany(b => b.Dong.cac_thu_trong_tuan.Select(thu => (Thu: thu, b.Dong, b.ChiTiet)))
                    .OrderBy(b => b.Thu)
                    .Select(b => new BuoiTapDto(
                        b.Dong.Id,
                        b.Thu,
                        b.Dong.tieu_de,
                        Gio(b.Dong),
                        b.ChiTiet.nhom_co,
                        b.ChiTiet.thoi_luong_phut,
                        b.ChiTiet.bai_tap
                            .Select(x => new BaiTapDto(x.id, x.ten, x.so_set, x.so_lan, x.link, Url(x.anh_tep_tin_id)))
                            .ToList()))
                    .ToList()))
                .ToList(),
            dong.FirstOrDefault(d => d.loai_nhiem_vu == LoaiNhiemVu.can_nang)?.cac_thu_trong_tuan.Count,
            dong.FirstOrDefault(d => d.loai_nhiem_vu == LoaiNhiemVu.anh_co_the)?.chu_ky_tuan);
    }

    // Lộ trình đã ghi xong nên dọn ảnh lỗi không được báo thành tạo lỗi: người dùng bấm lại sẽ tạo trùng.
    private async Task GoAnhThuaCuaNhapAsync(DoiTuongTep nhap)
    {
        try
        {
            await fileLienKet.BLGoAsync(nhap, MucDichAnh, [], CancellationToken.None);
        }
        catch (Exception ex)
        {
            // TODO(FILE): ảnh còn gắn vào nháp đã xóa thì job dọn không đụng tới; cần job dọn theo đối tượng không còn.
            logger.LogWarning(ex, "Không gỡ được ảnh thừa của nháp {NhapId}.", nhap.Id);
        }
    }

    /// <summary>Mỗi học viên chỉ tham gia một lộ trình còn hoạt động tại một thời điểm.</summary>
    /// <exception cref="BusinessRuleException"><see cref="BizErrorCodes.RoadmapAlreadyActive"/>.</exception>
    internal static async Task KiemTraChuaThamGiaLoTrinhNaoAsync(
        ILoTrinhRepository loTrinhs, Guid hocVienId, CancellationToken cancellationToken)
    {
        var dangThamGia = (await loTrinhs.DLFindThanhVienByHocVienAsync(hocVienId, cancellationToken))
            .Where(t => t.trang_thai == TrangThaiThanhVien.tham_gia)
            .Select(t => t.lo_trinh_id)
            .ToList();
        if (dangThamGia.Count == 0)
        {
            return;
        }

        var conChay = (await loTrinhs.DLFindByIdsAsync(dangThamGia, cancellationToken))
            .Any(l => l.trang_thai == TrangThaiLoTrinh.dang_hoat_dong);
        if (conChay)
        {
            throw new BusinessRuleException(
                "Bạn đang tham gia một lộ trình khác. Hãy kết thúc lộ trình đó trước.", BizErrorCodes.RoadmapAlreadyActive);
        }
    }

    private async Task KiemTraNguoiDuocMoiAsync(Guid ptId, List<Guid> hocVienIds, CancellationToken cancellationToken)
    {
        await truyCap.BLKiemTraPtDaXacMinhAsync(ptId, cancellationToken);
        var ban = await ketBans.DLFindBanIdsAsync(ptId, hocVienIds, cancellationToken);
        if (ban.Count < hocVienIds.Count)
        {
            throw new BusinessRuleException("Chỉ mời được người đã là bạn bè của bạn.", BizErrorCodes.RoadmapNotFriend);
        }
    }

    internal static List<lich_nhiem_vu> TaoLich(lo_trinh loTrinh, INoiDungLoTrinhDto dto, DateOnly hieuLucTu)
    {
        lich_nhiem_vu Dong(LoaiNhiemVu loai, string tieuDe, TimeOnly gio, List<int> cacThu, object? chiTiet) => new()
        {
            lo_trinh_id = loTrinh.Id,
            loai_nhiem_vu = loai,
            tieu_de = tieuDe,
            gio_du_kien = gio,
            cac_thu_trong_tuan = cacThu,
            mui_gio = MuiGio,
            chi_tiet = chiTiet is null ? "{}" : JsonSerializer.Serialize(chiTiet),
            co_nhac = loai is LoaiNhiemVu.bua_an or LoaiNhiemVu.buoi_tap,
            trang_thai = TrangThaiNhiemVu.dang_ap_dung,
            hieu_luc_tu = hieuLucTu,
        };

        var cacDong = dto.bua_an
            .Select(b => Dong(
                LoaiNhiemVu.bua_an,
                b.ten.Trim(),
                LoTrinhNoiDungRules.DocGio(b.gio),
                [.. MoiNgay],
                new ChiTietBuaAn(ChuanHoa(b.mo_ta), b.kcal, b.anh_tep_tin_id)))
            .ToList();

        foreach (var tuan in dto.lich_tap)
        {
            foreach (var buoi in tuan.buoi)
            {
                var baiTap = (buoi.bai_tap ?? [])
                    .Select(b => new ChiTietBaiTap(
                        Guid.CreateVersion7(), b.ten.Trim(), b.so_set, ChuanHoa(b.so_lan), ChuanHoa(b.link), b.anh_tep_tin_id))
                    .ToList();
                var dong = Dong(
                    LoaiNhiemVu.buoi_tap,
                    buoi.ten.Trim(),
                    LoTrinhNoiDungRules.DocGio(buoi.gio),
                    [buoi.thu],
                    new ChiTietBuoiTap(ChuanHoa(buoi.nhom_co), buoi.thoi_luong_phut, baiTap));
                dong.tuan = tuan.tuan;
                cacDong.Add(dong);
            }
        }

        if (dto.can_nang_moi_tuan is { } soLan)
        {
            cacDong.Add(Dong(
                LoaiNhiemVu.can_nang, "Cân nặng", GioTheoDoi,
                [.. LichNhiemVuCalculator.BLChiaThuTrongTuan(soLan)], null));
        }

        if (dto.anh_moi_may_tuan is { } chuKy)
        {
            var dong = Dong(
                LoaiNhiemVu.anh_co_the, "Ảnh cơ thể", GioTheoDoi, [.. LichNhiemVuCalculator.BLChiaThuTrongTuan(1)], null);
            dong.chu_ky_tuan = chuKy;
            cacDong.Add(dong);
        }

        return cacDong;
    }

    private async Task<(lo_trinh LoTrinh, IReadOnlyList<lo_trinh_thanh_vien> ThanhVien)> LayLoTrinhXemDuocAsync(
        Guid id, Guid taiKhoanId, CancellationToken cancellationToken)
    {
        var loTrinh = await loTrinhs.DLGetByIdAsync(id, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy lộ trình.");
        var thanhVien = await loTrinhs.DLFindThanhVienAsync([id], cancellationToken);
        if (!thanhVien.Any(t => t.hoc_vien_id == taiKhoanId && ConTrongLoTrinh(t)))
        {
            truyCap.BLKiemTraNguoiQuanLy(loTrinh, taiKhoanId);
        }

        return (loTrinh, thanhVien);
    }

    // Một thẻ một dòng: quá hạn (nếu có) quan trọng hơn nhiệm vụ tiếp theo.
    private async Task<Dictionary<Guid, NhiemVuTheDto?>> LayNhiemVuTheAsync(
        List<lo_trinh> dangChay, ILookup<Guid, lo_trinh_thanh_vien> theoLoTrinh, DateTimeOffset bayGio,
        CancellationToken cancellationToken)
    {
        var homNay = LichNhiemVuCalculator.BLNgayVietNam(bayGio.UtcDateTime);
        var tuNgay = homNay.AddDays(1 - SoNgayXetTrenThe);
        var thamGia = dangChay
            .SelectMany(l => theoLoTrinh[l.Id])
            .Where(t => t.trang_thai == TrangThaiThanhVien.tham_gia)
            .ToList();
        var checkIn = (await nhatKys.DLFindByThanhVienAsync(
                thamGia.Select(t => t.Id).ToList(), tuNgay, homNay, cancellationToken))
            .ToLookup(n => n.lo_trinh_thanh_vien_id!.Value);
        var dong = (await loTrinhs.DLFindLichAsync(dangChay.Select(l => l.Id).ToList(), cancellationToken))
            .ToLookup(d => d.lo_trinh_id);

        return dangChay.ToDictionary(l => l.Id, l =>
        {
            var lich = Lich(l, dong[l.Id].ToList());
            var thanhVien = thamGia
                .Where(t => t.lo_trinh_id == l.Id)
                .Select(t => new HoatDongThanhVien(
                    t.ngay_bat_dau ?? DateTime.MaxValue.AddDays(-1), t.ngay_ket_thuc, checkIn[t.Id].ToList(), []))
                .ToList();
            return TimQuaHan(lich, thanhVien, bayGio, tuNgay) ?? TimTiepTheo(lich, thanhVien, bayGio, homNay);
        });
    }

    // Người đã check-in một nhiệm vụ đến hạn sau đó thì lần bỏ lỡ trước không còn cảnh báo, vì không gửi bù được.
    private static NhiemVuTheDto? TimQuaHan(
        LichLoTrinh lich, List<HoatDongThanhVien> thanhVien, DateTimeOffset bayGio, DateOnly tuNgay) =>
        thanhVien
            .SelectMany(t =>
            {
                var denHan = LichNhiemVuCalculator.BLTinhNhiemVuDenHan(lich, t, bayGio, tuNgay);
                var ganNhat = denHan.Count == 0 ? default : denHan.Max(n => (n.ngay, n.nhiem_vu.dong_lich.gio_du_kien));
                return denHan.Where(n => (n.ngay, n.nhiem_vu.dong_lich.gio_du_kien) == ganNhat
                    && n.nhiem_vu.check_in is null);
            })
            .OrderByDescending(n => n.ngay)
            .ThenByDescending(n => n.nhiem_vu.dong_lich.gio_du_kien)
            .Select(n => NhiemVuThe(n.nhiem_vu.dong_lich, n.ngay, quaHan: true))
            .FirstOrDefault();

    private static NhiemVuTheDto? TimTiepTheo(
        LichLoTrinh lich, List<HoatDongThanhVien> thanhVien, DateTimeOffset bayGio, DateOnly homNay) =>
        Enumerable.Range(0, SoNgayXetTrenThe)
            .Select(homNay.AddDays)
            .Select(ngay => thanhVien
                .SelectMany(t => LichNhiemVuCalculator.BLTinhNhiemVu(lich, t, ngay, bayGio))
                .Where(n => n.dong_lich.loai_nhiem_vu is LoaiNhiemVu.bua_an or LoaiNhiemVu.buoi_tap)
                .Where(n => n.trang_thai
                    is TrangThaiNhiemVuTrongNgay.chua_toi_khung or TrangThaiNhiemVuTrongNgay.trong_khung)
                .OrderBy(n => n.dong_lich.gio_du_kien)
                .Select(n => NhiemVuThe(n.dong_lich, ngay, quaHan: false))
                .FirstOrDefault())
            .FirstOrDefault(n => n is not null);

    private static NhiemVuTheDto NhiemVuThe(lich_nhiem_vu dong, DateOnly ngay, bool quaHan) =>
        new(dong.loai_nhiem_vu.ToString(), dong.tieu_de, ngay, Gio(dong), quaHan);

    // Đếm theo lịch chung của lộ trình (nhóm cũng một danh sách nhiệm vụ), không theo từng thành viên.
    private async Task<int> DemBuoiTapHomNayAsync(
        List<lo_trinh> dangChay, DateTimeOffset bayGio, CancellationToken cancellationToken)
    {
        var dong = (await loTrinhs.DLFindLichAsync(dangChay.Select(l => l.Id).ToList(), cancellationToken))
            .ToLookup(d => d.lo_trinh_id);
        var homNay = LichNhiemVuCalculator.BLNgayVietNam(bayGio.UtcDateTime);
        var tuDau = new HoatDongThanhVien(DateTime.MinValue, null, [], []);
        return dangChay.Sum(l => LichNhiemVuCalculator
            .BLTinhNhiemVu(Lich(l, dong[l.Id].ToList()), tuDau, homNay, bayGio)
            .Count(n => n.dong_lich.loai_nhiem_vu == LoaiNhiemVu.buoi_tap));
    }

    private Guid TaiKhoanIdHienTai() => currentUser.UserId ?? throw new UnauthorizedException();

    internal static bool ConTrongLoTrinh(lo_trinh_thanh_vien t) => t.trang_thai
        is TrangThaiThanhVien.cho_chap_nhan or TrangThaiThanhVien.tham_gia or TrangThaiThanhVien.da_ket_thuc;

    private static ThanhVienDto ThanhVien(lo_trinh_thanh_vien t, Dictionary<Guid, NguoiDto> nguoi) =>
        new(t.hoc_vien_id, nguoi[t.hoc_vien_id].ten_hien_thi, nguoi[t.hoc_vien_id].anh_dai_dien_url, t.trang_thai.ToString());

    internal static DateOnly NgayKetThuc(lo_trinh l) => l.ngay_ket_thuc ?? l.ngay_bat_dau;

    internal static int SoTuan(lo_trinh l) => (NgayKetThuc(l).DayNumber - l.ngay_bat_dau.DayNumber + 7) / 7;

    internal static LichLoTrinh Lich(lo_trinh l, IReadOnlyCollection<lich_nhiem_vu> cacDong) =>
        new(l.ngay_bat_dau, NgayKetThuc(l), l.ngay_dong, cacDong);

    private static int TienDo(lo_trinh l, DateTimeOffset bayGio) =>
        (int)Math.Round(LichNhiemVuCalculator.BLTinhTienDo(Lich(l, []), bayGio) * 100);

    internal static string Gio(lich_nhiem_vu dong) => dong.gio_du_kien.ToString("HH:mm", CultureInfo.InvariantCulture);

    internal static T Doc<T>(lich_nhiem_vu dong) => JsonSerializer.Deserialize<T>(dong.chi_tiet)!;

    internal static string? ChuanHoa(string? giaTri) => string.IsNullOrWhiteSpace(giaTri) ? null : giaTri.Trim();

    private static TrangThaiLoTrinh? DocTrangThai(string? giaTri)
    {
        if (string.IsNullOrWhiteSpace(giaTri))
        {
            return null;
        }

        return Enum.GetValues<TrangThaiLoTrinh>().Cast<TrangThaiLoTrinh?>().FirstOrDefault(t => t.ToString() == giaTri)
            ?? throw new ValidationFailedException("trang_thai", "Trạng thái lộ trình không hợp lệ.");
    }

    private static (DateOnly? TuNgay, DateOnly? DenNgay) DocThang(string? thang)
    {
        var dauThang = ThamSoQuery.DocNgay(thang, "thang", "yyyy-MM", "Tháng dạng yyyy-MM.");
        return (dauThang, dauThang?.AddMonths(1).AddDays(-1));
    }
}
