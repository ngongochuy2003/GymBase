namespace GymBase.DLAuth.Contract.DLTaiKhoan;

/// <summary>Số tài khoản: tổng, đang bị khóa, là Admin.</summary>
public sealed record SoLieuTaiKhoan(int Tong, int BiKhoa, int QuanTri);
