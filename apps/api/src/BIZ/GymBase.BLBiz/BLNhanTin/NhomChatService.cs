using GymBase.Base.Crud;
using GymBase.Base.Exceptions;
using GymBase.DLBiz.Contract.DLLoTrinh;
using GymBase.DLBiz.Contract.DLNhanTin;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.CuocGoi;
using GymBase.ModuleContracts.NhanTin;
using GymBase.ModuleContracts.Realtime;
using GymBase.ModuleContracts.ThongBao;
using Microsoft.Extensions.Logging;

namespace GymBase.BLBiz.BLNhanTin;

/// <summary>
/// Nhóm chat của Lộ trình nhóm: tự có khi lộ trình là nhóm, thành viên đi theo trạng thái trong lộ trình
/// (docs/architecture/nhan-tin-goi-dien.md, mục 1.4). Nhóm lộ trình gọi vào đây mỗi khi thành viên đổi.
/// </summary>
public sealed class NhomChatService(
    ILoTrinhRepository loTrinhRepository,
    ICuocTroChuyenRepository cuocTroChuyenRepository,
    IThongBaoTao thongBaoTao,
    IRealtimePublisher realtimePublisher,
    ICuocGoiDongKhiChan cuocGoiDongKhiChan,
    IGiaoDich giaoDich,
    TimeProvider timeProvider,
    ILogger<NhomChatService> logger) : INhomChatLoTrinh
{
    /// <summary>Số người tối đa trong một Nhóm chat, tính cả PT (49 học viên và PT).</summary>
    internal const int ThanhVienToiDa = 50;

    private const string LoaiThayDoiThanhVien = "thanh_vien";

    private sealed record KetQuaDongBo(Guid CuocTroChuyenId, bool CoNguoiVao, IReadOnlyList<Guid> NguoiConLai, IReadOnlyList<Guid> NguoiVuaRoi);

    private DateTime UtcNow => timeProvider.GetUtcNow().UtcDateTime;

    public async Task BLDongBoThanhVienAsync(Guid loTrinhId, CancellationToken ct = default)
    {
        var loTrinh = await loTrinhRepository.DLGetByIdAsync(loTrinhId, ct);
        if (loTrinh is not { loai_lo_trinh: LoaiLoTrinh.nhom, pt_id: { } ptId })
        {
            return;
        }

        var hocViens = (await loTrinhRepository.DLFindThanhVienAsync([loTrinhId], ct))
            .Where(t => t.trang_thai is TrangThaiThanhVien.tham_gia or TrangThaiThanhVien.da_ket_thuc)
            .OrderBy(t => t.ngay_phan_hoi)
            .ThenBy(t => t.Id)
            .Select(t => t.hoc_vien_id)
            .ToList();
        // PT đứng đầu để nhóm đầy thì người bị bỏ là học viên vào sau.
        List<Guid> canCo = [ptId, .. hocViens.Where(id => id != ptId)];

        KetQuaDongBo ketQua;
        try
        {
            ketQua = await giaoDich.ExecuteAsync(c => DongBoAsync(loTrinh, ptId, canCo, c), ct);
        }
        catch (ConflictException)
        {
            // Hai lời mời được chấp nhận cùng lúc: request kia vừa tạo nhóm (unique lo_trinh_id). Làm lại, lần này thấy nhóm đó.
            ketQua = await giaoDich.ExecuteAsync(c => DongBoAsync(loTrinh, ptId, canCo, c), ct);
        }

        // Người vừa rời nhóm mà nhóm đang gọi thì bị đuổi khỏi phòng gọi (lỗi chỉ ghi log bên trong).
        foreach (var taiKhoanId in ketQua.NguoiVuaRoi)
        {
            await cuocGoiDongKhiChan.BLDuoiKhiRoiNhomAsync(ketQua.CuocTroChuyenId, taiKhoanId, ct);
        }

        if (!ketQua.CoNguoiVao)
        {
            return;
        }

        // Phát sau COMMIT, chỉ cho người còn trong nhóm; lỗi phát chỉ ghi log (app tải lại danh sách hội thoại).
        foreach (var taiKhoanId in ketQua.NguoiConLai)
        {
            try
            {
                await realtimePublisher.PhatAsync(
                    taiKhoanId,
                    SuKienRealtime.HoiThoaiThayDoi,
                    new HoiThoaiThayDoiSuKien(ketQua.CuocTroChuyenId, LoaiThayDoiThanhVien),
                    ct);
            }
            catch (Exception ex) when (ex is not OperationCanceledException)
            {
                logger.LogWarning(ex, "Không phát được {SuKien} cho tài khoản {TaiKhoanId}.", SuKienRealtime.HoiThoaiThayDoi, taiKhoanId);
            }
        }
    }

    private async Task<KetQuaDongBo> DongBoAsync(lo_trinh loTrinh, Guid ptId, List<Guid> canCo, CancellationToken ct)
    {
        var now = UtcNow;
        var nhom = await cuocTroChuyenRepository.DLFindByLoTrinhIdAsync(loTrinh.Id, ct);
        var moiTao = nhom is null;
        if (nhom is null)
        {
            nhom = new cuoc_tro_chuyen
            {
                Id = Guid.CreateVersion7(),
                loai_cuoc_tro_chuyen = LoaiCuocTroChuyen.nhom,
                ten_nhom = loTrinh.ten_lo_trinh,
                lo_trinh_id = loTrinh.Id,
                trang_thai_hoi_thoai = TrangThaiHoiThoai.da_chap_nhan,
                nguoi_khoi_tao_id = ptId,
                ngay_chap_nhan = now,
                ngay_tao = now,
                ngay_cap_nhat = now,
            };
            await cuocTroChuyenRepository.DLInsertAsync(nhom, ct);
        }

        // Khóa dòng hội thoại (cộng 0): người vào nhóm ghi đúng số tin cuối tại lúc vào, không lệch với tin đang gửi.
        var thuTuHienTai = await cuocTroChuyenRepository.DLCapSoThuTuAsync(nhom.Id, 0, ct);
        var tatCa = await cuocTroChuyenRepository.DLGetTatCaThanhVienAsync(nhom.Id, ct);
        var daCoDong = tatCa.Select(t => t.tai_khoan_id).ToHashSet();
        var canCoSet = canCo.ToHashSet();

        var nguoiRoi = tatCa.Where(t => t.ngay_roi is null && !canCoSet.Contains(t.tai_khoan_id)).ToList();
        var nguoiVuaRoi = new List<Guid>();
        foreach (var tv in nguoiRoi)
        {
            if (await cuocTroChuyenRepository.DLRoiAsync(nhom.Id, tv.tai_khoan_id, now, ct))
            {
                nguoiVuaRoi.Add(tv.tai_khoan_id);
                // Push chưa gửi của người vừa rời bị hủy: không báo tin của nhóm mà họ không còn xem được.
                await thongBaoTao.BLHuyChoGuiTheoDoiTuongAsync(tv.tai_khoan_id, "tin_nhan", nhom.Id, ct);
            }
        }

        var soDangO = tatCa.Count(t => t.ngay_roi is null) - nguoiRoi.Count;
        var coNguoiVao = moiTao;
        foreach (var taiKhoanId in canCo.Where(id => !daCoDong.Contains(id)))
        {
            if (soDangO >= ThanhVienToiDa)
            {
                logger.LogWarning(
                    "Nhóm chat của lộ trình {LoTrinhId} đã đủ {SoNguoi} người, không thêm được tài khoản {TaiKhoanId}.",
                    loTrinh.Id, ThanhVienToiDa, taiKhoanId);
                continue;
            }

            await cuocTroChuyenRepository.DLThemThanhVienAsync(
                new thanh_vien_cuoc_tro_chuyen
                {
                    cuoc_tro_chuyen_id = nhom.Id,
                    tai_khoan_id = taiKhoanId,
                    ngay_tham_gia = now,
                    // PT thấy trọn lịch sử; học viên chỉ thấy tin từ lúc vào.
                    thu_tu_vao = taiKhoanId == ptId ? 0 : thuTuHienTai,
                },
                ct);
            soDangO++;
            coNguoiVao = true;
        }

        var conLai = (await cuocTroChuyenRepository.DLGetThanhVienAsync(nhom.Id, ct)).Select(t => t.tai_khoan_id).ToList();
        return new KetQuaDongBo(nhom.Id, coNguoiVao, conLai, nguoiVuaRoi);
    }
}
