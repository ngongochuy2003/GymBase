using GymBase.Base.Auth;
using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>Tên hiển thị và ảnh đại diện của người trong lộ trình.</summary>
public sealed class NguoiLoTrinhService(IHoSoNguoiDungRepository hoSos, ITaiKhoanHoTenProvider hoTens, IFileUrlProvider fileUrls)
{
    // Hồ sơ đọc một lần cho cả nhóm; chỉ người chưa có hồ sơ mới đọc thêm họ tên của tài khoản.
    public async Task<Dictionary<Guid, NguoiDto>> BLLayNguoiAsync(
        Guid nguoiXemId, IEnumerable<Guid> taiKhoanIds, CancellationToken cancellationToken)
    {
        var ids = taiKhoanIds.Distinct().ToList();
        var theoId = (await hoSos.DLFindByTaiKhoanIdsAsync(ids, cancellationToken)).ToDictionary(h => h.tai_khoan_id);
        var urls = await fileUrls.BLLayUrlsAsync(
            nguoiXemId, theoId.Values.Select(h => h.anh_dai_dien_tep_tin_id).OfType<Guid>().ToList(), cancellationToken);

        var nguoi = new Dictionary<Guid, NguoiDto>();
        foreach (var id in ids)
        {
            var hoSo = theoId.GetValueOrDefault(id);
            // Người tự tạo có thể chưa lập hồ sơ nên chưa có tên hiển thị.
            var ten = hoSo?.ten_hien_thi ?? await hoTens.BLDocHoTenAsync(id, cancellationToken) ?? string.Empty;
            var anh = hoSo?.anh_dai_dien_tep_tin_id is { } anhId && urls.TryGetValue(anhId, out var url) ? url.Url : null;
            nguoi[id] = new NguoiDto(id, ten, anh);
        }

        return nguoi;
    }
}
