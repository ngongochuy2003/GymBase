using GymBase.BLBiz.BLNguoiDung;
using GymBase.DLBiz.Contract.DLBaiVietQuanTri;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.BLBiz.BLBaoCao;

/// <summary>Bổ sung nội dung bị báo cáo và tên những người liên quan, để Admin xử lý mà không phải tra Id.</summary>
public sealed class BaoCaoDoiTuongService(IBaiVietQuanTriRepository noiDungs, NguoiDungNganService nguoiDungs)
{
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
                    noiDung is not null || chuSoHuu is not null,
                    noiDung?.DangHien ?? false,
                    noiDung?.NoiDung,
                    chuSoHuu,
                    noiDung?.BaiVietId,
                    noiDung?.TepTinIds ?? []));
        }).ToList();
    }

    /// <summary>Tài khoản chưa lập hồ sơ vẫn bị báo cáo được, nên lấy thẳng Id đối tượng.</summary>
    private static Guid? ChuSoHuu(bao_cao_vi_pham b, Dictionary<(LoaiDoiTuongBaoCao, Guid), NoiDungBiBaoCao> theoDoiTuong) =>
        b.loai_doi_tuong == LoaiDoiTuongBaoCao.tai_khoan
            ? b.doi_tuong_id
            : theoDoiTuong.GetValueOrDefault((b.loai_doi_tuong, b.doi_tuong_id))?.ChuSoHuuId;
}
