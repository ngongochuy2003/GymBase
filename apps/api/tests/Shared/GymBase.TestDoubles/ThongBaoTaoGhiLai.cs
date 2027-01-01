using GymBase.ModuleContracts.ThongBao;

namespace GymBase.TestDoubles;

/// <summary><see cref="IThongBaoTao"/> giả: ghi lại yêu cầu, chống trùng theo người nhận và mã như bản thật; ném lỗi khi bật <see cref="Hong"/>.</summary>
public sealed class ThongBaoTaoGhiLai : IThongBaoTao
{
    public List<TaoThongBaoRequest> DaTao { get; } = [];

    public bool Hong { get; set; }

    public Task<Guid> BLTaoAsync(TaoThongBaoRequest request, CancellationToken ct = default)
    {
        if (Hong)
        {
            throw new InvalidOperationException("Hộp thư đang hỏng.");
        }

        if (!DaTao.Any(t => t.TaiKhoanId == request.TaiKhoanId && t.MaChongTrung == request.MaChongTrung))
        {
            DaTao.Add(request);
        }

        return Task.FromResult(Guid.CreateVersion7());
    }

    public Task<int> BLHuyChoGuiAsync(IReadOnlyCollection<Guid> taiKhoanIds, string maChongTrung, CancellationToken ct = default) => Task.FromResult(0);

    public Task<int> BLHuyChoGuiTheoDoiTuongAsync(Guid taiKhoanId, string loaiDoiTuong, Guid doiTuongId, CancellationToken ct = default) => Task.FromResult(0);
}
