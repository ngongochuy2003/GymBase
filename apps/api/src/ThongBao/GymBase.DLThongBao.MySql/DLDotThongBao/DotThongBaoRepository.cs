using GymBase.DLThongBao.Contract;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLThongBao.MySql;

public sealed class DotThongBaoRepository(AppDbContext db) : BaseRepository<dot_thong_bao>(db), IDotThongBaoRepository
{
    public Task<dot_thong_bao?> DLFindChuaXongAsync(CancellationToken ct = default) =>
        Set.AsNoTracking()
            .Where(d => d.trang_thai != TrangThaiDotThongBao.hoan_tat)
            .OrderBy(d => d.ngay_tao)
            .FirstOrDefaultAsync(ct);

    public async Task<IReadOnlyList<Guid>> DLLocTheoNhomAsync(
        IReadOnlyCollection<Guid> taiKhoanIds, NhomNhanThongBao nhom, CancellationToken ct = default)
    {
        if (nhom == NhomNhanThongBao.tat_ca)
        {
            return taiKhoanIds.ToList();
        }

        var vaiTro = nhom == NhomNhanThongBao.pt ? LoaiNguoiDung.pt : LoaiNguoiDung.hoc_vien;
        return await Db.Set<ho_so_nguoi_dung>()
            .Where(h => taiKhoanIds.Contains(h.tai_khoan_id)
                && (h.loai_nguoi_dung == vaiTro || h.loai_nguoi_dung == LoaiNguoiDung.ca_hai))
            .Select(h => h.tai_khoan_id)
            .ToListAsync(ct);
    }

    public async Task<IReadOnlySet<Guid>> DLFindDaTatAsync(
        IReadOnlyCollection<Guid> taiKhoanIds, LoaiThongBao loai, CancellationToken ct = default) =>
        await Db.Set<cai_dat_thong_bao>()
            .Where(c => taiKhoanIds.Contains(c.tai_khoan_id) && c.loai_thong_bao == loai && !c.bat)
            .Select(c => c.tai_khoan_id)
            .ToHashSetAsync(ct);

    public async Task<int> DLThemThongBaoAsync(IReadOnlyList<thong_bao> dongs, string maChongTrung, CancellationToken ct = default)
    {
        var ids = dongs.Select(d => d.tai_khoan_id).ToList();
        var daCo = await Db.Set<thong_bao>()
            .Where(t => ids.Contains(t.tai_khoan_id) && t.ma_chong_trung == maChongTrung)
            .Select(t => t.tai_khoan_id)
            .ToHashSetAsync(ct);
        var moi = dongs.Where(d => !daCo.Contains(d.tai_khoan_id)).ToList();
        Db.Set<thong_bao>().AddRange(moi);
        await Db.SaveChangesAsync(ct);
        Db.ChangeTracker.Clear();
        return moi.Count;
    }

    public async Task<bool> DLGhiTienDoAsync(
        dot_thong_bao daThay, Guid? conTroMoi, int themNguoiNhan, DateTime? hoanTatLuc, CancellationToken ct = default)
    {
        var id = daThay.Id;
        var conTroCu = daThay.con_tro;
        var trangThai = hoanTatLuc is null ? TrangThaiDotThongBao.dang_gui : TrangThaiDotThongBao.hoan_tat;
        var capNhat = await Set
            .Where(d => d.Id == id && d.con_tro == conTroCu && d.trang_thai != TrangThaiDotThongBao.hoan_tat)
            .ExecuteUpdateAsync(
                s => s.SetProperty(d => d.con_tro, conTroMoi)
                    .SetProperty(d => d.so_nguoi_nhan, d => d.so_nguoi_nhan + themNguoiNhan)
                    .SetProperty(d => d.trang_thai, trangThai)
                    .SetProperty(d => d.ngay_hoan_tat, hoanTatLuc),
                ct);
        return capNhat == 1;
    }
}
