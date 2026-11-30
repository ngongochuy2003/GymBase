using GymBase.BLBiz.BLTruyCap;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>
/// Ai được xem ảnh món ăn, ảnh bài tập của lộ trình: người quản lý và thành viên đang được mời, đang tham gia hoặc đã kết
/// thúc cùng lộ trình.
/// </summary>
public sealed class LoTrinhFileTruyCapPolicy(ILoTrinhRepository loTrinhs, TruyCapService truyCap) : IFileTruyCapPolicy
{
    public string LoaiDoiTuong => nameof(LoaiDoiTuongTepTin.lo_trinh);

    public async Task<IReadOnlySet<Guid>> BLKiemTruyCapAsync(
        Guid nguoiXemId, IReadOnlyCollection<TepTinTruyCap> cacTep, CancellationToken ct = default)
    {
        var ids = cacTep.Select(t => t.DoiTuongId).OfType<Guid>().Distinct().ToList();
        var xemDuoc = (await loTrinhs.DLFindThanhVienAsync(ids, ct))
            .Where(t => t.hoc_vien_id == nguoiXemId && LoTrinhService.ConTrongLoTrinh(t))
            .Select(t => t.lo_trinh_id)
            .ToHashSet();
        foreach (var id in ids)
        {
            if (await loTrinhs.DLGetByIdAsync(id, ct) is { } loTrinh && truyCap.BLLaNguoiQuanLy(loTrinh, nguoiXemId))
            {
                xemDuoc.Add(id);
            }
        }

        return cacTep
            .Where(t => t.DoiTuongId is { } id && xemDuoc.Contains(id))
            .Select(t => t.Id)
            .ToHashSet();
    }
}
