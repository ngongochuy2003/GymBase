using GymBase.Base.Hosting;
using GymBase.Base.Paging;
using GymBase.BLBiz.BLCheckIn;
using GymBase.BLBiz.BLChiSo;
using GymBase.BLBiz.BLLichTap;
using GymBase.BLBiz.BLLoTrinh;
using GymBase.BLBiz.BLTienDo;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;

namespace GymBase.API.Mob.Controllers;

/// <summary>Lộ trình trên kênh mobile: <c>/api/v1/mob/lo-trinh</c>. Quyền trên từng lộ trình kiểm ở BL.</summary>
[Authorize]
[Route("lo-trinh")]
public sealed class LoTrinhController(
    LoTrinhService loTrinhService,
    LoTrinhNhapService nhapService,
    LoiMoiService loiMoiService,
    DongLoTrinhService dongService,
    SuaLoTrinhService suaService,
    NhiemVuService nhiemVuService,
    CheckInService checkInService,
    ChiSoService chiSoService,
    TienDoService tienDoService,
    HoatDongLoTrinhService hoatDongService,
    LoTrinhSaoChepService saoChepService,
    LichTapService lichTapService) : BaseApiController
{
    [HttpGet("nhap")]
    public async Task<ActionResult<LoTrinhNhapDto>> XemNhap(CancellationToken cancellationToken) =>
        Ok(await nhapService.BLXemNhapAsync(cancellationToken));

    [HttpPut("nhap")]
    public async Task<IActionResult> LuuNhap([FromBody] LoTrinhNhapLuuDto dto, CancellationToken cancellationToken)
    {
        await nhapService.BLLuuNhapAsync(dto, cancellationToken);
        return NoContent();
    }

    [HttpDelete("nhap")]
    public async Task<IActionResult> XoaNhap(CancellationToken cancellationToken)
    {
        await nhapService.BLXoaNhapAsync(cancellationToken);
        return NoContent();
    }

    [HttpPost]
    public async Task<ActionResult<LoTrinhDaTaoDto>> Tao(
        [FromBody] LoTrinhTaoDto dto, CancellationToken cancellationToken)
    {
        var daTao = await loTrinhService.BLTaoLoTrinhAsync(dto, cancellationToken);
        return StatusCode(StatusCodes.Status201Created, daTao);
    }

    /// <summary><c>trang_thai</c>, <c>thang</c> (<c>yyyy-MM</c>) để lọc; <c>page</c>, <c>page_size</c> phân trang.</summary>
    [HttpGet("quan-ly")]
    public async Task<ActionResult<TrangLoTrinhQuanLyDto>> LayQuanLy(
        [FromQuery(Name = "trang_thai")] string? trangThai,
        [FromQuery] string? thang,
        [FromQuery] PagingRequest request,
        CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLLayLoTrinhQuanLyAsync(trangThai, thang, request, cancellationToken));

    [HttpGet("cua-toi")]
    public async Task<ActionResult<LoTrinhCuaToiDanhSachDto>> LayCuaToi(CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLLayLoTrinhCuaToiAsync(cancellationToken));

    [HttpPost("{id:guid}/moi")]
    public async Task<IActionResult> Moi(Guid id, [FromBody] MoiHocVienLoTrinhDto dto, CancellationToken cancellationToken)
    {
        await loTrinhService.BLMoiHocVienAsync(id, dto, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/tham-gia")]
    public async Task<IActionResult> ThamGia(Guid id, CancellationToken cancellationToken)
    {
        await loiMoiService.BLThamGiaAsync(id, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/tu-choi")]
    public async Task<IActionResult> TuChoi(Guid id, CancellationToken cancellationToken)
    {
        await loiMoiService.BLTuChoiAsync(id, cancellationToken);
        return NoContent();
    }

    [HttpPost("{id:guid}/dong")]
    public async Task<IActionResult> Dong(Guid id, [FromBody] DongLoTrinhDto dto, CancellationToken cancellationToken)
    {
        await dongService.BLDongLoTrinhAsync(id, dto, cancellationToken);
        return NoContent();
    }

    // POST vì mỗi lần gọi chép thêm một bộ ảnh.
    [HttpPost("{id:guid}/sao-chep")]
    public async Task<ActionResult<LoTrinhSaoChepDto>> SaoChep(Guid id, CancellationToken cancellationToken) =>
        Ok(await saoChepService.BLSaoChepAsync(id, cancellationToken));

    [HttpGet("{id:guid}/ban-sua")]
    public async Task<ActionResult<LoTrinhBanSuaDto>> XemBanSua(Guid id, CancellationToken cancellationToken) =>
        Ok(await suaService.BLXemBanSuaAsync(id, cancellationToken));

    [HttpPut("{id:guid}")]
    public async Task<IActionResult> Sua(Guid id, [FromBody] LoTrinhSuaDto dto, CancellationToken cancellationToken)
    {
        await suaService.BLSuaLoTrinhAsync(id, dto, cancellationToken);
        return NoContent();
    }

    /// <summary>
    /// Buổi tập trong các lộ trình mình tạo (kể cả tự tạo cho mình), từ <c>tu</c> đến <c>den</c> (<c>yyyy-MM-dd</c>, gồm cả hai đầu, tối
    /// đa 42 ngày).
    /// </summary>
    [HttpGet("lich-tap")]
    public async Task<ActionResult<LichTapDto>> XemLichTap(
        [FromQuery] string? tu, [FromQuery] string? den, CancellationToken cancellationToken) =>
        Ok(await lichTapService.BLXemLichTapAsync(tu, den, cancellationToken));

    /// <summary>
    /// Xóa một buổi tập từ ngày mai; <c>phien_ban</c> là phiên bản kế hoạch lúc tải lịch (lệch thì 409).
    /// </summary>
    [HttpDelete("{id:guid}/buoi-tap/{dongId:guid}")]
    public async Task<IActionResult> XoaBuoiTap(
        Guid id, Guid dongId, [FromQuery(Name = "phien_ban")] int phienBan, CancellationToken cancellationToken)
    {
        await lichTapService.BLXoaBuoiAsync(id, dongId, phienBan, cancellationToken);
        return NoContent();
    }

    /// <summary>
    /// Dời một buổi tập sang <c>ngay</c> và <c>gio</c> khác; trả dòng lịch mới (<c>dong_id</c>) và <c>phien_ban</c> mới để
    /// hoàn tác bằng một lần dời ngược.
    /// </summary>
    [HttpPost("{id:guid}/buoi-tap/{dongId:guid}/doi")]
    public async Task<ActionResult<BuoiDaDoiDto>> DoiBuoiTap(
        Guid id, Guid dongId, [FromBody] DoiBuoiDto dto, CancellationToken cancellationToken) =>
        Ok(await lichTapService.BLDoiBuoiAsync(id, dongId, dto, cancellationToken));

    [HttpGet("{id:guid}")]
    public async Task<ActionResult<LoTrinhChiTietDto>> Xem(Guid id, CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLXemLoTrinhAsync(id, cancellationToken));

    /// <summary><c>tu_ngay</c> (<c>yyyy-MM-dd</c>, mặc định hôm nay) và <c>so_ngay</c> (1 đến 31, mặc định 1).</summary>
    [HttpGet("{id:guid}/nhiem-vu")]
    public async Task<ActionResult<NhiemVuDanhSachDto>> XemNhiemVu(
        Guid id,
        [FromQuery(Name = "tu_ngay")] string? tuNgay,
        [FromQuery(Name = "so_ngay")] int? soNgay,
        CancellationToken cancellationToken) =>
        Ok(await nhiemVuService.BLLayNhiemVuAsync(id, tuNgay, soNgay, cancellationToken));

    [HttpPost("{id:guid}/check-in")]
    public async Task<ActionResult<CheckInDaLuuDto>> GuiCheckIn(
        Guid id, [FromBody] CheckInGuiDto dto, CancellationToken cancellationToken)
    {
        var daLuu = await checkInService.BLGuiCheckInAsync(id, dto, cancellationToken);
        return CreatedAtAction(nameof(CheckInController.Xem), "CheckIn", new { id = daLuu.id }, daLuu);
    }

    [HttpGet("{id:guid}/chi-so/{lichNhiemVuId:guid}")]
    public async Task<ActionResult<NhiemVuChiSoDto>> XemChiSo(
        Guid id, Guid lichNhiemVuId, CancellationToken cancellationToken) =>
        Ok(await chiSoService.BLXemNhiemVuChiSoAsync(id, lichNhiemVuId, cancellationToken));

    [HttpPut("{id:guid}/chi-so/{lichNhiemVuId:guid}")]
    public async Task<ActionResult<ChiSoDaLuuDto>> GhiChiSo(
        Guid id, Guid lichNhiemVuId, [FromBody] ChiSoGhiDto dto, CancellationToken cancellationToken) =>
        Ok(await chiSoService.BLGhiChiSoAsync(id, lichNhiemVuId, dto, cancellationToken));

    /// <summary><c>hoc_vien_id</c> bỏ trống là của người gọi.</summary>
    [HttpGet("{id:guid}/tien-do")]
    public async Task<ActionResult<TienDoDto>> XemTienDo(
        Guid id, [FromQuery(Name = "hoc_vien_id")] Guid? hocVienId, CancellationToken cancellationToken) =>
        Ok(await tienDoService.BLXemTienDoAsync(id, hocVienId, cancellationToken));

    /// <summary>
    /// <c>hoc_vien_id</c> bỏ trống: người quản lý thấy mọi thành viên, người khác thấy của mình. <c>loai</c>, <c>ket_qua</c>,
    /// <c>trang_thai</c> để lọc; <c>page</c>, <c>page_size</c> phân trang.
    /// </summary>
    [HttpGet("{id:guid}/lich-su-check-in")]
    public async Task<ActionResult<LichSuCheckInDto>> LayLichSuCheckIn(
        Guid id,
        [FromQuery(Name = "hoc_vien_id")] Guid? hocVienId,
        [FromQuery] string? loai,
        [FromQuery(Name = "ket_qua")] string? ketQua,
        [FromQuery(Name = "trang_thai")] string? trangThai,
        [FromQuery] PagingRequest request,
        CancellationToken cancellationToken) =>
        Ok(await tienDoService.BLLayLichSuCheckInAsync(
            id, hocVienId, new LichSuCheckInLocDto(loai, ketQua, trangThai), request, cancellationToken));

    /// <summary>Hoạt động gần đây của lộ trình, chỉ người quản lý xem; <c>page</c>, <c>page_size</c> phân trang.</summary>
    [HttpGet("{id:guid}/hoat-dong")]
    public async Task<ActionResult<TrangHoatDongLoTrinhDto>> LayHoatDong(
        Guid id, [FromQuery] PagingRequest request, CancellationToken cancellationToken) =>
        Ok(await hoatDongService.BLLayHoatDongAsync(id, request, cancellationToken));

    [HttpGet("{id:guid}/ke-hoach")]
    public async Task<ActionResult<KeHoachDto>> XemKeHoach(Guid id, CancellationToken cancellationToken) =>
        Ok(await loTrinhService.BLXemKeHoachAsync(id, cancellationToken));
}
