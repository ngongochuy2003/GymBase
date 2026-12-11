namespace GymBase.ModuleContracts.TepTin;

/// <summary>
/// Gắn các file đã upload (qua <c>/files/upload-url</c> và <c>/files/{id}/confirm</c>) vào một đối tượng (bài viết, ...). Nhóm Biz dùng
/// hợp đồng này để không phải tham chiếu BLFile; hiện thực nằm ở BLFile và được host đăng ký.
/// </summary>
public interface IFileLienKet
{
    /// <summary>
    /// Gắn <paramref name="fileIds"/> (theo đúng thứ tự, đánh <c>thu_tu_hien_thi</c> từ 1) vào đối tượng <paramref name="doiTuongId"/>.
    /// Gọi trước khi lưu đối tượng để file sai thì không tạo đối tượng dở.
    /// </summary>
    /// <param name="loaiDoiTuong">Giá trị <c>tep_tin.loai_doi_tuong</c> (snake_case), ví dụ <c>bai_viet</c>.</param>
    /// <param name="mucDichChoPhep">Các <c>muc_dich</c> file được mang; file khác mục đích bị từ chối.</param>
    /// <exception cref="GymBase.Base.Exceptions.ValidationFailedException">
    /// Có file không tồn tại, không phải của <paramref name="nguoiDungId"/>, chưa upload xong, đã gắn nơi khác, sai mục đích, hoặc bị trùng.
    /// </exception>
    Task BLGanAsync(
        Guid nguoiDungId,
        IReadOnlyCollection<Guid> fileIds,
        string loaiDoiTuong,
        Guid doiTuongId,
        IReadOnlyCollection<string> mucDichChoPhep,
        CancellationToken ct = default);

    /// <summary>
    /// Như <see cref="BLGanAsync"/> nhưng nhận thêm file đang gắn vào <paramref name="nguon"/>, để chuyển file từ bản nháp sang
    /// đối tượng thật hoặc lưu lại chính bản nháp đó.
    /// </summary>
    Task BLGanLaiAsync(
        Guid nguoiDungId,
        IReadOnlyCollection<Guid> fileIds,
        string loaiDoiTuong,
        Guid doiTuongId,
        IReadOnlyCollection<string> mucDichChoPhep,
        DoiTuongTep nguon,
        CancellationToken ct = default);

    /// <summary>
    /// Gỡ khỏi <paramref name="doiTuong"/> mọi file mang <paramref name="mucDich"/> không nằm trong <paramref name="giuLaiIds"/>.
    /// File gỡ ra trở về trạng thái chưa gắn, để job dọn file xóa nếu không được dùng lại.
    /// </summary>
    Task BLGoAsync(
        DoiTuongTep doiTuong, string mucDich, IReadOnlyCollection<Guid> giuLaiIds, CancellationToken ct = default);

    /// <summary>
    /// Gỡ đúng các file <paramref name="fileIds"/> đang gắn vào <paramref name="doiTuong"/>; file khác của đối tượng giữ nguyên.
    /// Dùng khi hoàn tác phần vừa gắn mà đối tượng có thể đang được request khác ghi.
    /// </summary>
    Task BLGoTepAsync(DoiTuongTep doiTuong, IReadOnlyCollection<Guid> fileIds, CancellationToken ct = default);

    /// <summary>
    /// Chép các file đang gắn vào <paramref name="nguon"/> thành file mới, chưa gắn vào đâu, của <paramref name="nguoiDungId"/>.
    /// Dùng khi soạn đối tượng mới từ một đối tượng cũ: mỗi file chỉ gắn được vào một đối tượng. File không gắn vào nguồn thì
    /// bỏ qua. Bản chép tính vào hạn mức tải lên trong ngày như file tải lên.
    /// </summary>
    /// <returns>Id file cũ sang id bản chép.</returns>
    /// <exception cref="GymBase.Base.Exceptions.BusinessRuleException">Vượt hạn mức tải lên trong ngày.</exception>
    Task<IReadOnlyDictionary<Guid, Guid>> BLSaoChepAsync(
        Guid nguoiDungId, DoiTuongTep nguon, IReadOnlyCollection<Guid> fileIds, CancellationToken ct = default);

    /// <summary>Id các file mang <paramref name="mucDich"/> đang gắn vào <paramref name="doiTuong"/>, mới nhất trước.</summary>
    Task<IReadOnlyList<Guid>> BLLayTepAsync(DoiTuongTep doiTuong, string mucDich, CancellationToken ct = default);
}

/// <summary>Đối tượng sở hữu file: <c>tep_tin.loai_doi_tuong</c> (snake_case) và <c>doi_tuong_id</c>.</summary>
public sealed record DoiTuongTep(string Loai, Guid Id);
