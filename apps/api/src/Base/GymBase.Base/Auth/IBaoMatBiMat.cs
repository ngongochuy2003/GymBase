namespace GymBase.Base.Auth;

/// <summary>Mã hóa bí mật trước khi lưu database (khóa TOTP), để lộ database không lộ luôn bí mật.</summary>
public interface IBaoMatBiMat
{
    string MaHoa(string giaTri);

    /// <summary>null nếu chuỗi hỏng hoặc khóa mã hóa đã đổi.</summary>
    string? GiaiMa(string daMaHoa);
}
