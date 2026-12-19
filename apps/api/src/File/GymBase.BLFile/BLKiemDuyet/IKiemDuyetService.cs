namespace GymBase.BLFile.BLKiemDuyet;

public interface IKiemDuyetService
{
    Task<TrangThaiKiemDuyetDto> BLLayTrangThaiAsync(Guid nguoiDungId, Guid tepTinId, CancellationToken ct = default);

    Task<KhieuNaiKetQuaDto> BLGuiKhieuNaiAsync(
        Guid nguoiDungId, Guid tepTinId, GuiKhieuNaiRequestDto request, CancellationToken ct = default);

    Task<HangChoKiemDuyetResultDto> BLLayHangChoAsync(HangChoKiemDuyetQueryDto query, CancellationToken ct = default);

    Task<ChiTietKiemDuyetAdminDto> BLLayChiTietChoAdminAsync(Guid adminId, Guid tepTinId, CancellationToken ct = default);

    Task<TrangThaiKiemDuyetDto> BLQuyetDinhAdminAsync(
        Guid adminId, Guid tepTinId, QuyetDinhKiemDuyetRequestDto request, CancellationToken ct = default);

    Task<ThongKeKiemDuyetDto> BLLayThongKeAsync(CancellationToken ct = default);
}
