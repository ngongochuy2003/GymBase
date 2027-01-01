using GymBase.DLBiz.Contract;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BaiViet;

/// <summary>
/// Ai được xem ảnh/video đính kèm bài viết: giống quyền xem bài viết (<see cref="IBaiVietRepository.DLFindViewableIdsAsync"/>).
/// Tác giả luôn xem được, kể cả bài nháp hoặc đã ẩn.
/// </summary>
public sealed class BaiVietFileTruyCapPolicy(IBaiVietRepository baiViets) : IFileTruyCapPolicy
{
    public string LoaiDoiTuong => nameof(LoaiDoiTuongTepTin.bai_viet);

    public async Task<IReadOnlySet<Guid>> BLKiemTruyCapAsync(
        Guid nguoiXemId, IReadOnlyCollection<TepTinTruyCap> cacTep, CancellationToken ct = default)
    {
        var idBaiViet = cacTep.Where(t => t.DoiTuongId.HasValue).Select(t => t.DoiTuongId!.Value).Distinct().ToList();
        var cacBai = await baiViets.DLFindByIdsAsync(idBaiViet, ct);

        var xemDuoc = cacBai.Where(b => b.tac_gia_id == nguoiXemId).Select(b => b.Id).ToHashSet();
        xemDuoc.UnionWith(await baiViets.DLFindViewableIdsAsync(nguoiXemId, idBaiViet, ct));

        return cacTep
            .Where(t => t.DoiTuongId is { } id && xemDuoc.Contains(id))
            .Select(t => t.Id)
            .ToHashSet();
    }
}
