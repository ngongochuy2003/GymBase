using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.Entities.Biz;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLHoSoNguoiDung;

/// <summary>Truy cập bảng <c>ho_so_nguoi_dung</c> (khóa chính <c>tai_khoan_id</c>).</summary>
public sealed class HoSoNguoiDungRepository(AppDbContext db) : IHoSoNguoiDungRepository
{
    public Task<ho_so_nguoi_dung?> DLFindByTaiKhoanIdAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        db.Set<ho_so_nguoi_dung>()
            .AsNoTracking()
            .FirstOrDefaultAsync(h => h.tai_khoan_id == taiKhoanId, cancellationToken);

    public Task<ho_so_nguoi_dung?> DLFindByTenNguoiDungAsync(string tenNguoiDung, CancellationToken cancellationToken)
    {
        var chuanHoa = tenNguoiDung.Trim().ToLowerInvariant();
        return db.Set<ho_so_nguoi_dung>()
            .AsNoTracking()
            .FirstOrDefaultAsync(
                h => h.ten_nguoi_dung != null && h.ten_nguoi_dung.ToLower() == chuanHoa,
                cancellationToken);
    }

    public async Task<IReadOnlyList<ho_so_nguoi_dung>> DLGetByTaiKhoanIdsAsync(
        IReadOnlyCollection<Guid> taiKhoanIds,
        CancellationToken cancellationToken)
    {
        if (taiKhoanIds.Count == 0)
        {
            return [];
        }

        return await db.Set<ho_so_nguoi_dung>()
            .AsNoTracking()
            .Where(h => taiKhoanIds.Contains(h.tai_khoan_id))
            .ToListAsync(cancellationToken);
    }

    public async Task<(IReadOnlyList<(ho_so_nguoi_dung HoSo, ho_so_pt Pt)> Items, int Total)> DLTimPtAsync(
        IReadOnlyCollection<Guid>? khuVucIds,
        string? kinhNghiem,
        string? chuyenMon,
        IReadOnlyCollection<Guid> loaiTruIds,
        int page,
        int pageSize,
        CancellationToken cancellationToken)
    {
        var query = from h in db.Set<ho_so_nguoi_dung>().AsNoTracking()
                    join p in db.Set<ho_so_pt>().AsNoTracking() on h.tai_khoan_id equals p.ho_so_id
                    where (h.loai_nguoi_dung == Entities.Biz.Enums.LoaiNguoiDung.pt
                           || h.loai_nguoi_dung == Entities.Biz.Enums.LoaiNguoiDung.ca_hai)
                          && h.che_do_hien_thi == Entities.Biz.Enums.CheDoHienThi.cong_khai
                    select new { HoSo = h, Pt = p };

        if (loaiTruIds.Count > 0)
        {
            query = query.Where(x => !loaiTruIds.Contains(x.HoSo.tai_khoan_id));
        }

        if (khuVucIds is { Count: > 0 })
        {
            query = query.Where(x =>
                x.HoSo.khu_vuc_hoat_dong_id.HasValue && khuVucIds.Contains(x.HoSo.khu_vuc_hoat_dong_id.Value));
        }

        query = kinhNghiem switch
        {
            "duoi_1_nam" => query.Where(x => (x.Pt.so_nam_kinh_nghiem ?? 0) < 1),
            "1_3_nam" => query.Where(x => x.Pt.so_nam_kinh_nghiem >= 1 && x.Pt.so_nam_kinh_nghiem <= 3),
            "tren_3_nam" => query.Where(x => x.Pt.so_nam_kinh_nghiem > 3),
            _ => query,
        };

        var rows = await query
            .OrderByDescending(x => x.Pt.trang_thai_xac_minh == Entities.Biz.Enums.TrangThaiXacMinh.da_xac_minh)
            .ThenByDescending(x => x.Pt.so_nam_kinh_nghiem)
            .ThenBy(x => x.HoSo.ten_hien_thi)
            .ToListAsync(cancellationToken);

        var filtered = string.IsNullOrWhiteSpace(chuyenMon)
            ? rows
            : rows.Where(x => x.Pt.chuyen_mon != null
                && x.Pt.chuyen_mon.Contains(chuyenMon.Trim(), StringComparer.OrdinalIgnoreCase)).ToList();

        var total = filtered.Count;
        var safePage = Math.Max(1, page);
        var safeSize = Math.Clamp(pageSize, 1, 50);
        var paged = filtered
            .Skip((safePage - 1) * safeSize)
            .Take(safeSize)
            .Select(x => (x.HoSo, x.Pt))
            .ToList();

        return (paged, total);
    }

