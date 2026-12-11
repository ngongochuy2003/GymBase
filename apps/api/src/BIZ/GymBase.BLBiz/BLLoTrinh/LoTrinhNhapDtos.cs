using System.Text.Json;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>
/// Body của <c>PUT /lo-trinh/nhap</c>. <c>du_lieu</c> là cả form do app quyết định, server không đọc nội dung;
/// <c>anh_tep_tin_ids</c> là mọi ảnh form đang dùng.
/// </summary>
public sealed class LoTrinhNhapLuuDto
{
    public JsonElement du_lieu { get; init; }

    public List<Guid>? anh_tep_tin_ids { get; init; } = [];
}

/// <summary>Nháp của người gọi; chưa lưu thì <c>du_lieu</c> null và <c>anh</c> rỗng.</summary>
public sealed record LoTrinhNhapDto(JsonElement? du_lieu, IReadOnlyList<AnhNhapDto> anh);

/// <summary>URL đọc của một ảnh trong nháp, có hạn.</summary>
public sealed record AnhNhapDto(Guid tep_tin_id, string url);
