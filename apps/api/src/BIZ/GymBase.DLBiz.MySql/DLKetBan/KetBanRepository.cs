using GymBase.Base.Paging;
using GymBase.DLBiz.Contract.DLKetBan;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLKetBan;

/// <summary>Truy vấn bảng <c>ket_ban</c> trên MySQL.</summary>
public sealed class KetBanRepository(AppDbContext db) : IKetBanRepository
{
    public async Task<IReadOnlyList<Guid>> DLFindBanIdsAsync(
        Guid taiKhoanId, IReadOnlyCollection<Guid> nguoiKhacIds, CancellationToken cancellationToken) =>
        await db.Set<ket_ban>()
            .Where(k => k.trang_thai == TrangThaiKetBan.da_chap_nhan
                && ((k.nguoi_gui_id == taiKhoanId && nguoiKhacIds.Contains(k.nguoi_nhan_id))
                    || (k.nguoi_nhan_id == taiKhoanId && nguoiKhacIds.Contains(k.nguoi_gui_id))))
            .Select(k => k.nguoi_gui_id == taiKhoanId ? k.nguoi_nhan_id : k.nguoi_gui_id)
            .ToListAsync(cancellationToken);

    public async Task<PagingResult<BanBe>> DLGetBanBePagingAsync(
        Guid taiKhoanId, PagingRequest request, CancellationToken cancellationToken)
    {
        // Mỗi cặp chỉ có một quan hệ còn hiệu lực (cột cap_dang_mo), nên hai nhánh không trùng người.
        var banIds = db.Set<ket_ban>()
            .Where(k => k.trang_thai == TrangThaiKetBan.da_chap_nhan && k.nguoi_gui_id == taiKhoanId)
            .Select(k => k.nguoi_nhan_id)
            .Concat(db.Set<ket_ban>()
                .Where(k => k.trang_thai == TrangThaiKetBan.da_chap_nhan && k.nguoi_nhan_id == taiKhoanId)
                .Select(k => k.nguoi_gui_id));

        var query = db.Set<ho_so_nguoi_dung>().Where(h => banIds.Contains(h.tai_khoan_id));

        if (request.search is { Length: > 0 } search)
        {
            query = query.Where(h => h.ten_hien_thi.Contains(search));
        }

        var total = await query.CountAsync(cancellationToken);
        var rows = await query
            .OrderBy(h => h.ten_hien_thi)
            .ThenBy(h => h.tai_khoan_id)
            .Skip(request.Skip)
            .Take(request.page_size)
            .Select(h => new BanBe(h.tai_khoan_id, h.ten_hien_thi, h.ten_nguoi_dung, h.anh_dai_dien_tep_tin_id))
            .ToListAsync(cancellationToken);

        return new PagingResult<BanBe>(rows, request.page, request.page_size, total);
    }
}
