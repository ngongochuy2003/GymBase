using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BLNhanTin;

/// <summary>
/// Ai được xem tệp đính kèm tin nhắn: người đang ở trong cuộc trò chuyện; Nhóm chat chỉ từ lúc vào. Tin đã thu hồi thì không.
/// Người gửi là chủ tệp nên luôn xem được (<see cref="IFileTruyCapPolicy"/>).
/// </summary>
public sealed class TinNhanFileTruyCapPolicy(
    ITinNhanRepository tinNhans, ICuocTroChuyenRepository cuocTroChuyens) : IFileTruyCapPolicy
{
    public string LoaiDoiTuong => nameof(LoaiDoiTuongTepTin.tin_nhan);

    public async Task<IReadOnlySet<Guid>> BLKiemTruyCapAsync(
        Guid nguoiXemId, IReadOnlyCollection<TepTinTruyCap> cacTep, CancellationToken ct = default)
    {
        var ids = cacTep.Select(t => t.DoiTuongId).OfType<Guid>().Distinct().ToList();
        var cacTin = (await tinNhans.DLFindByIdsAsync(ids, ct)).Where(t => t.ngay_xoa is null);
        var xemDuoc = new HashSet<Guid>();
        foreach (var trongHoiThoai in cacTin.GroupBy(t => t.cuoc_tro_chuyen_id))
        {
            var thanhVien = await cuocTroChuyens.DLFindThanhVienAsync(trongHoiThoai.Key, nguoiXemId, ct);
            if (thanhVien is not null)
            {
                xemDuoc.UnionWith(trongHoiThoai.Where(t => t.thu_tu > thanhVien.thu_tu_vao).Select(t => t.Id));
            }
        }

        return cacTep
            .Where(t => t.DoiTuongId is { } id && xemDuoc.Contains(id))
            .Select(t => t.Id)
            .ToHashSet();
    }
}
