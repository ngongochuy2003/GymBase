using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLNhanTin;

public sealed class CuocTroChuyenRepository(AppDbContext db)
    : BaseRepository<cuoc_tro_chuyen>(db), ICuocTroChuyenRepository
{
    public Task<cuoc_tro_chuyen?> DLFindByMaHoiThoaiDoiAsync(
        string maHoiThoaiDoi,
        CancellationToken cancellationToken) =>
        Set.AsNoTracking()
            .FirstOrDefaultAsync(c => c.ma_hoi_thoai_doi == maHoiThoaiDoi, cancellationToken);

    public Task<cuoc_tro_chuyen?> DLFindByLoTrinhIdAsync(Guid loTrinhId, CancellationToken cancellationToken) =>
        Set.AsNoTracking().FirstOrDefaultAsync(c => c.lo_trinh_id == loTrinhId, cancellationToken);

    public async Task<IReadOnlyList<cuoc_tro_chuyen>> DLGetHoiThoaiAsync(
        Guid taiKhoanId,
        TrangThaiHoiThoai? trangThai,
        int limit,
        DateTime? truocNgayCapNhat,
        Guid? truocId,
        CancellationToken cancellationToken)
    {
        var cuaToi = Db.Set<thanh_vien_cuoc_tro_chuyen>()
            .Where(tv => tv.tai_khoan_id == taiKhoanId && tv.ngay_roi == null)
            .Select(tv => tv.cuoc_tro_chuyen_id);

        var query = Set.AsNoTracking()
            .Where(c => cuaToi.Contains(c.Id)
                && !(c.trang_thai_hoi_thoai == TrangThaiHoiThoai.tu_choi && c.nguoi_khoi_tao_id != taiKhoanId));

        if (trangThai.HasValue)
        {
            query = query.Where(c => c.trang_thai_hoi_thoai == trangThai.Value);
        }

        if (truocNgayCapNhat is { } moc)
        {
            // Id giảm dần khi trùng ngày, khớp với OrderByDescending bên dưới.
            query = truocId is { } id
                ? query.Where(c => c.ngay_cap_nhat < moc || (c.ngay_cap_nhat == moc && c.Id.CompareTo(id) < 0))
                : query.Where(c => c.ngay_cap_nhat < moc);
        }

        return await query
            .OrderByDescending(c => c.ngay_cap_nhat)
            .ThenByDescending(c => c.Id)
            .Take(Math.Clamp(limit, 1, 100))
            .ToListAsync(cancellationToken);
    }

    public async Task<IReadOnlyList<thanh_vien_cuoc_tro_chuyen>> DLGetThanhVienNhieuAsync(
        IReadOnlyCollection<Guid> cuocTroChuyenIds,
        CancellationToken cancellationToken) =>
        cuocTroChuyenIds.Count == 0
            ? []
            : await Db.Set<thanh_vien_cuoc_tro_chuyen>()
                .AsNoTracking()
                .Where(tv => cuocTroChuyenIds.Contains(tv.cuoc_tro_chuyen_id) && tv.ngay_roi == null)
                .ToListAsync(cancellationToken);

    public async Task DLThemThanhVienAsync(thanh_vien_cuoc_tro_chuyen thanhVien, CancellationToken cancellationToken)
    {
        Db.Set<thanh_vien_cuoc_tro_chuyen>().Add(thanhVien);
        await Db.SaveChangesAsync(cancellationToken);
        Db.Entry(thanhVien).State = EntityState.Detached;
    }

    public async Task<IReadOnlyList<thanh_vien_cuoc_tro_chuyen>> DLGetTatCaThanhVienAsync(
        Guid cuocTroChuyenId,
        CancellationToken cancellationToken) =>
        await Db.Set<thanh_vien_cuoc_tro_chuyen>()
            .AsNoTracking()
            .Where(tv => tv.cuoc_tro_chuyen_id == cuocTroChuyenId)
            .ToListAsync(cancellationToken);

    public async Task<bool> DLRoiAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        DateTime ngayRoi,
        CancellationToken cancellationToken) =>
        await Db.Set<thanh_vien_cuoc_tro_chuyen>()
            .Where(tv => tv.cuoc_tro_chuyen_id == cuocTroChuyenId && tv.tai_khoan_id == taiKhoanId && tv.ngay_roi == null)
            .ExecuteUpdateAsync(s => s.SetProperty(tv => tv.ngay_roi, ngayRoi), cancellationToken) > 0;

    public async Task<IReadOnlyList<ThanhVienVuaRoi>> DLRoiNhomGiuaHaiTaiKhoanAsync(
        Guid taiKhoanA,
        Guid taiKhoanB,
        DateTime ngayRoi,
        CancellationToken cancellationToken)
    {
        // PT là người còn ở lại; người kia (học viên) rời. Đọc trước rồi ghi theo khóa chính để không phụ thuộc vào
        // số dòng mà ExecuteUpdate trả về.
        var viec = await (
                from tv in Db.Set<thanh_vien_cuoc_tro_chuyen>()
                join c in Set on tv.cuoc_tro_chuyen_id equals c.Id
                join lt in Db.Set<lo_trinh>() on c.lo_trinh_id equals lt.Id
                where tv.ngay_roi == null
                    && ((lt.pt_id == taiKhoanA && tv.tai_khoan_id == taiKhoanB)
                        || (lt.pt_id == taiKhoanB && tv.tai_khoan_id == taiKhoanA))
                select new ThanhVienVuaRoi(tv.cuoc_tro_chuyen_id, tv.tai_khoan_id))
            .AsNoTracking()
            .ToListAsync(cancellationToken);

        foreach (var v in viec)
        {
            await DLRoiAsync(v.CuocTroChuyenId, v.TaiKhoanId, ngayRoi, cancellationToken);
        }

        return viec;
    }

    public async Task<IReadOnlyList<thanh_vien_cuoc_tro_chuyen>> DLGetThanhVienAsync(
        Guid cuocTroChuyenId,
        CancellationToken cancellationToken) =>
        await Db.Set<thanh_vien_cuoc_tro_chuyen>()
            .AsNoTracking()
            .Where(tv => tv.cuoc_tro_chuyen_id == cuocTroChuyenId && tv.ngay_roi == null)
            .ToListAsync(cancellationToken);

    public Task<thanh_vien_cuoc_tro_chuyen?> DLFindThanhVienAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        CancellationToken cancellationToken) =>
        Db.Set<thanh_vien_cuoc_tro_chuyen>()
            .AsNoTracking()
            .FirstOrDefaultAsync(
                tv => tv.cuoc_tro_chuyen_id == cuocTroChuyenId && tv.tai_khoan_id == taiKhoanId && tv.ngay_roi == null,
                cancellationToken);

    public async Task<long> DLCapSoThuTuAsync(Guid cuocTroChuyenId, int soLuong, CancellationToken cancellationToken)
    {
        // Id lưu varchar(36) dạng chữ thường có gạch ngang (GuidToStringConverter); SQL thô không qua converter nên truyền chuỗi đúng dạng đó.
        var id = cuocTroChuyenId.ToString("D");

        // ToListAsync (không FirstAsync) để EF không bọc câu lệnh vào subquery làm mất FOR UPDATE.
        var rows = await Db.Database
            .SqlQuery<long>($"SELECT `thu_tu_cuoi` AS `Value` FROM `cuoc_tro_chuyen` WHERE `Id` = {id} FOR UPDATE")
            .ToListAsync(cancellationToken);
        if (rows.Count == 0)
        {
            throw new InvalidOperationException("Không tìm thấy hội thoại để cấp số thứ tự.");
        }

        var thuTuMoi = rows[0] + soLuong;
        await Set.Where(c => c.Id == cuocTroChuyenId)
            .ExecuteUpdateAsync(s => s.SetProperty(c => c.thu_tu_cuoi, thuTuMoi), cancellationToken);
        return thuTuMoi;
    }

    public async Task<bool> DLDatTatChuongAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        bool tatChuong,
        CancellationToken cancellationToken)
    {
        var thanhVien = Db.Set<thanh_vien_cuoc_tro_chuyen>()
            .Where(tv => tv.cuoc_tro_chuyen_id == cuocTroChuyenId && tv.tai_khoan_id == taiKhoanId && tv.ngay_roi == null);

        // Một câu UPDATE có điều kiện còn là thành viên. MySQL mặc định trả số dòng khớp (matched) nên đặt lại đúng giá trị cũ vẫn > 0;
        // nếu connection bật UseAffectedRows thì trả số dòng đổi, và 0 chưa chắc là người ngoài, nên kiểm tra thêm khi gặp 0.
        var soDong = await thanhVien.ExecuteUpdateAsync(s => s.SetProperty(tv => tv.tat_chuong, tatChuong), cancellationToken);
        return soDong > 0 || await thanhVien.AnyAsync(cancellationToken);
    }

    public async Task<bool> DLCapNhatNgayDocDenAsync(
        Guid cuocTroChuyenId,
        Guid taiKhoanId,
        DateTime ngayDocDen,
        CancellationToken cancellationToken) =>
        await Db.Set<thanh_vien_cuoc_tro_chuyen>()
            .Where(tv => tv.cuoc_tro_chuyen_id == cuocTroChuyenId
                && tv.tai_khoan_id == taiKhoanId
                && (tv.ngay_doc_den == null || tv.ngay_doc_den < ngayDocDen))
            .ExecuteUpdateAsync(s => s.SetProperty(tv => tv.ngay_doc_den, ngayDocDen), cancellationToken) > 0;
}
