using System.Security.Claims;
using GymBase.Base.Exceptions;
using GymBase.Base.Hosting;
using GymBase.BLBiz.BLBaoCao;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Mob.Controllers;

/// <summary>Báo cáo nội dung hoặc tài khoản vi phạm từ Mobile: <c>/api/v1/mob/bao-cao</c>.</summary>
[Authorize]
[Route("bao-cao")]
public sealed class BaoCaoController(BaoCaoService baoCaoService) : BaseApiController
{
    private Guid NguoiDungId =>
        Guid.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier) ?? User.FindFirstValue("sub"), out var id)
            ? id
            : throw new UnauthorizedException();

    /// <summary>Gửi báo cáo vi phạm (bài viết, bình luận, tệp tin, tin nhắn, tài khoản).</summary>
    [HttpPost]
    public async Task<ActionResult<BaoCaoDto>> TaoBaoCao(
        [FromBody] TaoBaoCaoRequestDto request, CancellationToken ct) =>
        StatusCode(201, await baoCaoService.BLTaoBaoCaoAsync(NguoiDungId, request, ct));
}
