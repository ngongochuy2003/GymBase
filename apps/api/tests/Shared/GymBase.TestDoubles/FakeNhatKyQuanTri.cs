using GymBase.ModuleContracts.QuanTri;

namespace GymBase.TestDoubles;

/// <summary>Giữ lại các mục nhật ký đã ghi để test kiểm tra.</summary>
public sealed class FakeNhatKyQuanTri : INhatKyQuanTri
{
    public List<MucNhatKy> DaGhi { get; } = [];

    public Task BLGhiAsync(MucNhatKy muc, CancellationToken cancellationToken)
    {
        DaGhi.Add(muc);
        return Task.CompletedTask;
    }
}
