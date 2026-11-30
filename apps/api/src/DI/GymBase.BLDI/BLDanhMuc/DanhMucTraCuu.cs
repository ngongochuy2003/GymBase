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
}
