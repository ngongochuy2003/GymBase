using GymBase.Base.Entities;

namespace GymBase.Entities.Biz;

/// <summary>Một chứng chỉ của PT, mỗi chứng chỉ một tệp.</summary>
public sealed class chung_chi_pt : BaseAuditableEntity
{
    /// <summary>Hồ sơ PT sở hữu (<see cref="ho_so_pt.ho_so_id"/>).</summary>
    public Guid ho_so_id { get; set; }

    public string ten { get; set; } = string.Empty;

    public string? don_vi_cap { get; set; }

    public short? nam_cap { get; set; }

    /// <summary>Tệp chứng chỉ; một tệp chỉ thuộc một chứng chỉ.</summary>
    public Guid tep_tin_id { get; set; }

    /// <summary>Thứ tự hiển thị.</summary>
    public int thu_tu { get; set; }
}
