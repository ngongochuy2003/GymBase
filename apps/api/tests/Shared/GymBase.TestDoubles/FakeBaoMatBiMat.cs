using GymBase.Base.Auth;

namespace GymBase.TestDoubles;

/// <summary>Không mã hóa thật, chỉ gắn tiền tố để thấy được giá trị đã qua bước mã hóa.</summary>
public sealed class FakeBaoMatBiMat : IBaoMatBiMat
{
    private const string TienTo = "ma-hoa:";

    public string MaHoa(string giaTri) => TienTo + giaTri;

    public string? GiaiMa(string daMaHoa) =>
        daMaHoa.StartsWith(TienTo, StringComparison.Ordinal) ? daMaHoa[TienTo.Length..] : null;
}
