using GymBase.Entities.Auth;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.Persistence;

namespace GymBase.IntegrationTests.MySql;

/// <summary>Ghi dữ liệu mẫu thẳng vào MySQL thật cho test (mọi id mới, tên đăng nhập duy nhất).</summary>
internal static class MySqlDuLieuMau
{
    public static async Task<Guid> TaiKhoanAsync(string ten = "TK")
    {
        await using var db = MySqlThat.TaoDb();
        var tk = new tai_khoan
        {
            ten_dang_nhap = "u" + Guid.NewGuid().ToString("N"),
            ho_ten = ten,
            vai_tro = "User",
            ngay_tao = DateTime.UtcNow,
        };
        db.Add(tk);
        db.Add(new ho_so_nguoi_dung { tai_khoan_id = tk.Id, ten_hien_thi = ten, loai_nguoi_dung = LoaiNguoiDung.hoc_vien, ngay_tao = DateTime.UtcNow });
        await db.SaveChangesAsync();
        return tk.Id;
    }

    public static async Task<Guid> PhienAsync(Guid taiKhoanId)
    {
        await using var db = MySqlThat.TaoDb();
        var phien = new phien_dang_nhap
        {
            tai_khoan_id = taiKhoanId,
            token_hash = Guid.NewGuid().ToString("N"),
            ngay_het_han = DateTime.UtcNow.AddDays(60),
            ngay_het_han_toi_da = DateTime.UtcNow.AddDays(60),
            ngay_tao = DateTime.UtcNow,
        };
        db.Add(phien);
        await db.SaveChangesAsync();
        return phien.Id;
    }

    public static async Task BanBeAsync(Guid a, Guid b)
    {
        await using var db = MySqlThat.TaoDb();
        db.Add(new ket_ban { nguoi_gui_id = a, nguoi_nhan_id = b, trang_thai = TrangThaiKetBan.da_chap_nhan, ngay_gui = DateTime.UtcNow });
        await db.SaveChangesAsync();
    }

    /// <summary>Hội thoại 1-1 đã chấp nhận giữa hai tài khoản (không qua HTTP).</summary>
    public static async Task<Guid> HoiThoaiTrucTiepAsync(Guid a, Guid b)
    {
        await using var db = MySqlThat.TaoDb();
        var ht = new cuoc_tro_chuyen
        {
            loai_cuoc_tro_chuyen = LoaiCuocTroChuyen.truc_tiep,
            ma_hoi_thoai_doi = Guid.NewGuid().ToString(),
            nguoi_khoi_tao_id = a,
            ngay_tao = DateTime.UtcNow,
            ngay_cap_nhat = DateTime.UtcNow,
            ngay_chap_nhan = DateTime.UtcNow,
        };
        db.Add(ht);
        foreach (var id in new[] { a, b })
        {
            db.Add(new thanh_vien_cuoc_tro_chuyen { cuoc_tro_chuyen_id = ht.Id, tai_khoan_id = id, ngay_tham_gia = DateTime.UtcNow });
        }

        await db.SaveChangesAsync();
        return ht.Id;
    }

    /// <summary>Nhóm chat của một lộ trình nhóm đang hoạt động; <paramref name="thanhViens"/> vào từ đầu (thu_tu_vao = 0).</summary>
    public static async Task<Guid> NhomChatAsync(Guid pt, params Guid[] thanhViens)
    {
        await using var db = MySqlThat.TaoDb();
        var loTrinh = new lo_trinh
        {
            pt_id = pt,
            nguoi_tao_id = pt,
            loai_lo_trinh = LoaiLoTrinh.nhom,
            ten_lo_trinh = "Nhóm thử",
            ngay_bat_dau = DateOnly.FromDateTime(DateTime.UtcNow),
            phien_ban = 1,
            trang_thai = TrangThaiLoTrinh.dang_hoat_dong,
            ngay_tao = DateTime.UtcNow,
        };
        db.Add(loTrinh);
        var ht = new cuoc_tro_chuyen
        {
            loai_cuoc_tro_chuyen = LoaiCuocTroChuyen.nhom,
            ten_nhom = "Nhóm thử",
            lo_trinh_id = loTrinh.Id,
            nguoi_khoi_tao_id = pt,
            ngay_tao = DateTime.UtcNow,
            ngay_cap_nhat = DateTime.UtcNow,
            ngay_chap_nhan = DateTime.UtcNow,
        };
        db.Add(ht);
        foreach (var id in thanhViens.Append(pt))
        {
            db.Add(new thanh_vien_cuoc_tro_chuyen { cuoc_tro_chuyen_id = ht.Id, tai_khoan_id = id, ngay_tham_gia = DateTime.UtcNow });
        }

        await db.SaveChangesAsync();
        return ht.Id;
    }
}
