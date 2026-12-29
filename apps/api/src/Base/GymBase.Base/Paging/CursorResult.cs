namespace GymBase.Base.Paging;

/// <summary>
/// Một đoạn dữ liệu tải theo con trỏ, dạng <c>{ "data": [...], "meta": { "page_size", "has_more", "cursor" } }</c>. Không đếm tổng.
/// </summary>
public sealed class CursorResult<T>(IReadOnlyList<T> data, int pageSize, string? cursor)
{
    public IReadOnlyList<T> data { get; } = data;

    public CursorMeta meta { get; } = new(pageSize, cursor is not null, cursor);
}

/// <param name="page_size">Số bản ghi mỗi đoạn.</param>
/// <param name="has_more">Còn đoạn sau.</param>
/// <param name="cursor">Gửi lại nguyên văn để lấy đoạn sau; null khi đã hết.</param>
public sealed record CursorMeta(int page_size, bool has_more, string? cursor);
