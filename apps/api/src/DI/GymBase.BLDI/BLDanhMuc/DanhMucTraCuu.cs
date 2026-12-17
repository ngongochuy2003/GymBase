using GymBase.DLDI.Contract.DLDanhMuc;
using GymBase.ModuleContracts.DanhMuc;

namespace GymBase.BLDI.BLDanhMuc;

/// <summary>Hiện thực <see cref="IDanhMucTraCuu"/> cho nhóm khác kiểm tra mã danh mục.</summary>
public sealed class DanhMucTraCuu(IDanhMucRepository danhMucRepository) : IDanhMucTraCuu
{
    public Task<bool> BLKiemTraDangDungAsync(string maDinhDanh, string ma, CancellationToken cancellationToken) =>
        danhMucRepository.DLExistsByMaAsync(maDinhDanh, ma, cancellationToken);

    public Task<Guid?> BLTimIdDangDungAsync(string maDinhDanh, string ma, CancellationToken cancellationToken) =>
        danhMucRepository.DLFindIdByMaAsync(maDinhDanh, ma, cancellationToken);

    public async Task<string?> BLTimMaTheoIdAsync(Guid id, CancellationToken cancellationToken) =>
        (await danhMucRepository.DLGetByIdAsync(id, cancellationToken))?.ma;

    public Task<IReadOnlyList<Guid>> BLLayIdVaConDangDungAsync(
        string maDinhDanh,
        string ma,
        CancellationToken cancellationToken) =>
        danhMucRepository.DLGetIdVaConDangDungAsync(maDinhDanh, ma, cancellationToken);

    public async Task<string?> BLTimTenDayDuTheoIdAsync(Guid id, CancellationToken cancellationToken)
    {
        var muc = await danhMucRepository.DLGetByIdAsync(id, cancellationToken);
        if (muc is null)
        {
            return null;
        }

        if (muc.danh_muc_cap_tren_id is { } chaId)
        {
            var cha = await danhMucRepository.DLGetByIdAsync(chaId, cancellationToken);
            if (cha is not null)
            {
                return $"{cha.ten} · {muc.ten}";
            }
        }

        return muc.ten;
    }

    public async Task<string?> BLTimMaCapTrenTheoIdAsync(Guid id, CancellationToken cancellationToken)
    {
        var muc = await danhMucRepository.DLGetByIdAsync(id, cancellationToken);
        if (muc?.danh_muc_cap_tren_id is not { } chaId)
        {
            return null;
        }

        return (await danhMucRepository.DLGetByIdAsync(chaId, cancellationToken))?.ma;
    }
}
