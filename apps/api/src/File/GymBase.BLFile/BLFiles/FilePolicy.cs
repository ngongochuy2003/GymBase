using System.Globalization;
using GymBase.BLFile.BLStorage;
using GymBase.Entities.Biz.Enums;
using GymBase.ModuleContracts.TepTin;

namespace GymBase.BLFile.BLFiles;

public enum LoaiFile
{
    Anh,
    Video,
    TaiLieu,
    AmThanh,
}

/// <summary>Luật upload của một <c>muc_dich</c>: cho loại file nào và mặc định công khai hay riêng tư.</summary>
public sealed record FileMucDichRule(string MucDich, IReadOnlySet<LoaiFile> Loai, CheDoTruyCap CheDoMacDinh);

/// <summary>
/// Một nơi duy nhất quyết định mục đích upload hợp lệ, MIME được phép, dung lượng tối đa và magic bytes. Quyền xem thật do
/// <see cref="IFileTruyCapPolicy"/> của đối tượng đích quyết định; <c>CheDoMacDinh</c> chỉ là gợi ý lưu trong <c>tep_tin</c>.
/// </summary>
public static class FilePolicy
{
    private static readonly HashSet<LoaiFile> ChiAnh = [LoaiFile.Anh];
    private static readonly HashSet<LoaiFile> ChiVideo = [LoaiFile.Video];
    private static readonly HashSet<LoaiFile> ChiAmThanh = [LoaiFile.AmThanh];
    private static readonly HashSet<LoaiFile> ChiTaiLieu = [LoaiFile.TaiLieu];
    private static readonly HashSet<LoaiFile> AnhVaVideo = [LoaiFile.Anh, LoaiFile.Video];

    private static readonly Dictionary<string, FileMucDichRule> Rules = new(StringComparer.OrdinalIgnoreCase)
    {
        ["avatar"] = new("avatar", ChiAnh, CheDoTruyCap.cong_khai),
        ["post"] = new("post", AnhVaVideo, CheDoTruyCap.cong_khai),
        ["gym_photo"] = new("gym_photo", ChiAnh, CheDoTruyCap.rieng_tu),
        ["progress"] = new("progress", ChiAnh, CheDoTruyCap.rieng_tu),
        ["check_in"] = new("check_in", AnhVaVideo, CheDoTruyCap.rieng_tu),
        // Ảnh món ăn và ảnh bài tập trong kế hoạch của lộ trình.
        ["lo_trinh"] = new("lo_trinh", ChiAnh, CheDoTruyCap.rieng_tu),
        ["tin_nhan_anh"] = new("tin_nhan_anh", ChiAnh, CheDoTruyCap.rieng_tu),
        ["tin_nhan_video"] = new("tin_nhan_video", ChiVideo, CheDoTruyCap.rieng_tu),
        ["tin_nhan_ghi_am"] = new("tin_nhan_ghi_am", ChiAmThanh, CheDoTruyCap.rieng_tu),
        [IChungChiPtLienKet.MucDich] = new(IChungChiPtLienKet.MucDich, ChiTaiLieu, CheDoTruyCap.rieng_tu),
    };

    private static readonly Dictionary<string, LoaiFile> MimeLoai = new(StringComparer.OrdinalIgnoreCase)
    {
        ["image/jpeg"] = LoaiFile.Anh,
        ["image/png"] = LoaiFile.Anh,
        ["image/webp"] = LoaiFile.Anh,
        ["image/heic"] = LoaiFile.Anh,
        ["image/heif"] = LoaiFile.Anh,
        ["video/mp4"] = LoaiFile.Video,
        ["video/quicktime"] = LoaiFile.Video,
        // Ghi âm của app: AAC trong hộp m4a.
        ["audio/mp4"] = LoaiFile.AmThanh,
        ["application/pdf"] = LoaiFile.TaiLieu,
    };

    public static IEnumerable<string> CacMucDich => Rules.Keys;

    /// <summary>
    /// Trạng thái xử lý nền ngay sau khi xác nhận: ảnh JPEG, PNG, WebP cần bỏ EXIF và tính blurhash. HEIC và HEIF chưa giải mã được nên giữ
    /// nguyên (app đã đổi sang JPEG khi nén); video cần lấy khung hình đầu làm ảnh xem trước; PDF không cần.
    /// </summary>
    public static TrangThaiXuLyTepTin TrangThaiXuLyBanDau(string mime) =>
        mime is "image/jpeg" or "image/png" or "image/webp" or "video/mp4" or "video/quicktime"
            ? TrangThaiXuLyTepTin.cho_xu_ly
            : TrangThaiXuLyTepTin.khong_can;

    /// <summary>Loại tệp worker nền xử lý được: ảnh JPEG, PNG, WebP và video MP4, MOV.</summary>
    public static bool CoTheXuLyNen(string mime) =>
        mime is "image/jpeg" or "image/png" or "image/webp" or "video/mp4" or "video/quicktime";

    /// <summary>Key của ảnh xem trước nhỏ đi kèm một tệp ảnh hoặc video.</summary>
    public static string KeyAnhXemTruoc(string s3Key) => $"{s3Key}.thumb.jpg";

    /// <summary>Key tạm app POST vào. Sau confirm file được copy sang <c>tep_tin.s3_key</c> (hoặc vùng cách ly) nên form upload còn hạn không đè được file đã kiểm.</summary>
    public static string KeyTam(Guid fileId) => $"tmp/{fileId}";

