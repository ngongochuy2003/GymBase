using GymBase.ModuleContracts.NhanTin;
using Microsoft.Extensions.Logging;

namespace GymBase.BLBiz.BLLoTrinh;

/// <summary>
/// Báo cho Nhóm chat biết thành viên của lộ trình đã đổi, sau khi việc đổi đã ghi xong. Lỗi chỉ ghi log và không làm hỏng
/// thao tác của lộ trình (thao tác đã ghi, không hoàn tác được).
/// </summary>
public sealed class NhomChatDongBoService(INhomChatLoTrinh nhomChat, ILogger<NhomChatDongBoService> logger)
{
    // FIXME(CHAT): việc ghi thành viên lộ trình và đồng bộ Nhóm chat chưa chung transaction; đồng bộ lỗi thì nhóm lệch cho tới
    //   lần đổi thành viên kế tiếp của lộ trình đó (lần đồng bộ nào cũng đưa nhóm về đúng trạng thái hiện tại).
    public async Task BLDongBoAsync(Guid loTrinhId)
    {
        try
        {
            await nhomChat.BLDongBoThanhVienAsync(loTrinhId, CancellationToken.None);
        }
        catch (Exception ex)
        {
            logger.LogError(ex, "Không đồng bộ được Nhóm chat của lộ trình {LoTrinhId}.", loTrinhId);
        }
    }
}
