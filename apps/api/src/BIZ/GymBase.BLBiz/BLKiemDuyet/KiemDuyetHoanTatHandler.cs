using GymBase.DLBiz.Contract;
using GymBase.DLBiz.Contract.DLHoSoNguoiDung;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.KiemDuyet;
using GymBase.ModuleContracts.ThongBao;
using Microsoft.Extensions.Logging;

namespace GymBase.BLBiz.BLKiemDuyet;

/// <summary>
/// Đồng bộ trạng thái đối tượng nghiệp vụ (<c>bai_viet</c>, <c>ho_so_nguoi_dung</c>) khi tệp ảnh/video hoàn tất kiểm duyệt.
/// </summary>
public sealed class KiemDuyetHoanTatHandler(
    IBaiVietRepository baiViets,
    IHoSoNguoiDungRepository hoSos,
    ILogger<KiemDuyetHoanTatHandler> logger,
    IThongBaoTao thongBaos) : IKiemDuyetHoanTatHandler
{
    public async Task BLXuLyKetQuaKiemDuyetAsync(SuKienKiemDuyetTepTin suKien, CancellationToken ct = default)
    {
        if (!suKien.DoiTuongId.HasValue)
        {
            return;
        }

        var doiTuongId = suKien.DoiTuongId.Value;

        if (string.Equals(suKien.LoaiDoiTuong, nameof(LoaiDoiTuongTepTin.bai_viet), StringComparison.OrdinalIgnoreCase))
        {
            var baiViet = await baiViets.DLGetByIdAsync(doiTuongId, ct);
            if (baiViet == null)
            {
                return;
            }

            if (suKien.TrangThaiKiemDuyetMoi == nameof(TrangThaiKiemDuyet.da_duyet)
                && baiViet.trang_thai == TrangThaiBaiViet.cho_kiem_duyet)
            {
                baiViet.trang_thai = TrangThaiBaiViet.da_dang;
                await baiViets.DLUpdateAsync(baiViet, ct);
                logger.LogInformation("Đã mở hiển thị bài viết {BaiVietId} sau khi tệp {FileId} được duyệt.", baiViet.Id, suKien.TepTinId);
            }
            else if (suKien.TrangThaiKiemDuyetMoi is nameof(TrangThaiKiemDuyet.bi_go) or nameof(TrangThaiKiemDuyet.tu_choi)
                     && baiViet.trang_thai is TrangThaiBaiViet.da_dang or TrangThaiBaiViet.cho_kiem_duyet)
            {
                if (baiViet.trang_thai == TrangThaiBaiViet.da_dang)
                {
                    baiViet.trang_thai = TrangThaiBaiViet.an;
                    await baiViets.DLUpdateAsync(baiViet, ct);
                    logger.LogInformation("Đã ẩn bài viết {BaiVietId} do tệp {FileId} chuyển trạng thái {Status}.", baiViet.Id, suKien.TepTinId, suKien.TrangThaiKiemDuyetMoi);
                }

                // Mỗi bài báo một lần, dù có nhiều tệp bị từ chối.
                await thongBaos.BLTaoAsync(
                    new TaoThongBaoRequest(
                        baiViet.tac_gia_id, nameof(LoaiThongBao.he_thong), "Một bài viết của bạn không được hiển thị",
                        "Ảnh hoặc video trong bài vi phạm tiêu chuẩn cộng đồng.", nameof(LoaiDoiTuongTepTin.bai_viet), baiViet.Id,
                        $"kiem_duyet:{baiViet.Id}"),
                    ct);
            }
        }
        else if (string.Equals(suKien.LoaiDoiTuong, nameof(LoaiDoiTuongTepTin.ho_so_nguoi_dung), StringComparison.OrdinalIgnoreCase)
                 && string.Equals(suKien.MucDich, "avatar", StringComparison.OrdinalIgnoreCase))
        {
            var hoSo = await hoSos.DLFindByTaiKhoanIdAsync(doiTuongId, ct);
            if (hoSo == null || hoSo.anh_dai_dien_cho_duyet_tep_tin_id != suKien.TepTinId)
            {
                return;
            }

            if (suKien.TrangThaiKiemDuyetMoi == nameof(TrangThaiKiemDuyet.da_duyet))
            {
                hoSo.anh_dai_dien_tep_tin_id = suKien.TepTinId;
                hoSo.anh_dai_dien_cho_duyet_tep_tin_id = null;
                await hoSos.DLUpsertAsync(hoSo, null, null, null, ct);
            }
            else if (suKien.TrangThaiKiemDuyetMoi is nameof(TrangThaiKiemDuyet.tu_choi) or nameof(TrangThaiKiemDuyet.bi_go))
            {
                hoSo.anh_dai_dien_cho_duyet_tep_tin_id = null;
                await hoSos.DLUpsertAsync(hoSo, null, null, null, ct);
            }
        }
    }
}
