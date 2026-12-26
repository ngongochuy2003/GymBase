-- Seed tài khoản quản trị cho development/test, để đăng nhập web admin.
-- KHÔNG chạy trên production.
--
--   Email                  Vai trò   Mật khẩu
--   admin@gymbase.test     Admin     GymBase@123
--
-- Chạy độc lập và chạy lại được: tài khoản được ghi đè theo ID cố định (tiền tố 00000000-5eed-).

SET NAMES utf8mb4;

SET @bay_gio = UTC_TIMESTAMP(6);
-- Cùng bản băm với 01-nguoi-dung-ket-ban.sql.
SET @mat_khau_hash = 'AQAAAAIACSfAAAAAEB8sYq3RWoHHBiVnmPtKnQiplmZUpjDXoQdww+SkSxZSI1sxHNoT1tMHtbF+3aWWYA==';

INSERT INTO tai_khoan
  (Id, ten_dang_nhap, ho_ten, email, so_dien_thoai, vai_tro, dang_hoat_dong, mat_khau_hash, ngay_tao, nguoi_tao,
   is_dang_nhap_lan_dau)
VALUES
  ('00000000-5eed-7000-8000-000000000001', NULL, 'Quản trị viên', 'admin@gymbase.test', NULL, 'Admin', 1, @mat_khau_hash, @bay_gio, NULL, 0)
AS moi
ON DUPLICATE KEY UPDATE
  ho_ten = moi.ho_ten, email = moi.email, vai_tro = moi.vai_tro, dang_hoat_dong = moi.dang_hoat_dong,
  mat_khau_hash = moi.mat_khau_hash, is_dang_nhap_lan_dau = moi.is_dang_nhap_lan_dau, ngay_chinh_sua = @bay_gio;
