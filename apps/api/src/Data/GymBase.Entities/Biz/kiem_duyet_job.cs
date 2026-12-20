using GymBase.Base.Entities;
using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>
/// Hàng đợi job kiểm duyệt AI bền vững lưu trong MySQL.
/// Worker nhận việc theo cơ chế lease (<see cref="lease_until"/> + <see cref="lock_token"/>) và đảm bảo idempotency theo phiên bản tệp.
/// </summary>
public sealed class kiem_duyet_job : BaseEntity
{
    public Guid tep_tin_id { get; set; }

    /// <summary>Phiên bản/hash cố định của object tại lúc xếp hàng, dùng kết hợp UNIQUE(tep_tin_id, object_version_hash, policy_version).</summary>
    public string object_version_hash { get; set; } = string.Empty;

    public string policy_version { get; set; } = "v1.0";

    public TrangThaiJobKiemDuyet trang_thai { get; set; } = TrangThaiJobKiemDuyet.cho;

    public int so_lan_thu { get; set; }

    /// <summary>Thời điểm sớm nhất cho phép chạy lại (UTC) khi áp dụng retry backoff.</summary>
    public DateTime thoi_diem_chay_tiep { get; set; }

    /// <summary>Mốc hết hạn giữ việc của worker (UTC); quá hạn thì worker khác có thể thu hồi.</summary>
    public DateTime? lease_until { get; set; }

    /// <summary>Mã khóa duy nhất của lượt nhận việc hiện tại, dùng để tránh job cũ ghi đè kết quả mới.</summary>
    public string? lock_token { get; set; }

    public string? loi_cuoi { get; set; }

    public DateTime ngay_tao { get; set; }

    public DateTime? ngay_cap_nhat { get; set; }
}