    public Task<ho_so_pt?> DLFindPtByTaiKhoanIdAsync(Guid taiKhoanId, CancellationToken cancellationToken) =>
        db.Set<ho_so_pt>()
            .AsNoTracking()
            .FirstOrDefaultAsync(h => h.ho_so_id == taiKhoanId, cancellationToken);

    public async Task<IReadOnlyList<chung_chi_pt>> DLGetChungChiByHoSoIdAsync(
        Guid hoSoId, CancellationToken cancellationToken) =>
        await db.Set<chung_chi_pt>()
            .AsNoTracking()
            .Where(c => c.ho_so_id == hoSoId)
            .OrderBy(c => c.thu_tu)
            .ThenBy(c => c.ngay_tao)
            .ToListAsync(cancellationToken);

    public Task DLUpsertAsync(
        ho_so_nguoi_dung hoSo,
        ho_so_pt? hoSoPt,
        chung_chi_pt? chungChi,
        chi_so_co_the? chiSoMoi,
        CancellationToken cancellationToken,
        IReadOnlyList<chung_chi_pt>? chungChiMoiList = null)
    {
        // DbContext bật EnableRetryOnFailure (Pomelo), nên EF không cho mở transaction thủ công: phải chạy toàn bộ đơn vị
        // công việc trong execution strategy để khi thử lại thì cả transaction được chạy lại từ đầu.
        var strategy = db.Database.CreateExecutionStrategy();
        return strategy.ExecuteAsync(async () =>
        {
            // Lần thử trước có thể đã gắn hồ sơ và chỉ số vào ChangeTracker rồi mới lỗi; bỏ đi để thêm lại cho sạch.
            db.ChangeTracker.Clear();

            // Nhiều bảng nhưng một lần bấm "Lưu thiết lập", nên ghi cùng transaction.
            await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);

            // AsTracking: DbContext mặc định NoTracking, mà SetValues bên dưới chỉ ghi được khi thực thể đang được theo dõi.
            var daCo = await db.Set<ho_so_nguoi_dung>()
                .AsTracking()
                .FirstOrDefaultAsync(h => h.tai_khoan_id == hoSo.tai_khoan_id, cancellationToken);
            if (daCo is null)
            {
                db.Add(hoSo);
            }
            else
            {
                db.Entry(daCo).CurrentValues.SetValues(hoSo);
            }

            if (hoSoPt is not null)
            {
                await GhiPhanPtAsync(hoSoPt, chungChi, chungChiMoiList, cancellationToken);
            }

            if (chiSoMoi is not null)
            {
                db.Add(chiSoMoi);
            }

            await db.SaveChangesAsync(cancellationToken);
            await transaction.CommitAsync(cancellationToken);
        });
    }

    private async Task GhiPhanPtAsync(
        ho_so_pt hoSoPt,
        chung_chi_pt? chungChi,
        IReadOnlyList<chung_chi_pt>? chungChiMoiList,
        CancellationToken cancellationToken)
    {
        var daCo = await db.Set<ho_so_pt>()
            .AsTracking()
            .FirstOrDefaultAsync(h => h.ho_so_id == hoSoPt.ho_so_id, cancellationToken);
        if (daCo is null)
        {
            db.Add(hoSoPt);
        }
        else
        {
            db.Entry(daCo).CurrentValues.SetValues(hoSoPt);
        }

        var chungChiCu = await db.Set<chung_chi_pt>()
            .AsTracking()
            .Where(c => c.ho_so_id == hoSoPt.ho_so_id)
            .ToListAsync(cancellationToken);

        if (chungChiMoiList is not null)
        {
            var tepGiulais = chungChiMoiList.Select(c => c.tep_tin_id).ToHashSet();
            db.RemoveRange(chungChiCu.Where(c => !tepGiulais.Contains(c.tep_tin_id)));

            foreach (var moi in chungChiMoiList)
            {
                var hienTai = chungChiCu.FirstOrDefault(c => c.tep_tin_id == moi.tep_tin_id);
                if (hienTai is null)
                {
                    db.Add(moi);
                }
                else
                {
                    hienTai.ten = moi.ten;
                    hienTai.don_vi_cap = moi.don_vi_cap;
                    hienTai.nam_cap = moi.nam_cap;
                    hienTai.thu_tu = moi.thu_tu;
                }
            }
            return;
        }

        db.RemoveRange(chungChiCu.Where(c => c.tep_tin_id != chungChi?.tep_tin_id));
        if (chungChi is not null && chungChiCu.All(c => c.tep_tin_id != chungChi.tep_tin_id))
        {
            db.Add(chungChi);
        }
    }
}
