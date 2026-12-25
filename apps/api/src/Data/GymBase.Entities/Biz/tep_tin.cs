using GymBase.Base.Entities;
using GymBase.Entities.Biz.Enums;

namespace GymBase.Entities.Biz;

/// <summary>
/// Metadata của file trên Amazon S3. Database không chứa binary.
/// </summary>
public sealed class tep_tin : BaseEntity
{
    public Guid nguoi_tai_len_id { get; set; }

    /// <summary>Null lúc mới xin upload.</summary>
    public LoaiDoiTuongTepTin? loai_doi_tuong { get; set; }

    /// <summary>Id bản ghi sở hữu, không có khóa ngoại; service kiểm tra.</summary>
    public Guid? doi_tuong_id { get; set; }

    /// <summary>Phân biệt file cùng đối tượng, ví dụ anh_dai_dien, chung_chi_pt. Danh sách chưa chốt.</summary>
    public string? muc_dich { get; set; }

    public string s3_bucket { get; set; } = string.Empty;

    /// <summary>Object key trên S3, không phải URL. Unique, phân biệt hoa thường.</summary>
    public string s3_key { get; set; } = string.Empty;

    public string? ten_tep_goc { get; set; }

    public string loai_mime { get; set; } = string.Empty;

    /// <summary>Kích thước đã xác minh từ S3.</summary>
    public long kich_thuoc_byte { get; set; }

    public CheDoTruyCap che_do_truy_cap { get; set; }

    public TrangThaiTepTin trang_thai { get; set; }

    /// <summary>Thứ tự ảnh hoặc video trong đối tượng.</summary>
    public int? thu_tu_hien_thi { get; set; }

    /// <summary>Lúc đăng ký upload (UTC).</summary>
    public DateTime ngay_tao { get; set; }

    /// <summary>Lúc backend kiểm tra object trên S3 xong (UTC).</summary>
    public DateTime? ngay_xac_nhan { get; set; }

    /// <summary>Tiến độ xử lý nền (bỏ EXIF, blurhash). Xem <see cref="TrangThaiXuLyTepTin"/>.</summary>
    public TrangThaiXuLyTepTin trang_thai_xu_ly { get; set; } = TrangThaiXuLyTepTin.khong_can;

    /// <summary>Lúc một worker nhận việc (UTC); việc `dang_xu_ly` quá lâu coi như worker đã chết và được nhận lại.</summary>
    public DateTime? ngay_bat_dau_xu_ly { get; set; }

    /// <summary>Chuỗi blurhash của ảnh, để app vẽ bản mờ trong lúc tải ảnh. Có sau khi xử lý nền xong.</summary>
    public string? blurhash { get; set; }

    /// <summary>
    /// Đã có ảnh xem trước nhỏ (ảnh thu nhỏ, hoặc khung hình đầu của video) ở key <c>{s3_key}.thumb.jpg</c>. Tệp cũ hoặc tệp
    /// xử lý lỗi thì false và app dùng bản gốc.
    /// </summary>
    public bool co_anh_xem_truoc { get; set; }

    /// <summary>Trạng thái tiền kiểm và hậu kiểm. Mặc định <c>khong_can</c> cho tệp cũ hoặc PDF/audio.</summary>
    public TrangThaiKiemDuyet trang_thai_kiem_duyet { get; set; } = TrangThaiKiemDuyet.khong_can;

    /// <summary>ETag hoặc hash của bản tệp cố định tại thời điểm confirm, tránh job cũ duyệt bản mới.</summary>
    public string? object_version_hash { get; set; }

    /// <summary>Thời lượng video (giây) xác minh bởi ffprobe; null với ảnh/PDF.</summary>
    public double? thoi_luong_giay { get; set; }

    /// <summary>Chiều rộng media (pixel) sau khi chuẩn hóa.</summary>
    public int? chieu_rong { get; set; }

    /// <summary>Chiều cao media (pixel) sau khi chuẩn hóa.</summary>
    public int? chieu_cao { get; set; }

    /// <summary>Mã lý do theo nhóm chính sách khi bị từ chối hoặc gỡ bỏ.</summary>
    public string? ma_ly_do_kiem_duyet { get; set; }

    /// <summary>Thời điểm tệp được duyệt phát hành (UTC).</summary>
    public DateTime? ngay_duyet { get; set; }
}
