using GymBase.DLBiz.Contract.DLTimKiem;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;
using Microsoft.EntityFrameworkCore;

namespace GymBase.DLBiz.MySql.DLTimKiem;

/// <summary>Tìm kiếm trên MySQL. So khớp dựa vào collation của cột (không phân biệt hoa thường và dấu).</summary>
/// <param name="cuaSoLike">Số bài mới nhất quét bằng <c>LIKE</c> trước khi dùng chỉ mục <c>FULLTEXT</c>; test đặt nhỏ.</param>
public sealed class TimKiemRepository(AppDbContext db, int cuaSoLike = 10_000) : ITimKiemRepository
{
    private const string Thoat = "\\";


    public async Task<IReadOnlyList<NguoiTimThay>> DLFindNguoiAsync(
        Guid nguoiTimId, string tuKhoa, LoaiNguoiDung? loai, IReadOnlyCollection<Guid> loaiTru, ConTroNguoi? sau, int soLuong,
        CancellationToken ct = default)
    {
        var mau = MauLike(tuKhoa);
        var an = await LayAnAsync(nguoiTimId, loaiTru, ct);
        var hoSos = db.Set<ho_so_nguoi_dung>().AsNoTracking()
            .Where(h => EF.Functions.Like(h.ten_hien_thi, mau, Thoat)
                        || (h.ten_nguoi_dung != null && EF.Functions.Like(h.ten_nguoi_dung, mau, Thoat)))
            .Where(h => !an.Contains(h.tai_khoan_id));

        if (loai is { } can)
        {
            hoSos = hoSos.Where(h => h.loai_nguoi_dung == can || h.loai_nguoi_dung == LoaiNguoiDung.ca_hai);
        }

        var xep = hoSos.Select(h => new
        {
            HoSo = h,
            Nhom = db.Set<ket_ban>().Any(k => k.trang_thai == TrangThaiKetBan.da_chap_nhan
                    && ((k.nguoi_gui_id == nguoiTimId && k.nguoi_nhan_id == h.tai_khoan_id)
                        || (k.nguoi_nhan_id == nguoiTimId && k.nguoi_gui_id == h.tai_khoan_id)))
                ? (int)NhomQuanHe.BanBe
                : db.Set<theo_doi>().Any(f => f.nguoi_theo_doi_id == nguoiTimId && f.nguoi_duoc_theo_doi_id == h.tai_khoan_id)
                    ? (int)NhomQuanHe.DangTheoDoi
                    : (int)NhomQuanHe.Khac,
        });

        if (sau is not null)
        {
            var nhom = (int)sau.nhom;
            xep = xep.Where(x => x.Nhom > nhom
                || (x.Nhom == nhom && (string.Compare(x.HoSo.ten_hien_thi, sau.ten) > 0
                    || (x.HoSo.ten_hien_thi == sau.ten && x.HoSo.tai_khoan_id.CompareTo(sau.id) > 0))));
        }

        var rows = await xep
            .OrderBy(x => x.Nhom).ThenBy(x => x.HoSo.ten_hien_thi).ThenBy(x => x.HoSo.tai_khoan_id)
            .Take(soLuong)
            .ToListAsync(ct);

        return rows.Select(x => new NguoiTimThay(
            x.HoSo.tai_khoan_id,
            x.HoSo.ten_hien_thi,
            x.HoSo.ten_nguoi_dung,
            x.HoSo.loai_nguoi_dung,
            x.HoSo.anh_dai_dien_tep_tin_id,
            (NhomQuanHe)x.Nhom)).ToList();
    }

    public async Task<IReadOnlyList<bai_viet>> DLFindBaiVietAsync(
        Guid nguoiTimId, string tuKhoa, IReadOnlyCollection<Guid> tacGiaLoaiTru, ConTroBaiViet? sau, int soLuong,
        CancellationToken ct = default)
    {
        var mau = MauLike(tuKhoa);
        var an = await LayAnAsync(nguoiTimId, tacGiaLoaiTru, ct);
        var query = XemDuoc(db.Set<bai_viet>().AsNoTracking(), nguoiTimId)
            .Where(p => !an.Contains(p.tac_gia_id))
            .Where(p => p.noi_dung != null && EF.Functions.Like(p.noi_dung, mau, Thoat));
        if (sau is not null)
        {
            query = CuHon(query, sau);
        }

        // LIKE nhanh với từ hay gặp (đủ trang là dừng) nhưng quét hết bảng với từ hiếm; FULLTEXT thì ngược lại. Nên LIKE một
        // cửa sổ bài mới nhất, thiếu mới hỏi FULLTEXT trên phần cũ hơn. Hai phần không chồng nhau nên nối lại vẫn đúng thứ tự.
        var moc = DungFullText(tuKhoa) ? await LayMocAsync(sau, ct) : null;
        if (moc is null)
        {
            return await MoiNhatTruoc(query).Take(soLuong).ToListAsync(ct);
        }

        var moi = await MoiNhatTruoc(query.Where(p => p.ngay_dang >= moc)).Take(soLuong).ToListAsync(ct);
        if (moi.Count == soLuong)
        {
            return moi;
        }

        var cum = $"\"{tuKhoa}\"";
        var cu = await MoiNhatTruoc(query
                .Where(p => p.ngay_dang < moc)
                .Where(p => EF.Functions.IsMatch(p.noi_dung!, cum, MySqlMatchSearchMode.Boolean)))
            .Take(soLuong - moi.Count)
            .ToListAsync(ct);
        return [.. moi, .. cu];
    }

