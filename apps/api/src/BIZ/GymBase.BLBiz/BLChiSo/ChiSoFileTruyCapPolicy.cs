using GymBase.BLBiz.BLTruyCap;
using GymBase.DLBiz.Contract.DLChiSoCoThe;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BLChiSo;

/// <summary>Ai được xem ảnh cơ thể và ảnh cân nặng: xem <see cref="TruyCapService.BLDuocXemAnhCoThe"/>.</summary>
public sealed class ChiSoFileTruyCapPolicy(
    IChiSoCoTheRepository chiSos, ILoTrinhRepository loTrinhs, TruyCapService truyCap) : IFileTruyCapPolicy
{
    public string LoaiDoiTuong => nameof(LoaiDoiTuongTepTin.chi_so_co_the);

    public async Task<IReadOnlySet<Guid>> BLKiemTruyCapAsync(
        Guid nguoiXemId, IReadOnlyCollection<TepTinTruyCap> cacTep, CancellationToken ct = default)
    {
        var ids = cacTep.Select(t => t.DoiTuongId).OfType<Guid>().Distinct().ToList();
        var cacChiSo = await chiSos.DLFindByIdsAsync(ids, ct);
        var xemDuoc = new HashSet<Guid>();
        foreach (var cuaHocVien in cacChiSo.GroupBy(c => c.hoc_vien_id))
        {
            var loTrinhCua = (await loTrinhs.DLFindThanhVienByHocVienAsync(cuaHocVien.Key, ct))
                .ToDictionary(t => t.Id, t => t.lo_trinh_id);
            var cacLoTrinh = (await loTrinhs.DLFindByIdsAsync(loTrinhCua.Values.ToList(), ct)).ToDictionary(l => l.Id);
            xemDuoc.UnionWith(cuaHocVien
                .Where(c => truyCap.BLDuocXemAnhCoThe(
                    c.lo_trinh_thanh_vien_id is { } thanhVienId ? cacLoTrinh[loTrinhCua[thanhVienId]] : null,
                    c,
                    nguoiXemId))
                .Select(c => c.Id));
        }

        return cacTep
            .Where(t => t.DoiTuongId is { } id && xemDuoc.Contains(id))
            .Select(t => t.Id)
            .ToHashSet();
    }
}
