using GymBase.Base.Crud;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.DLBiz.Contract.DLCuocGoi;

public interface ICuocGoiRepository : IBaseRepository<cuoc_goi>
{
    /// <summary>Cuộc gọi chưa kết thúc của hội thoại (tối đa một); null là không có.</summary>
    Task<cuoc_goi?> DLFindSongAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken);

    Task<cuoc_goi?> DLFindByClientKeyAsync(Guid nguoiGoiId, Guid maClient, CancellationToken cancellationToken);

    /// <summary>
    /// Tài khoản đang ở trong một cuộc gọi chưa kết thúc (đang nói hoặc đang được đổ chuông).
    /// </summary>
    Task<bool> DLExistsDangBanAsync(Guid taiKhoanId, CancellationToken cancellationToken);

    /// <summary>Số cuộc gọi tài khoản đã bắt đầu từ mốc <paramref name="tuNgay"/> trở đi (mọi kết quả).</summary>
    Task<int> DLCountBatDauTuAsync(Guid nguoiGoiId, DateTime tuNgay, CancellationToken cancellationToken);

    /// <summary>Cuộc gọi còn đổ chuông mà <c>ngay_het_han</c> không lớn hơn <paramref name="now"/>, cũ nhất trước.</summary>
    Task<IReadOnlyList<cuoc_goi>> DLGetQuaHanAsync(DateTime now, int limit, CancellationToken cancellationToken);

    /// <summary>
    /// <c>UPDATE ... SET trang_thai = dang_goi WHERE Id = ? AND trang_thai = do_chuong AND ngay_het_han &gt; now</c>. False là
    /// 0 dòng: đã có người xử lý trước, hoặc đã quá hạn đổ chuông.
    /// </summary>
    Task<bool> DLChuyenDangGoiAsync(Guid id, DateTime now, CancellationToken cancellationToken);

    /// <summary>
    /// <c>UPDATE ... SET trang_thai = ket_thuc, ket_qua = ? WHERE Id = ? AND trang_thai = tu</c>. False là 0 dòng:
    /// cuộc gọi không còn ở trạng thái <paramref name="tu"/> (đã bị bên kia xử lý trước).
    /// </summary>
    Task<bool> DLKetThucAsync(
        Guid id,
        TrangThaiCuocGoi tu,
        KetQuaCuocGoi ketQua,
        DateTime now,
        CancellationToken cancellationToken);

    Task DLThemThanhVienAsync(cuoc_goi_thanh_vien thanhVien, CancellationToken cancellationToken);

    Task<IReadOnlyList<cuoc_goi_thanh_vien>> DLGetThanhVienAsync(Guid cuocGoiId, CancellationToken cancellationToken);

    /// <summary>
    /// Người đang đổ chuông vào phòng: <c>dang_do_chuong</c> thành <c>da_vao</c>. False khi người đó không còn đổ chuông.
    /// </summary>
    /// <exception cref="GymBase.Base.Exceptions.ConflictException">Người đó đã ở (da_vao) trong một cuộc gọi khác.</exception>
    Task<bool> DLVaoAsync(
        Guid cuocGoiId,
        Guid taiKhoanId,
        Guid? thietBiId,
        DateTime now,
        CancellationToken cancellationToken);

    /// <summary>
    /// Khi cuộc gọi kết thúc: người đang ở (da_vao) thành <c>da_roi</c>, người còn đổ chuông thành
    /// <paramref name="trangThaiNguoiChuaVao"/>.
    /// </summary>
    Task DLKetThucThanhVienAsync(
        Guid cuocGoiId,
        TrangThaiThanhVienCuocGoi trangThaiNguoiChuaVao,
        DateTime now,
        CancellationToken cancellationToken);

    /// <summary>Cuộc gọi đang nói (<c>dang_goi</c>), bắt đầu nói sớm nhất trước.</summary>
    Task<IReadOnlyList<cuoc_goi>> DLGetDangGoiAsync(int limit, CancellationToken cancellationToken);

    /// <summary>
    /// Mọi cuộc gọi chưa kết thúc mà cả hai tài khoản đều là thành viên (cuộc 1-1 giữa hai người, và cả cuộc gọi nhóm hai người cùng
    /// ở trong); người gọi tự lọc theo loại hội thoại.
    /// </summary>
    Task<IReadOnlyList<cuoc_goi>> DLGetSongGiuaAsync(Guid taiKhoanA, Guid taiKhoanB, CancellationToken cancellationToken);

    /// <summary>Thêm nhiều thành viên bằng một lần ghi (gọi nhóm: tối đa 50 người một cuộc).</summary>
    /// <exception cref="GymBase.Base.Exceptions.ConflictException">Một người đã có dòng trong cuộc gọi này.</exception>
    Task DLThemNhieuThanhVienAsync(IReadOnlyCollection<cuoc_goi_thanh_vien> thanhViens, CancellationToken cancellationToken);

    /// <summary>
    /// Đưa một người vào phòng của cuộc gọi nhóm, từ bất kỳ trạng thái nào (đang đổ chuông, nhỡ, từ chối, đã rời) hoặc chưa có dòng
    /// (người tắt chuông nhóm, vào muộn): đặt <c>da_vao</c>, thiết bị, <c>ngay_vao</c>, xóa <c>ngay_roi</c> và mốc mất kết nối.
    /// </summary>
    /// <exception cref="GymBase.Base.Exceptions.ConflictException">Người đó đã ở (da_vao) trong một cuộc gọi khác.</exception>
    Task DLThamGiaAsync(Guid cuocGoiId, Guid taiKhoanId, Guid? thietBiId, DateTime now, CancellationToken cancellationToken);

    /// <summary>Người đang ở hoặc đang đổ chuông rời cuộc gọi: thành <c>da_roi</c>. False khi người đó không ở các trạng thái đó.</summary>
    Task<bool> DLRoiAsync(Guid cuocGoiId, Guid taiKhoanId, DateTime now, CancellationToken cancellationToken);

    /// <summary>
    /// Chuyển một người từ <paramref name="tu"/> sang <paramref name="den"/> (và đặt <c>ngay_roi</c>); dùng cho từ chối trong cuộc
    /// gọi nhóm. False là 0 dòng: người đó không còn ở <paramref name="tu"/>.
    /// </summary>
    Task<bool> DLChuyenThanhVienAsync(
        Guid cuocGoiId,
        Guid taiKhoanId,
        TrangThaiThanhVienCuocGoi tu,
        TrangThaiThanhVienCuocGoi den,
        DateTime now,
        CancellationToken cancellationToken);

    /// <summary>
    /// Cuộc gọi nhóm đã có người nghe thì chuông dừng: mọi người còn <c>dang_do_chuong</c> thành <c>nho</c> (vẫn Tham gia được).
    /// Không tính là bận ở cuộc khác.
    /// </summary>
    Task DLDungChuongAsync(Guid cuocGoiId, CancellationToken cancellationToken);

    /// <summary>Trong số <paramref name="taiKhoanIds"/>, những người đang ở (da_vao) trong một cuộc gọi chưa kết thúc.</summary>
    Task<IReadOnlyCollection<Guid>> DLGetDangNoiAsync(IReadOnlyCollection<Guid> taiKhoanIds, CancellationToken cancellationToken);

    /// <summary>
    /// Ghi <c>mat_ket_noi_luc</c> cho người đang ở (da_vao) trong cuộc đang nói, chỉ khi chưa có mốc (giữ mốc đầu tiên khi webhook đến
    /// trùng). False là 0 dòng: không còn ở trạng thái đó hoặc đã có mốc.
    /// </summary>
    Task<bool> DLSetMatKetNoiAsync(Guid cuocGoiId, Guid taiKhoanId, DateTime luc, CancellationToken cancellationToken);

    /// <summary>Xóa <c>mat_ket_noi_luc</c> khi người đó nối lại. False là không có mốc để xóa.</summary>
    Task<bool> DLClearMatKetNoiAsync(Guid cuocGoiId, Guid taiKhoanId, CancellationToken cancellationToken);

    /// <summary>
    /// Người đang ở (da_vao) trong cuộc đang nói mà <c>mat_ket_noi_luc</c> không lớn hơn <paramref name="truocLuc"/>, cũ nhất trước.
    /// </summary>
    Task<IReadOnlyList<cuoc_goi_thanh_vien>> DLGetMatKetNoiQuaHanAsync(DateTime truocLuc, int limit, CancellationToken cancellationToken);
}
