using FluentValidation;
using GymBase.Base.Auth;
using GymBase.Base.Entities;
using GymBase.Base.Exceptions;
using GymBase.Base.Validation;
using GymBase.DLBiz.Contract;
using GymBase.DLBiz.Contract.DLChanTaiKhoan;
using GymBase.DLBiz.Contract.DLChiSoCoThe;
using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.DLBiz.Contract.DLKetBan;
using GymBase.DLBiz.Contract.DLTheoDoi;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.DanhMuc;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BLHoSo;

/// <summary>
/// Hồ sơ người dùng sau onboarding: xem hồ sơ hiện tại và lưu một lần cả hồ sơ lẫn chỉ số cơ thể.
/// Mã danh mục được kiểm tra qua <see cref="IDanhMucTraCuu"/> (không tham chiếu BLDI).
/// </summary>
public sealed class HoSoService(
    IHoSoNguoiDungRepository hoSoRepository,
    IChiSoCoTheRepository chiSoRepository,
    IKetBanRepository ketBanRepository,
    ITheoDoiRepository theoDoiRepository,
    IChanTaiKhoanRepository chanRepository,
    IDanhMucTraCuu danhMucTraCuu,
    ITaiKhoanHoTenProvider hoTenProvider,
    ICurrentUser currentUser,
    TimeProvider timeProvider,
    IValidator<HoSoLuuDto> validator,
    IChungChiPtLienKet chungChiLienKet,
    IAnhDaiDienLienKet anhDaiDienLienKet,
    IFileLienKet? fileLienKet = null,
    IBaiVietRepository? baiVietRepository = null)
{
    private const string MucTieuTapLuyen = "muc_tieu_tap_luyen";
    private const string KhuVuc = "khu_vuc";
    private const string ChuyenMonPt = "chuyen_mon_pt";

    private const string TrinhDoTap = "trinh_do_tap";
    private const int TenChungChiToiDa = 160;

    private sealed record DanhMucHoSo(Guid? KhuVucId, Guid? MucTieuId, Guid? TrinhDoTapId);

    /// <summary>Hồ sơ hiện tại kèm chỉ số cơ thể mới nhất.</summary>
    /// <exception cref="NotFoundException"><see cref="BizErrorCodes.ProfileNotFound"/>: tài khoản chưa thiết lập hồ sơ.</exception>
    public async Task<HoSoDto> BLXemHoSoAsync(CancellationToken cancellationToken)
    {
        var taiKhoanId = TaiKhoanIdHienTai();
        var hoSo = await hoSoRepository.DLFindByTaiKhoanIdAsync(taiKhoanId, cancellationToken)
            ?? throw new NotFoundException(
                "Bạn chưa thiết lập hồ sơ. Hãy thiết lập hồ sơ trước.", BizErrorCodes.ProfileNotFound);
        var hoSoPt = await hoSoRepository.DLFindPtByTaiKhoanIdAsync(taiKhoanId, cancellationToken);
        var chiSo = await chiSoRepository.DLFindMoiNhatAsync(taiKhoanId, cancellationToken);
        var chungChi = await chungChiLienKet.BLLayChungChiAsync(taiKhoanId, cancellationToken);
        var chungChiList = hoSoPt is null
            ? []
            : await hoSoRepository.DLGetChungChiByHoSoIdAsync(taiKhoanId, cancellationToken);
        return await ToDtoAsync(hoSo, hoSoPt, chiSo, chungChi, ToChungChiItems(chungChiList), cancellationToken);
    }

    /// <summary>
    /// Xem hồ sơ công khai của một tài khoản (hoặc tự xem nếu <paramref name="taiKhoanId"/> là tài khoản đang đăng nhập).
    /// Tài khoản có vai trò <c>ca_hai</c> hiển thị theo view của PT.
    /// </summary>
    public async Task<HoSoCongKhaiDto> BLXemHoSoCongKhaiAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        var viewerId = TaiKhoanIdHienTai();
        var laChinhChu = viewerId == taiKhoanId;

        if (!laChinhChu && await chanRepository.DLExistsHaiChieuAsync(viewerId, taiKhoanId, cancellationToken))
        {
            throw new ForbiddenException("Không thể xem hồ sơ này.", BizErrorCodes.UserBlocked);
        }

        var hoSo = await hoSoRepository.DLFindByTaiKhoanIdAsync(taiKhoanId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy hồ sơ người dùng.", BizErrorCodes.ProfileNotFound);

        var laPt = hoSo.loai_nguoi_dung is LoaiNguoiDung.pt or LoaiNguoiDung.ca_hai;
        var hoSoPt = laPt ? await hoSoRepository.DLFindPtByTaiKhoanIdAsync(taiKhoanId, cancellationToken) : null;

        ChiSoCoTheDto? chiSoDto = null;
        TienDoHoSoDto? tienDoDto = null;
        if (laChinhChu || hoSo.cong_khai_chi_so)
        {
            var lichSuChiSo = await chiSoRepository.DLGetLichSuAsync(taiKhoanId, 50, cancellationToken);
            var chiSo = lichSuChiSo.Count > 0
                ? lichSuChiSo[0]
                : await chiSoRepository.DLFindMoiNhatAsync(taiKhoanId, cancellationToken);
            if (chiSo is not null)
            {
                chiSoDto = new ChiSoCoTheDto(chiSo.ngay_do, chiSo.chieu_cao_cm, chiSo.can_nang_kg);
                var dauTien = lichSuChiSo.Count > 0 ? lichSuChiSo[^1] : chiSo;
                decimal? chenhLech = chiSo.can_nang_kg.HasValue
                    && dauTien.can_nang_kg.HasValue
                    && lichSuChiSo.Count >= 2
                        ? Math.Round(chiSo.can_nang_kg.Value - dauTien.can_nang_kg.Value, 2)
                        : null;
                var now = timeProvider.GetUtcNow().UtcDateTime;
                var soTuan = Math.Max(1, (int)Math.Ceiling((now.Date - dauTien.ngay_do.Date).TotalDays / 7.0));
                tienDoDto = new TienDoHoSoDto(
                    chiSo.can_nang_kg,
                    chenhLech,
                    Math.Max(1, lichSuChiSo.Count),
                    soTuan);
            }
        }

        var soBaiViet = baiVietRepository is null
            ? 0
            : await baiVietRepository.DLCountByTacGiaAsync(taiKhoanId, laChinhChu, cancellationToken);

        var banBeIds = await ketBanRepository.DLGetBanBeIdsAsync(taiKhoanId, cancellationToken);
        var dangTheoDoiIds = await theoDoiRepository.DLGetDangTheoDoiIdsAsync(taiKhoanId, cancellationToken);
        var nguoiTheoDoiIds = await theoDoiRepository.DLGetNguoiTheoDoiIdsAsync(taiKhoanId, cancellationToken);

        var tenKhuVuc = hoSo.khu_vuc_hoat_dong_id.HasValue
            ? await danhMucTraCuu.BLTimTenDayDuTheoIdAsync(hoSo.khu_vuc_hoat_dong_id.Value, cancellationToken)
            : null;

        var chungChiList = hoSoPt is null
            ? []
            : await hoSoRepository.DLGetChungChiByHoSoIdAsync(taiKhoanId, cancellationToken);

        return new HoSoCongKhaiDto(
            hoSo.tai_khoan_id,
            laChinhChu,
            hoSo.loai_nguoi_dung.ToString(),
            laPt ? nameof(LoaiNguoiDung.pt) : nameof(LoaiNguoiDung.hoc_vien),
            hoSo.ten_hien_thi,
            hoSo.ten_nguoi_dung,
            hoSo.gioi_thieu,
            await DocMaAsync(hoSo.khu_vuc_hoat_dong_id, cancellationToken),
            hoSo.anh_dai_dien_tep_tin_id,
            hoSo.anh_bia_tep_tin_id,
            hoSo.lien_ket,
            hoSoPt?.chuyen_mon,
            hoSoPt?.so_nam_kinh_nghiem,
            hoSoPt?.hinh_thuc_huan_luyen?.ToString(),
            (hoSoPt?.trang_thai_xac_minh ?? TrangThaiXacMinh.chua_xac_minh).ToString(),
            await DocMaAsync(hoSo.trinh_do_tap_id, cancellationToken),
            await DocMaAsync(hoSo.muc_tieu_tap_luyen_id, cancellationToken),
            hoSo.cong_khai_chi_so,
            chiSoDto,
            banBeIds.Count,
            dangTheoDoiIds.Count,
            nguoiTheoDoiIds.Count,
            tenKhuVuc,
            ToChungChiItems(chungChiList),
            soBaiViet,
            tienDoDto,
            laChinhChu ? hoSoPt?.ly_do_tu_choi : null);
    }

    /// <summary>
    /// Lưu hồ sơ và chỉ số cơ thể trong một transaction. Chỉ thêm dòng <c>chi_so_co_the</c> khi chiều cao hoặc cân nặng
    /// khác bản ghi mới nhất. Không gửi <c>ten_hien_thi</c>
    /// hoặc ảnh đại diện thì giữ giá trị đang có. Trạng thái xác minh giữ nguyên, trừ PT đang bị từ chối thì chuyển sang chờ duyệt lại.
    /// </summary>
    public async Task<HoSoDto> BLLuuHoSoAsync(HoSoLuuDto dto, CancellationToken cancellationToken)
    {
        await KiemTraDuLieuAsync(dto, cancellationToken);

        var now = timeProvider.GetUtcNow().UtcDateTime;
        var loaiNguoiDung = HoSoLuuValidator.DocLoaiNguoiDung(dto.loai_nguoi_dung)!.Value;
        var gioiTinh = HoSoLuuValidator.DocGioiTinh(dto.gioi_tinh);
        var tenHienThi = dto.ten_hien_thi?.Trim();
        var danhMuc = await KiemTraDanhMucAsync(dto, loaiNguoiDung, cancellationToken);

        var taiKhoanId = TaiKhoanIdHienTai();

        // AsNoTracking: entity trả về được sửa rồi ghi lại trong một lần ở DL.
        var hoSo = await hoSoRepository.DLFindByTaiKhoanIdAsync(taiKhoanId, cancellationToken);
        if (hoSo is null)
        {
            hoSo = new ho_so_nguoi_dung
            {
                tai_khoan_id = taiKhoanId,
                ten_hien_thi = tenHienThi
                    ?? await hoTenProvider.BLDocHoTenAsync(taiKhoanId, cancellationToken)
                    ?? currentUser.UserName
                    ?? string.Empty,

                // Bảng này khai báo bốn cột audit bằng tay (không kế thừa BaseAuditableEntity) nên tự gán.
                ngay_tao = now,
                nguoi_tao = currentUser.UserName,
            };
        }
        else
        {
            hoSo.ngay_chinh_sua = now;
            hoSo.nguoi_chinh_sua = currentUser.UserName;
            if (tenHienThi is not null)
            {
                hoSo.ten_hien_thi = tenHienThi;
            }
        }

        hoSo.loai_nguoi_dung = loaiNguoiDung;
        hoSo.ngay_sinh = dto.ngay_sinh;
        hoSo.gioi_tinh = gioiTinh;
        hoSo.trinh_do_tap_id = danhMuc.TrinhDoTapId;
        hoSo.muc_tieu_tap_luyen_id = danhMuc.MucTieuId;
        hoSo.khu_vuc_hoat_dong_id = danhMuc.KhuVucId;
        hoSo.gioi_thieu = ChuanHoaChuoi(dto.gioi_thieu);

        if (dto.ten_nguoi_dung is not null)
        {
            var usernameMoi = ChuanHoaChuoi(dto.ten_nguoi_dung)?.ToLowerInvariant();
            if (usernameMoi is not null
                && !string.Equals(hoSo.ten_nguoi_dung, usernameMoi, StringComparison.OrdinalIgnoreCase))
            {
                var trung = await hoSoRepository.DLFindByTenNguoiDungAsync(usernameMoi, cancellationToken);
                if (trung is not null && trung.tai_khoan_id != taiKhoanId)
                {
                    throw new ConflictException("Tên người dùng này đã được sử dụng.", BizErrorCodes.UsernameExists);
                }
            }

            hoSo.ten_nguoi_dung = usernameMoi;
        }

        if (dto.lien_ket is not null)
        {
            hoSo.lien_ket = ChuanHoaChuoi(dto.lien_ket);
        }

        if (dto.cong_khai_chi_so.HasValue)
        {
            hoSo.cong_khai_chi_so = dto.cong_khai_chi_so.Value;
        }

        if (HoSoLuuValidator.DocCheDoHienThi(dto.che_do_hien_thi) is { } cheDoHienThi)
        {
            hoSo.che_do_hien_thi = cheDoHienThi;
        }

        if (dto.cho_phep_ket_ban.HasValue)
        {
            hoSo.cho_phep_ket_ban = dto.cho_phep_ket_ban.Value;
        }

        if (dto.cho_phep_theo_doi.HasValue)
        {
            hoSo.cho_phep_theo_doi = dto.cho_phep_theo_doi.Value;
        }

        if (dto.anh_bia_tep_tin_id is { } anhBiaMoiId)
        {
            if (fileLienKet is not null)
            {
                await fileLienKet.BLGanAsync(
                    taiKhoanId,
                    [anhBiaMoiId],
                    nameof(LoaiDoiTuongTepTin.ho_so_nguoi_dung),
                    taiKhoanId,
                    ["post"],
                    cancellationToken);
            }
            hoSo.anh_bia_tep_tin_id = anhBiaMoiId;
        }

        var moiNhat = await chiSoRepository.DLFindMoiNhatAsync(taiKhoanId, cancellationToken);

        // Chỉ ghi chỉ số cơ thể khi có số đo (PT không gửi khối học viên thì bỏ qua) và số đo khác bản ghi mới nhất.
        chi_so_co_the? chiSoMoi = null;
        if (dto.chieu_cao_cm is { } chieuCaoGui && dto.can_nang_kg is { } canNangGui)
        {
            var chieuCao = Math.Round(chieuCaoGui, 1);
            var canNang = Math.Round(canNangGui, 2);
            if (moiNhat is null || moiNhat.chieu_cao_cm != chieuCao || moiNhat.can_nang_kg != canNang)
            {
                chiSoMoi = new chi_so_co_the
                {
                    hoc_vien_id = taiKhoanId,
                    nguoi_nhap_id = taiKhoanId,
                    ngay_do = now.Date,
                    chieu_cao_cm = chieuCao,
                    can_nang_kg = canNang,
                    ngay_tao = now,
                };
            }
        }

        // Chứng chỉ chỉ có ở khối PT: gửi file_id thì gắn tệp, không gửi hoặc đổi sang học viên thì gỡ chứng chỉ đang có.
        var laPt = loaiNguoiDung is LoaiNguoiDung.pt or LoaiNguoiDung.ca_hai;
        var chungChi = await chungChiLienKet.BLDatChungChiAsync(
            taiKhoanId, laPt ? dto.chung_chi_tep_tin_id : null, cancellationToken);

        // Phần PT chỉ tạo khi chọn pt hoặc ca_hai; đã có rồi thì cập nhật (đổi sang học viên thì các ô PT thành trống).
        var hoSoPt = await hoSoRepository.DLFindPtByTaiKhoanIdAsync(taiKhoanId, cancellationToken);
        if (hoSoPt is null && laPt)
        {
            hoSoPt = new ho_so_pt
            {
                ho_so_id = taiKhoanId,
                trang_thai_xac_minh = TrangThaiXacMinh.chua_xac_minh,
                ngay_tao = now,
                nguoi_tao = currentUser.UserName,
            };
        }
        else if (hoSoPt is not null)
        {
            hoSoPt.ngay_chinh_sua = now;
            hoSoPt.nguoi_chinh_sua = currentUser.UserName;
        }

        if (hoSoPt is not null)
        {
            hoSoPt.chuyen_mon = dto.chuyen_mon is null ? null : HoSoLuuValidator.ChuanHoaChuyenMon(dto.chuyen_mon);
            hoSoPt.so_nam_kinh_nghiem = dto.so_nam_kinh_nghiem;
            if (laPt && hoSoPt.trang_thai_xac_minh == TrangThaiXacMinh.tu_choi)
            {
                // Lưu lại hồ sơ sau khi bị từ chối nghĩa là gửi duyệt lần nữa.
                hoSoPt.trang_thai_xac_minh = TrangThaiXacMinh.dang_xem_xet;
                hoSoPt.ly_do_tu_choi = null;
            }

            if (HoSoLuuValidator.DocHinhThucHuanLuyen(dto.hinh_thuc_huan_luyen) is { } hinhThuc)
            {
                hoSoPt.hinh_thuc_huan_luyen = hinhThuc;
            }
        }

        var chungChiMoiList = laPt && dto.chung_chi_thanh_tich is not null
            ? TaoDanhSachChungChi(taiKhoanId, dto.chung_chi_thanh_tich, now)
            : null;

        if (fileLienKet is not null && chungChiMoiList is { Count: > 0 })
        {
            var tepIds = chungChiMoiList
                .Select(c => c.tep_tin_id)
                .Distinct()
                .ToList();
            if (tepIds.Count > 0)
            {
                await fileLienKet.BLGanAsync(
                    taiKhoanId,
                    tepIds,
                    nameof(LoaiDoiTuongTepTin.ho_so_nguoi_dung),
                    taiKhoanId,
                    ["post"],
                    cancellationToken);
            }
        }

        if (dto.anh_dai_dien_tep_tin_id is { } anhMoiId)
        {
            await anhDaiDienLienKet.BLGanAnhDaiDienAsync(taiKhoanId, anhMoiId, cancellationToken);
            hoSo.anh_dai_dien_tep_tin_id = anhMoiId;
        }

        await hoSoRepository.DLUpsertAsync(
            hoSo,
            hoSoPt,
            TaoDongChungChi(taiKhoanId, chungChi, now),
            chiSoMoi,
            cancellationToken,
            chungChiMoiList);

        // Xóa ảnh cũ sau khi hồ sơ đã trỏ sang ảnh mới, để lưu lỗi giữa chừng không làm mất ảnh đang hiện.
        if (dto.anh_dai_dien_tep_tin_id is { } anhGiuLaiId)
        {
            await anhDaiDienLienKet.BLGoAnhCuAsync(taiKhoanId, anhGiuLaiId, cancellationToken);
        }

        var chungChiHienTai = chungChiMoiList is not null
            ? ToChungChiItems(chungChiMoiList)
            : hoSoPt is null
                ? []
                : ToChungChiItems(await hoSoRepository.DLGetChungChiByHoSoIdAsync(taiKhoanId, cancellationToken));

        return await ToDtoAsync(hoSo, hoSoPt, chiSoMoi ?? moiNhat, chungChi, chungChiHienTai, cancellationToken);
    }

    /// <summary>
    /// Dòng <c>chung_chi_pt</c> cho tệp đang gắn. API mới chỉ nhận một tệp, chưa nhận tên, đơn vị cấp và năm, nên tên tạm
    /// lấy tên tệp.
    /// </summary>
    private chung_chi_pt? TaoDongChungChi(Guid taiKhoanId, ChungChiPtDto? chungChi, DateTime now)
    {
        if (chungChi is null)
        {
            return null;
        }

        var dong = new chung_chi_pt
        {
            ho_so_id = taiKhoanId,
            tep_tin_id = chungChi.FileId,
            ten = chungChi.TenTep.Length > TenChungChiToiDa ? chungChi.TenTep[..TenChungChiToiDa] : chungChi.TenTep,
        };
        dong.MarkCreated(currentUser.UserName, now);
        return dong;
    }

    private Guid TaiKhoanIdHienTai() => currentUser.UserId ?? throw new UnauthorizedException();

    /// <summary>
    /// Chạy <see cref="HoSoLuuValidator"/>. Lỗi dùng sai vai trò mang mã <see cref="BizErrorCodes.RoleInvalid"/>, các lỗi
    /// khác là <c>VALIDATION_FAILED</c>.
    /// </summary>
    private async Task KiemTraDuLieuAsync(HoSoLuuDto dto, CancellationToken cancellationToken)
    {
        var result = await validator.ValidateAsync(dto, cancellationToken);
        if (result.IsValid)
        {
            return;
        }

        var errors = result.Errors
            .GroupBy(error => error.PropertyName)
            .ToDictionary(group => group.Key, group => group.Select(error => error.ErrorMessage).ToArray());
        throw result.Errors.Any(error => error.ErrorCode == BizErrorCodes.RoleInvalid)
            ? new ValidationFailedException(errors, code: BizErrorCodes.RoleInvalid)
            : new ValidationFailedException(errors);
    }

    /// <summary>
    /// Mã danh mục phải tồn tại và đang dùng; dữ liệu đã qua <see cref="HoSoLuuValidator"/> nên chỉ còn tra DB.
    /// Trả ID của các mục mà hồ sơ lưu bằng khóa ngoại.
    /// </summary>
    private async Task<DanhMucHoSo> KiemTraDanhMucAsync(HoSoLuuDto dto, LoaiNguoiDung loaiNguoiDung, CancellationToken cancellationToken)
    {
        var khuVucId = await KiemTraMaTuyChonAsync(
            dto.khu_vuc_hoat_dong, KhuVuc, nameof(HoSoLuuDto.khu_vuc_hoat_dong), "khu vực", cancellationToken);
        var mucTieuId = await KiemTraMaTuyChonAsync(
            dto.muc_tieu_tap_luyen, MucTieuTapLuyen, nameof(HoSoLuuDto.muc_tieu_tap_luyen), "mục tiêu tập luyện", cancellationToken);
        var trinhDoTapId = await KiemTraMaTuyChonAsync(dto.trinh_do_tap, TrinhDoTap, nameof(HoSoLuuDto.trinh_do_tap), "trình độ tập", cancellationToken);

        if (loaiNguoiDung is LoaiNguoiDung.pt or LoaiNguoiDung.ca_hai)
        {
            foreach (var ma in HoSoLuuValidator.ChuanHoaChuyenMon(dto.chuyen_mon))
            {
                if (!await danhMucTraCuu.BLKiemTraDangDungAsync(ChuyenMonPt, ma, cancellationToken))
                {
                    throw MaKhongHopLe(nameof(HoSoLuuDto.chuyen_mon), "chuyên môn PT");
                }
            }
        }

        return new DanhMucHoSo(khuVucId, mucTieuId, trinhDoTapId);
    }

    /// <summary>Bỏ trống thì qua (khối bắt buộc đã được validator kiểm tra), có giá trị thì phải là mã đang dùng.</summary>
    private async Task<Guid?> KiemTraMaTuyChonAsync(
        string? ma, string maDinhDanh, string field, string tenLoai, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(ma))
        {
            return null;
        }

        return await danhMucTraCuu.BLTimIdDangDungAsync(maDinhDanh, ma.Trim(), cancellationToken)
            ?? throw MaKhongHopLe(field, tenLoai);
    }

    private static ValidationFailedException MaKhongHopLe(string field, string tenLoai) =>
        new(field, $"Mã {tenLoai} không hợp lệ.", BizErrorCodes.CategoryInvalid);

    private async Task<string?> DocMaAsync(Guid? id, CancellationToken cancellationToken) =>
        id is { } giaTri ? await danhMucTraCuu.BLTimMaTheoIdAsync(giaTri, cancellationToken) : null;

    private static string? ChuanHoaChuoi(string? giaTri) =>
        string.IsNullOrWhiteSpace(giaTri) ? null : giaTri.Trim();

    private List<chung_chi_pt> TaoDanhSachChungChi(
        Guid taiKhoanId, IReadOnlyList<ChungChiThanhTichItem> items, DateTime now)
    {
        var list = new List<chung_chi_pt>();
        for (var i = 0; i < items.Count; i++)
        {
            var item = items[i];
            if (item.tep_tin_id is not { } tepTinId || tepTinId == Guid.Empty)
            {
                continue;
            }

            var ten = string.IsNullOrWhiteSpace(item.ten) ? "Chứng chỉ" : item.ten.Trim();
            if (ten.Length > TenChungChiToiDa) ten = ten[..TenChungChiToiDa];
            var donViCap = ChuanHoaChuoi(item.noi_cap);
            if (donViCap?.Length > TenChungChiToiDa) donViCap = donViCap[..TenChungChiToiDa];
            short? namCap = short.TryParse(item.nam?.Trim(), out var nam) ? nam : null;

            var dong = new chung_chi_pt
            {
                ho_so_id = taiKhoanId,
                tep_tin_id = tepTinId,
                ten = ten,
                don_vi_cap = donViCap,
                nam_cap = namCap,
                thu_tu = i,
            };
            dong.MarkCreated(currentUser.UserName, now);
            list.Add(dong);
        }
        return list;
    }

    private static IReadOnlyList<ChungChiThanhTichItem> ToChungChiItems(IReadOnlyList<chung_chi_pt> rows) =>
        rows.Select(c => new ChungChiThanhTichItem(
                c.Id.ToString(),
                c.ten,
                c.don_vi_cap ?? string.Empty,
                c.nam_cap?.ToString(),
                c.tep_tin_id))
            .ToList();

    /// <summary>API vẫn nhận và trả mã danh mục, còn database lưu ID.</summary>
    private async Task<HoSoDto> ToDtoAsync(
        ho_so_nguoi_dung hoSo,
        ho_so_pt? hoSoPt,
        chi_so_co_the? chiSo,
        ChungChiPtDto? chungChi,
        IReadOnlyList<ChungChiThanhTichItem> chungChiThanhTich,
        CancellationToken cancellationToken) =>
        new(
            hoSo.loai_nguoi_dung.ToString(),
            hoSo.ten_hien_thi,
            hoSo.ngay_sinh,
            hoSo.gioi_tinh?.ToString(),
            await DocMaAsync(hoSo.trinh_do_tap_id, cancellationToken),
            await DocMaAsync(hoSo.muc_tieu_tap_luyen_id, cancellationToken),
            await DocMaAsync(hoSo.khu_vuc_hoat_dong_id, cancellationToken),
            hoSoPt?.chuyen_mon,
            hoSoPt?.so_nam_kinh_nghiem,
            hoSo.gioi_thieu,
            (hoSoPt?.trang_thai_xac_minh ?? TrangThaiXacMinh.chua_xac_minh).ToString(),
            chiSo is null ? null : new ChiSoCoTheDto(chiSo.ngay_do, chiSo.chieu_cao_cm, chiSo.can_nang_kg),
            chungChi,
            hoSo.ten_nguoi_dung,
            hoSoPt?.hinh_thuc_huan_luyen?.ToString(),
            hoSo.anh_dai_dien_tep_tin_id,
            hoSo.anh_bia_tep_tin_id,
            hoSo.lien_ket,
            hoSo.cong_khai_chi_so,
            hoSo.che_do_hien_thi.ToString(),
            hoSo.cho_phep_ket_ban,
            hoSo.cho_phep_theo_doi,
            chungChiThanhTich,
            hoSo.khu_vuc_hoat_dong_id is { } kvId
                ? await danhMucTraCuu.BLTimMaCapTrenTheoIdAsync(kvId, cancellationToken)
                : null,
            hoSoPt?.ly_do_tu_choi);
}
