namespace GymBase.DLDI.Contract.DLDanhMuc;

/// <summary>Số mục của một loại danh mục: đang dùng và tổng cộng.</summary>
public sealed record SoMucDanhMuc(string MaDinhDanh, int DangDung, int Tong);
