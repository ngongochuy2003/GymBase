using GymBase.Base.Crud;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.DLFile.Contract;

public interface IKiemDuyetJobRepository : IBaseRepository<kiem_duyet_job>
{
    /// <summary>Tìm các job sẵn sàng chạy: đang <c>cho</c> và đã tới <c>thoi_diem_chay_tiep</c>, hoặc <c>dang_chay</c> đã hết hạn lease.</summary>
    Task<IReadOnlyList<kiem_duyet_job>> DLFindReadyJobsAsync(DateTime now, int soLuong, CancellationToken ct = default);

    /// <summary>Nhận việc nguyên tử (atomic claim) bằng cập nhật có điều kiện, gán <c>lease_until</c> và <c>lock_token</c>.</summary>
    Task<bool> DLTryClaimJobAsync(
        kiem_duyet_job daThay,
        DateTime leaseUntil,
        string lockToken,
        DateTime now,
        CancellationToken ct = default);

    /// <summary>Cập nhật kết quả job chỉ khi khớp <c>lock_token</c>, tránh worker cũ ghi đè.</summary>
    Task<bool> DLCompleteJobAsync(
        Guid jobId,
        string lockToken,
        TrangThaiJobKiemDuyet trangThaiMoi,
        int soLanThu,
        DateTime thoiDiemChayTiep,
        string? loiCuoi,
        DateTime now,
        CancellationToken ct = default);

    /// <summary>Đếm số job đang chờ hoặc đang chạy để kích hoạt backpressure khi hàng đợi quá tải.</summary>
    Task<int> DLCountPendingJobsAsync(CancellationToken ct = default);

    /// <summary>Kiểm tra job đã tồn tại theo khóa duy nhất (tep_tin_id, object_version_hash, policy_version).</summary>
    Task<kiem_duyet_job?> DLFindByTepTinAndVersionAsync(
        Guid tepTinId, string objectVersionHash, string policyVersion, CancellationToken ct = default);
}
