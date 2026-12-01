using GymBase.BLBiz.BLTruyCap;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLNhatKyHoatDong;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BLCheckIn;

/// <summary>Ai được xem ảnh check-in: người gửi và người quản lý lộ trình của check-in đó, kể cả sau khi đóng.</summary>
public sealed class CheckInFileTruyCapPolicy(
    INhatKyHoatDongRepository nhatKys, ILoTrinhRepository loTrinhs, TruyCapService truyCap) : IFileTruyCapPolicy
{
    public string LoaiDoiTuong => nameof(LoaiDoiTuongTepTin.nhat_ky_hoat_dong);

    public async Task<IReadOnlySet<Guid>> BLKiemTruyCapAsync(
        Guid nguoiXemId, IReadOnlyCollection<TepTinTruyCap> cacTep, CancellationToken ct = default)
    {
        var ids = cacTep.Select(t => t.DoiTuongId).OfType<Guid>().Distinct().ToList();
        var cacNhatKy = await nhatKys.DLFindByIdsAsync(ids, ct);
        var xemDuoc = new HashSet<Guid>();
        foreach (var cuaHocVien in cacNhatKy.GroupBy(n => n.hoc_vien_id))
        {
            var loTrinhCua = (await loTrinhs.DLFindThanhVienByHocVienAsync(cuaHocVien.Key, ct))
                .ToDictionary(t => t.Id, t => t.lo_trinh_id);
            var cacLoTrinh = (await loTrinhs.DLFindByIdsAsync(loTrinhCua.Values.ToList(), ct)).ToDictionary(l => l.Id);
            xemDuoc.UnionWith(cuaHocVien
                .Where(n => n.lo_trinh_thanh_vien_id is { } thanhVienId
                    && truyCap.BLDuocDocDuLieu(cacLoTrinh[loTrinhCua[thanhVienId]], n.hoc_vien_id, nguoiXemId))
                .Select(n => n.Id));
        }

        return cacTep
            .Where(t => t.DoiTuongId is { } id && xemDuoc.Contains(id))
            .Select(t => t.Id)
            .ToHashSet();
    }
}