    /// <summary>Key vùng chờ kiểm duyệt (quarantine) trên bucket private; chỉ chuyển sang <c>s3_key</c> phát hành sau khi duyệt.</summary>
    public static string KeyCachLy(string s3Key) => $"quarantine/{s3Key}";

    /// <summary>Áp dụng kiểm duyệt AI V1 cho toàn bộ ảnh và video (không quét PDF chứng chỉ và file ghi âm).</summary>
    public static bool CanKiemDuyetAi(string? mime) =>
        PhanLoai(mime) is LoaiFile.Anh or LoaiFile.Video;

    /// <summary>Đuôi tệp theo MIME (có dấu chấm), để key và URL có đuôi: app đoán ảnh hay video theo đuôi URL.</summary>
    public static string DuoiTep(string mime) => mime switch
    {
        "image/jpeg" => ".jpg",
        "image/png" => ".png",
        "image/webp" => ".webp",
        "image/heic" => ".heic",
        "image/heif" => ".heif",
        "video/mp4" => ".mp4",
        "video/quicktime" => ".mov",
        "audio/mp4" => ".m4a",
        "application/pdf" => ".pdf",
        _ => string.Empty,
    };

    public static bool TryGetRule(string? mucDich, out FileMucDichRule rule)
    {
        rule = null!;
        return !string.IsNullOrWhiteSpace(mucDich) && Rules.TryGetValue(mucDich.Trim(), out rule!);
    }

    /// <summary>Bỏ tham số (<c>; charset=...</c>) và chữ hoa của MIME; trả null nếu trống.</summary>
    public static string? ChuanHoaMime(string? mime)
    {
        if (string.IsNullOrWhiteSpace(mime))
        {
            return null;
        }

        var semicolon = mime.IndexOf(';');
        var core = semicolon >= 0 ? mime[..semicolon] : mime;
        return core.Trim().ToLowerInvariant();
    }

    public static LoaiFile? PhanLoai(string? mime) =>
        mime != null && MimeLoai.TryGetValue(mime, out var loai) ? loai : null;

    /// <summary>Câu báo người dùng khi mục đích của <paramref name="rule"/> không nhận loại tệp này.</summary>
    public static string CauLoaiKhongNhan(string? mime, FileMucDichRule rule)
    {
        const string dauAnh = "image/";
        if (PhanLoai(mime) is not null)
        {
            return $"Chỉ chọn được {string.Join(" hoặc ", rule.Loai.Order().Select(TenLoai))}.";
        }

        return mime?.StartsWith(dauAnh, StringComparison.Ordinal) == true
            ? $"Chưa hỗ trợ ảnh {mime[dauAnh.Length..].ToUpperInvariant()}."
            : "Chưa hỗ trợ loại tệp này.";
    }

    /// <summary>Câu báo người dùng khi tệp lớn hơn <paramref name="toiDa"/> byte, ví dụ "Ảnh tối đa 10 MB.".</summary>
    public static string CauQuaDungLuong(LoaiFile loai, long toiDa)
    {
        var ten = TenLoai(loai);
        return string.Create(CultureInfo.InvariantCulture, $"{char.ToUpperInvariant(ten[0])}{ten[1..]} tối đa {toiDa / (1024 * 1024d):0.#} MB.");
    }

    private static string TenLoai(LoaiFile loai) => loai switch
    {
        LoaiFile.Anh => "ảnh",
        LoaiFile.Video => "video",
        LoaiFile.AmThanh => "tệp ghi âm",
        _ => "tệp PDF",
    };

    public static long DungLuongToiDa(LoaiFile loai, StorageOptions options) => loai switch
    {
        LoaiFile.Anh => options.MaxImageBytes,
        LoaiFile.Video => options.MaxVideoBytes,
        LoaiFile.AmThanh => options.MaxAudioBytes,
        _ => options.MaxDocumentBytes,
    };

    /// <summary>Số byte đầu cần đọc để kiểm <see cref="KhopMagicBytes"/>.</summary>
    public const int SoByteKiemMagic = 16;

    /// <summary>Nội dung thật có đúng là loại đã khai báo không (không tin MIME của client).</summary>
    public static bool KhopMagicBytes(string mime, ReadOnlySpan<byte> head)
    {
        if (head.Length < 12)
        {
            return false;
        }

        return mime switch
        {
            "image/jpeg" => head[0] == 0xFF && head[1] == 0xD8 && head[2] == 0xFF,
            "image/png" => head[..8].SequenceEqual(new byte[] { 0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A }),
            "image/webp" => head[..4].SequenceEqual("RIFF"u8) && head[8..12].SequenceEqual("WEBP"u8),
            "image/heic" or "image/heif" => CoFtyp(head) && DauHeic(head[8..12]),
            "video/mp4" or "video/quicktime" or "audio/mp4" => CoFtyp(head),
            "application/pdf" => head[..4].SequenceEqual("%PDF"u8),
            _ => false,
        };
    }

    private static bool CoFtyp(ReadOnlySpan<byte> head) => head[4..8].SequenceEqual("ftyp"u8);

    private static bool DauHeic(ReadOnlySpan<byte> brand) =>
        brand.StartsWith("hei"u8) || brand.StartsWith("hev"u8) || brand.SequenceEqual("mif1"u8) || brand.SequenceEqual("msf1"u8);
}
