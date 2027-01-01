using System.Text.Json;
using GymBase.Base.Exceptions;
using GymBase.BLBiz.BLNguoiDung;
using GymBase.DLBiz.Contract.DLBaiVietQuanTri;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLBaoCao;

/// <summary>Bổ sung nội dung bị báo cáo và tên những người liên quan, để Admin xử lý mà không phải tra Id.</summary>
public sealed class BaoCaoDoiTuongService(IBaiVietQuanTriRepository noiDungs, NguoiDungNganService nguoiDungs)
{
    /// <summary>
    /// Chặn báo cáo đối tượng không tồn tại, không xem được hoặc của chính mình, rồi trả bản chụp nội dung lúc này.
    /// Null với tài khoản chưa lập hồ sơ (không có chữ để chụp).
    /// </summary>
    public async Task<string?> BLKiemTraVaChupAsync(
        Guid nguoiBaoCaoId, LoaiDoiTuongBaoCao loai, Guid doiTuongId, CancellationToken cancellationToken)
    {
        var noiDung = (await noiDungs.DLFindNoiDungBiBaoCaoAsync(loai, [doiTuongId], cancellationToken)).FirstOrDefault();
        if (noiDung is null
            && !(loai == LoaiDoiTuongBaoCao.tai_khoan
                && (await nguoiDungs.BLLayAsync([doiTuongId], cancellationToken)).ContainsKey(doiTuongId)))
        {
            throw KhongCon();
        }

        if (noiDung?.ChuSoHuuId == nguoiBaoCaoId)
        {
            throw new BusinessRuleException("Bạn không thể tự báo cáo nội dung của mình.", "REPORT_SELF_NOT_ALLOWED");
        }

        // Cùng một câu với nội dung không tồn tại, để không lộ là Id có thật.
        if (!await noiDungs.DLExistsNoiDungCoTheThayAsync(loai, doiTuongId, nguoiBaoCaoId, cancellationToken))
        {
            throw KhongCon();
        }

        return noiDung is null
            ? null
            : JsonSerializer.Serialize(new BanChupNoiDungDto(noiDung.ChuSoHuuId, noiDung.NoiDung, noiDung.TepTinIds));
    }

    private static NotFoundException KhongCon() => new("Nội dung bạn muốn báo cáo không còn tồn tại.");

    /// <summary>Người đăng, người gửi hoặc tài khoản bị báo cáo đang bị khóa hay không.</summary>
    public async Task<bool> BLDangBiKhoaAsync(bao_cao_vi_pham baoCao, CancellationToken cancellationToken)
    {
        var noiDung = (await noiDungs.DLFindNoiDungBiBaoCaoAsync(
            baoCao.loai_doi_tuong, [baoCao.doi_tuong_id], cancellationToken)).FirstOrDefault();
        var id = baoCao.loai_doi_tuong == LoaiDoiTuongBaoCao.tai_khoan
            ? baoCao.doi_tuong_id
            : noiDung?.ChuSoHuuId ?? DocBanChup(baoCao)?.chu_so_huu_id;
        if (id is not { } chuSoHuuId)
        {
            return false;
        }

        var nguois = await nguoiDungs.BLLayAsync([chuSoHuuId], cancellationToken);
        return nguois.GetValueOrDefault(chuSoHuuId) is { dang_hoat_dong: false };
    }

    private static BanChupNoiDungDto? DocBanChup(bao_cao_vi_pham b) =>
        b.ban_chup is null ? null : JsonSerializer.Deserialize<BanChupNoiDungDto>(b.ban_chup);

    public async Task<IReadOnlyList<BaoCaoQuanTriDto>> BLBoSungAsync(
        IReadOnlyList<bao_cao_vi_pham> baoCaos, CancellationToken cancellationToken)
    {
        var theoDoiTuong = new Dictionary<(LoaiDoiTuongBaoCao, Guid), NoiDungBiBaoCao>();
        foreach (var nhom in baoCaos.GroupBy(b => b.loai_doi_tuong))
        {
            var ids = nhom.Select(b => b.doi_tuong_id).Distinct().ToList();
            foreach (var noiDung in await noiDungs.DLFindNoiDungBiBaoCaoAsync(nhom.Key, ids, cancellationToken))
            {
                theoDoiTuong[(nhom.Key, noiDung.Id)] = noiDung;
            }
        }

        var nguois = await nguoiDungs.BLLayAsync(
            baoCaos.SelectMany(b => new Guid?[] { b.nguoi_bao_cao_id, b.nguoi_xu_ly_id, ChuSoHuu(b, theoDoiTuong) }), cancellationToken);

        return baoCaos.Select(b =>
        {
            var noiDung = theoDoiTuong.GetValueOrDefault((b.loai_doi_tuong, b.doi_tuong_id));
            var chuSoHuu = ChuSoHuu(b, theoDoiTuong) is { } id ? nguois.GetValueOrDefault(id) : null;
            return new BaoCaoQuanTriDto(
                b.Id, b.loai_doi_tuong.ToString(), b.doi_tuong_id, b.ly_do.ToString(), b.mo_ta, b.trang_thai.ToString(),
                b.muc_do_nghiem_trong, b.ghi_chu_xu_ly, b.ngay_tao, b.ngay_xu_ly,
                nguois.GetValueOrDefault(b.nguoi_bao_cao_id),
                b.nguoi_xu_ly_id is { } xuLy ? nguois.GetValueOrDefault(xuLy) : null,
                new DoiTuongBiBaoCaoDto(
                    noiDung is not null || (b.loai_doi_tuong == LoaiDoiTuongBaoCao.tai_khoan && chuSoHuu is not null),
                    noiDung?.DangHien ?? false,
                    noiDung?.NoiDung,
                    chuSoHuu,
                    noiDung?.BaiVietId,
                    noiDung?.TepTinIds ?? []),
                DocBanChup(b),
                b.bien_phap?.ToString());
        }).ToList();
    }

    /// <summary>Tài khoản chưa lập hồ sơ vẫn bị báo cáo được, nên lấy thẳng Id đối tượng.</summary>
    private static Guid? ChuSoHuu(bao_cao_vi_pham b, Dictionary<(LoaiDoiTuongBaoCao, Guid), NoiDungBiBaoCao> theoDoiTuong) =>
        b.loai_doi_tuong == LoaiDoiTuongBaoCao.tai_khoan
            ? b.doi_tuong_id
            : theoDoiTuong.GetValueOrDefault((b.loai_doi_tuong, b.doi_tuong_id))?.ChuSoHuuId ?? DocBanChup(b)?.chu_so_huu_id;
}