    /// <summary>
    /// Chỉ dùng FULLTEXT khi mọi từ là chữ hoặc số và dài từ 2 ký tự: ngram bỏ cụm 1 ký tự và dấu câu nên có thể khớp khác LIKE.
    /// </summary>
    private static bool DungFullText(string tuKhoa) =>
        tuKhoa.Split(' ', StringSplitOptions.RemoveEmptyEntries)
            .All(tu => tu.Length >= 2 && tu.All(char.IsLetterOrDigit));

    /// <summary>Ngày đăng của bài thứ <paramref name="cuaSoLike"/> tính từ con trỏ; null nếu còn ít bài hơn thế.</summary>
    private Task<DateTime?> LayMocAsync(ConTroBaiViet? sau, CancellationToken ct)
    {
        var query = db.Set<bai_viet>().AsNoTracking().Where(p => p.trang_thai == TrangThaiBaiViet.da_dang);
        if (sau is not null)
        {
            query = query.Where(p => p.ngay_dang <= sau.ngay_dang);
        }

        return query.OrderByDescending(p => p.ngay_dang)
            .Skip(cuaSoLike - 1)
            .Select(p => p.ngay_dang)
            .FirstOrDefaultAsync(ct);
    }

    /// <summary>
    /// <paramref name="loaiTru"/> cộng những người đã chặn nhau với người tìm. Lấy trước thành danh sách vì điều kiện
    /// <c>NOT EXISTS ... OR ...</c> khiến MySQL dùng hash antijoin, mất thứ tự của index và phải sắp toàn bộ kết quả.
    /// </summary>
    private async Task<List<Guid>> LayAnAsync(Guid nguoiTimId, IReadOnlyCollection<Guid> loaiTru, CancellationToken ct)
    {
        var chan = await db.Set<chan_tai_khoan>().AsNoTracking()
            .Where(c => c.nguoi_chan_id == nguoiTimId || c.nguoi_bi_chan_id == nguoiTimId)
            .Select(c => c.nguoi_chan_id == nguoiTimId ? c.nguoi_bi_chan_id : c.nguoi_chan_id)
            .ToListAsync(ct);
        return [.. loaiTru, .. chan];
    }

    private IQueryable<bai_viet> XemDuoc(IQueryable<bai_viet> query, Guid nguoiTimId) =>
        query
            .Where(p => p.trang_thai == TrangThaiBaiViet.da_dang)
            .Where(p => p.che_do_hien_thi == CheDoHienThi.cong_khai
                        || p.tac_gia_id == nguoiTimId
                        || (p.che_do_hien_thi == CheDoHienThi.nguoi_theo_doi
                            && db.Set<theo_doi>().Any(f => f.nguoi_theo_doi_id == nguoiTimId && f.nguoi_duoc_theo_doi_id == p.tac_gia_id)))
            .Where(p => !db.Set<bao_cao_vi_pham>().Any(b => b.nguoi_bao_cao_id == nguoiTimId
                && b.loai_doi_tuong == LoaiDoiTuongBaoCao.bai_viet && b.doi_tuong_id == p.Id));

    private static IQueryable<bai_viet> CuHon(IQueryable<bai_viet> query, ConTroBaiViet sau) =>
        query.Where(p => p.ngay_dang < sau.ngay_dang || (p.ngay_dang == sau.ngay_dang && p.Id.CompareTo(sau.id) > 0));

    /// <summary>
    /// Id tăng dần khi trùng ngày để thứ tự khớp index <c>(trang_thai, ngay_dang DESC)</c>: MySQL đọc theo index và dừng khi đủ,
    /// không phải gom hết bài khớp rồi sắp.
    /// </summary>
    private static IOrderedQueryable<bai_viet> MoiNhatTruoc(IQueryable<bai_viet> query) =>
        query.OrderByDescending(p => p.ngay_dang).ThenBy(p => p.Id);

    /// <summary>Mẫu "chứa từ khóa", thoát <c>%</c>, <c>_</c> và <c>\</c> để tìm đúng ký tự đó.</summary>
    private static string MauLike(string tuKhoa) =>
        $"%{tuKhoa.Replace(Thoat, Thoat + Thoat).Replace("%", Thoat + "%").Replace("_", Thoat + "_")}%";
}
