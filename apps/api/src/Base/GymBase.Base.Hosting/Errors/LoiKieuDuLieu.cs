using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.ModelBinding;

namespace GymBase.Base.Hosting.Errors;

/// <summary>
/// Request sai kiểu dữ liệu hoặc JSON hỏng bị framework chặn trước khi vào service: câu lỗi gốc là tiếng Anh và lộ tên lớp nội bộ,
/// nên thay bằng một câu chung, khóa là tên trường JSON.
/// </summary>
internal static class LoiKieuDuLieu
{
    /// <summary>Khóa khi lỗi ở cả body, không thuộc trường nào.</summary>
    private const string CaBody = "body";
    private const string TienToJson = "$.";
    private const string CauLoi = "Giá trị không đúng dạng.";

    public static void Dat(ApiBehaviorOptions options)
    {
        var macDinh = options.InvalidModelStateResponseFactory;
        options.InvalidModelStateResponseFactory = context => macDinh(new ActionContext(
            context.HttpContext, context.RouteData, context.ActionDescriptor, ThayCauLoi(context)));
    }

    private static ModelStateDictionary ThayCauLoi(ActionContext context)
    {
        // Body không đọc được thì framework báo thêm "tham số ... là bắt buộc" bằng tên biến trong code.
        var tenThamSoBody = context.ActionDescriptor.Parameters
            .Where(p => p.BindingInfo?.BindingSource == BindingSource.Body)
            .Select(p => p.Name)
            .ToHashSet();
        var truongs = context.ModelState
            .Where(m => m.Value is { Errors.Count: > 0 } && !tenThamSoBody.Contains(m.Key))
            .Select(m => m.Key.StartsWith(TienToJson, StringComparison.Ordinal) ? m.Key[TienToJson.Length..] : m.Key)
            .Where(ten => ten.Length > 0 && ten[0] != '$')
            .DefaultIfEmpty(CaBody);

        var ketQua = new ModelStateDictionary();
        foreach (var ten in truongs.Distinct())
        {
            ketQua.AddModelError(ten, CauLoi);
        }

        return ketQua;
    }
}
