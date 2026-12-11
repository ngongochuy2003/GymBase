-- Seed người dùng và kết bạn cho development/test (lộ trình cần PT mời học viên từ danh sách bạn bè).
-- KHÔNG chạy trên production.
--
-- Tạo 4 PT (3 đã xác minh, 1 đang chờ xét), 10 học viên và các quan hệ kết bạn ở đủ trạng thái.
-- Mọi tài khoản đăng nhập bằng email bên dưới, mật khẩu: GymBase@123
--
--   Email                         Vai trò          Ghi chú
--   pt.ducanh@gymbase.test        PT, đã xác minh  6 bạn học viên + bạn với PT Thu Hà; 1 lời mời đến, 1 lời mời đi, 1 lần bị từ chối
--   pt.minhkhoi@gymbase.test      PT, đã xác minh  4 bạn; 1 người đã hủy kết bạn (Bảo Ngọc)
--   pt.thuha@gymbase.test         PT và học viên   bạn với PT Đức Anh, 2 bạn học viên
--   pt.quocbao@gymbase.test       PT, đang xét     2 bạn, dùng để thử PT chưa xác minh
--   hv.minhquan@gymbase.test ...  Học viên         hv.thanhdat tắt "cho phép kết bạn"
--
-- Chạy lại được nhiều lần: tài khoản và hồ sơ được ghi đè theo ID cố định (tiền tố 00000000-5eed-), không xóa nên
-- không vướng dữ liệu đã tạo sau (lộ trình, bài viết...). Riêng ket_ban giữa các tài khoản seed bị xóa rồi tạo lại.
--
-- Muốn tài khoản thật của mình làm bạn với PT Đức Anh và PT Minh Khôi: điền email vào @email_cua_toi.

SET NAMES utf8mb4;

SET @email_cua_toi = NULL;  -- ví dụ 'ten@gmail.com'

SET @bay_gio = UTC_TIMESTAMP(6);
-- Băm theo PasswordHasher của ASP.NET Identity (PBKDF2-HMACSHA512, 600000 vòng) cho mật khẩu GymBase@123.
SET @mat_khau_hash = 'AQAAAAIACSfAAAAAEB8sYq3RWoHHBiVnmPtKnQiplmZUpjDXoQdww+SkSxZSI1sxHNoT1tMHtbF+3aWWYA==';

SET @mt_tang_co = (SELECT Id FROM danh_muc WHERE muc_luc_ma = 'muc_tieu_tap_luyen/tang_co');
SET @mt_giam_mo = (SELECT Id FROM danh_muc WHERE muc_luc_ma = 'muc_tieu_tap_luyen/giam_mo');
SET @mt_duy_tri = (SELECT Id FROM danh_muc WHERE muc_luc_ma = 'muc_tieu_tap_luyen/duy_tri');
SET @mt_tang_suc_ben = (SELECT Id FROM danh_muc WHERE muc_luc_ma = 'muc_tieu_tap_luyen/tang_suc_ben');
SET @mt_linh_hoat = (SELECT Id FROM danh_muc WHERE muc_luc_ma = 'muc_tieu_tap_luyen/linh_hoat');
SET @td_moi_bat_dau = (SELECT Id FROM danh_muc WHERE muc_luc_ma = 'trinh_do_tap/moi_bat_dau');
SET @td_co_nen_tang = (SELECT Id FROM danh_muc WHERE muc_luc_ma = 'trinh_do_tap/co_nen_tang');
SET @td_lau_nam = (SELECT Id FROM danh_muc WHERE muc_luc_ma = 'trinh_do_tap/lau_nam');

START TRANSACTION;

-- 1. Tài khoản
INSERT INTO tai_khoan
  (Id, ten_dang_nhap, ho_ten, email, so_dien_thoai, vai_tro, dang_hoat_dong, mat_khau_hash, ngay_tao, nguoi_tao,
   is_dang_nhap_lan_dau)
VALUES
  ('00000000-5eed-7000-8000-000000000101', NULL, 'Trần Đức Anh', 'pt.ducanh@gymbase.test', '0901000101', 'User', 1, @mat_khau_hash, @bay_gio, NULL, 0),
  ('00000000-5eed-7000-8000-000000000102', NULL, 'Nguyễn Minh Khôi', 'pt.minhkhoi@gymbase.test', '0901000102', 'User', 1, @mat_khau_hash, @bay_gio, NULL, 0),
  ('00000000-5eed-7000-8000-000000000103', NULL, 'Lê Thu Hà', 'pt.thuha@gymbase.test', '0901000103', 'User', 1, @mat_khau_hash, @bay_gio, NULL, 0),
  ('00000000-5eed-7000-8000-000000000104', NULL, 'Phạm Quốc Bảo', 'pt.quocbao@gymbase.test', '0901000104', 'User', 1, @mat_khau_hash, @bay_gio, NULL, 0),
  ('00000000-5eed-7000-8000-000000000111', NULL, 'Lê Minh Quân', 'hv.minhquan@gymbase.test', '0902000111', 'User', 1, @mat_khau_hash, @bay_gio, NULL, 0),
  ('00000000-5eed-7000-8000-000000000112', NULL, 'Nguyễn Mai Anh', 'hv.maianh@gymbase.test', '0902000112', 'User', 1, @mat_khau_hash, @bay_gio, NULL, 0),
  ('00000000-5eed-7000-8000-000000000113', NULL, 'Trần Bảo Ngọc', 'hv.baongoc@gymbase.test', '0902000113', 'User', 1, @mat_khau_hash, @bay_gio, NULL, 0),
  ('00000000-5eed-7000-8000-000000000114', NULL, 'Hoàng Gia Huy', 'hv.giahuy@gymbase.test', '0902000114', 'User', 1, @mat_khau_hash, @bay_gio, NULL, 0),
  ('00000000-5eed-7000-8000-000000000115', NULL, 'Vũ Thảo Linh', 'hv.thaolinh@gymbase.test', '0902000115', 'User', 1, @mat_khau_hash, @bay_gio, NULL, 0),
  ('00000000-5eed-7000-8000-000000000116', NULL, 'Đỗ Tuấn Kiệt', 'hv.tuankiet@gymbase.test', '0902000116', 'User', 1, @mat_khau_hash, @bay_gio, NULL, 0),
  ('00000000-5eed-7000-8000-000000000117', NULL, 'Bùi Khánh Vy', 'hv.khanhvy@gymbase.test', '0902000117', 'User', 1, @mat_khau_hash, @bay_gio, NULL, 0),
  ('00000000-5eed-7000-8000-000000000118', NULL, 'Phan Đức Long', 'hv.duclong@gymbase.test', '0902000118', 'User', 1, @mat_khau_hash, @bay_gio, NULL, 0),
  ('00000000-5eed-7000-8000-000000000119', NULL, 'Đặng Hồng Nhung', 'hv.hongnhung@gymbase.test', '0902000119', 'User', 1, @mat_khau_hash, @bay_gio, NULL, 0),
  ('00000000-5eed-7000-8000-000000000120', NULL, 'Ngô Thành Đạt', 'hv.thanhdat@gymbase.test', '0902000120', 'User', 1, @mat_khau_hash, @bay_gio, NULL, 0)
AS moi
ON DUPLICATE KEY UPDATE
  ho_ten = moi.ho_ten, email = moi.email, so_dien_thoai = moi.so_dien_thoai, vai_tro = moi.vai_tro,
  dang_hoat_dong = moi.dang_hoat_dong, mat_khau_hash = moi.mat_khau_hash, is_dang_nhap_lan_dau = moi.is_dang_nhap_lan_dau,
  ngay_chinh_sua = @bay_gio;

-- 2. Hồ sơ
INSERT INTO ho_so_nguoi_dung
  (tai_khoan_id, loai_nguoi_dung, ten_hien_thi, gioi_thieu, gioi_tinh, ngay_sinh, ten_nguoi_dung, muc_tieu_tap_luyen_id,
   trinh_do_tap_id, che_do_hien_thi, cho_phep_ket_ban, cho_phep_theo_doi, cong_khai_chi_so, ngay_tao, nguoi_tao)
VALUES
  ('00000000-5eed-7000-8000-000000000101', 'pt', 'Trần Đức Anh', 'Huấn luyện viên tăng cơ và dinh dưỡng, 6 năm kinh nghiệm.', 'nam', '1992-04-12', 'pt_ducanh', NULL, NULL, 'cong_khai', 1, 1, 0, @bay_gio, NULL),
  ('00000000-5eed-7000-8000-000000000102', 'pt', 'Nguyễn Minh Khôi', 'Chuyên giảm mỡ và cải thiện vóc dáng.', 'nam', '1995-09-03', 'pt_minhkhoi', NULL, NULL, 'cong_khai', 1, 1, 0, @bay_gio, NULL),
  ('00000000-5eed-7000-8000-000000000103', 'ca_hai', 'Lê Thu Hà', 'Vừa là PT dinh dưỡng, vừa đang tập theo lộ trình riêng.', 'nu', '1997-01-20', 'pt_thuha', NULL, NULL, 'cong_khai', 1, 1, 0, @bay_gio, NULL),
  ('00000000-5eed-7000-8000-000000000104', 'pt', 'Phạm Quốc Bảo', 'PT mới, hồ sơ đang chờ xác minh.', 'nam', '1999-06-15', 'pt_quocbao', NULL, NULL, 'cong_khai', 1, 1, 0, @bay_gio, NULL),
  ('00000000-5eed-7000-8000-000000000111', 'hoc_vien', 'Lê Minh Quân', NULL, 'nam', '2001-03-08', 'hv_minhquan', @mt_tang_co, @td_co_nen_tang, 'cong_khai', 1, 1, 0, @bay_gio, NULL),
  ('00000000-5eed-7000-8000-000000000112', 'hoc_vien', 'Nguyễn Mai Anh', NULL, 'nu', '2000-11-22', 'hv_maianh', @mt_giam_mo, @td_moi_bat_dau, 'cong_khai', 1, 1, 0, @bay_gio, NULL),
  ('00000000-5eed-7000-8000-000000000113', 'hoc_vien', 'Trần Bảo Ngọc', NULL, 'nu', '1998-07-14', 'hv_baongoc', @mt_giam_mo, @td_co_nen_tang, 'cong_khai', 1, 1, 0, @bay_gio, NULL),
  ('00000000-5eed-7000-8000-000000000114', 'hoc_vien', 'Hoàng Gia Huy', NULL, 'nam', '2002-02-02', 'hv_giahuy', @mt_tang_co, @td_moi_bat_dau, 'cong_khai', 1, 1, 0, @bay_gio, NULL),
  ('00000000-5eed-7000-8000-000000000115', 'hoc_vien', 'Vũ Thảo Linh', NULL, 'nu', '1999-12-30', 'hv_thaolinh', @mt_duy_tri, @td_lau_nam, 'cong_khai', 1, 1, 0, @bay_gio, NULL),
  ('00000000-5eed-7000-8000-000000000116', 'hoc_vien', 'Đỗ Tuấn Kiệt', NULL, 'nam', '1996-05-19', 'hv_tuankiet', @mt_tang_suc_ben, @td_co_nen_tang, 'cong_khai', 1, 1, 0, @bay_gio, NULL),
  ('00000000-5eed-7000-8000-000000000117', 'hoc_vien', 'Bùi Khánh Vy', NULL, 'nu', '2003-08-25', 'hv_khanhvy', @mt_linh_hoat, @td_moi_bat_dau, 'cong_khai', 1, 1, 0, @bay_gio, NULL),
  ('00000000-5eed-7000-8000-000000000118', 'hoc_vien', 'Phan Đức Long', NULL, 'nam', '1994-10-10', 'hv_duclong', @mt_tang_co, @td_lau_nam, 'cong_khai', 1, 1, 0, @bay_gio, NULL),
  ('00000000-5eed-7000-8000-000000000119', 'hoc_vien', 'Đặng Hồng Nhung', NULL, 'nu', '2000-04-04', 'hv_hongnhung', @mt_giam_mo, @td_moi_bat_dau, 'cong_khai', 1, 1, 0, @bay_gio, NULL),
  ('00000000-5eed-7000-8000-000000000120', 'hoc_vien', 'Ngô Thành Đạt', NULL, 'nam', '1997-09-09', 'hv_thanhdat', @mt_duy_tri, @td_co_nen_tang, 'cong_khai', 0, 1, 0, @bay_gio, NULL)
AS moi
ON DUPLICATE KEY UPDATE
  loai_nguoi_dung = moi.loai_nguoi_dung, ten_hien_thi = moi.ten_hien_thi, gioi_thieu = moi.gioi_thieu,
  gioi_tinh = moi.gioi_tinh, ngay_sinh = moi.ngay_sinh, ten_nguoi_dung = moi.ten_nguoi_dung,
  muc_tieu_tap_luyen_id = moi.muc_tieu_tap_luyen_id, trinh_do_tap_id = moi.trinh_do_tap_id,
  che_do_hien_thi = moi.che_do_hien_thi, cho_phep_ket_ban = moi.cho_phep_ket_ban,
  cho_phep_theo_doi = moi.cho_phep_theo_doi, cong_khai_chi_so = moi.cong_khai_chi_so, ngay_chinh_sua = @bay_gio;

-- 3. Phần hồ sơ PT
INSERT INTO ho_so_pt
  (ho_so_id, chuyen_mon, so_nam_kinh_nghiem, hinh_thuc_huan_luyen, trang_thai_xac_minh, ngay_xac_minh, nguoi_xac_minh_id,
   ly_do_tu_choi, ngay_tao, nguoi_tao)
VALUES
  ('00000000-5eed-7000-8000-000000000101', '["tang_co","dinh_duong"]', 6, 'ca_hai', 'da_xac_minh', @bay_gio, NULL, NULL, @bay_gio, NULL),
  ('00000000-5eed-7000-8000-000000000102', '["giam_mo","cai_thien_voc_dang"]', 4, 'offline', 'da_xac_minh', @bay_gio, NULL, NULL, @bay_gio, NULL),
  ('00000000-5eed-7000-8000-000000000103', '["dinh_duong","phuc_hoi_chuc_nang"]', 3, 'online', 'da_xac_minh', @bay_gio, NULL, NULL, @bay_gio, NULL),
  ('00000000-5eed-7000-8000-000000000104', '["tang_co"]', 1, 'offline', 'dang_xem_xet', NULL, NULL, NULL, @bay_gio, NULL)
AS moi
ON DUPLICATE KEY UPDATE
  chuyen_mon = moi.chuyen_mon, so_nam_kinh_nghiem = moi.so_nam_kinh_nghiem,
  hinh_thuc_huan_luyen = moi.hinh_thuc_huan_luyen, trang_thai_xac_minh = moi.trang_thai_xac_minh,
  ngay_xac_minh = moi.ngay_xac_minh, ly_do_tu_choi = moi.ly_do_tu_choi, ngay_chinh_sua = @bay_gio;

-- 4. Kết bạn: xóa quan hệ giữa các tài khoản seed (và với @email_cua_toi), rồi tạo lại.
SET @id_cua_toi = (SELECT Id FROM tai_khoan WHERE email = LOWER(@email_cua_toi));

DELETE FROM ket_ban
WHERE (nguoi_gui_id LIKE '00000000-5eed-%' AND nguoi_nhan_id LIKE '00000000-5eed-%')
   OR (@id_cua_toi IS NOT NULL AND (
        (nguoi_gui_id = @id_cua_toi AND nguoi_nhan_id IN ('00000000-5eed-7000-8000-000000000101', '00000000-5eed-7000-8000-000000000102'))
     OR (nguoi_nhan_id = @id_cua_toi AND nguoi_gui_id IN ('00000000-5eed-7000-8000-000000000101', '00000000-5eed-7000-8000-000000000102'))));

INSERT INTO ket_ban (Id, nguoi_gui_id, nguoi_nhan_id, trang_thai, ngay_gui, ngay_phan_hoi, ngay_huy_ket_ban)
VALUES
  ('00000000-5eed-7000-8000-000000000901', '00000000-5eed-7000-8000-000000000101', '00000000-5eed-7000-8000-000000000111', 'da_chap_nhan', UTC_TIMESTAMP(6) - INTERVAL 30 DAY, UTC_TIMESTAMP(6) - INTERVAL 29 DAY, NULL),
  ('00000000-5eed-7000-8000-000000000902', '00000000-5eed-7000-8000-000000000112', '00000000-5eed-7000-8000-000000000101', 'da_chap_nhan', UTC_TIMESTAMP(6) - INTERVAL 28 DAY, UTC_TIMESTAMP(6) - INTERVAL 28 DAY, NULL),
  ('00000000-5eed-7000-8000-000000000903', '00000000-5eed-7000-8000-000000000101', '00000000-5eed-7000-8000-000000000113', 'da_chap_nhan', UTC_TIMESTAMP(6) - INTERVAL 25 DAY, UTC_TIMESTAMP(6) - INTERVAL 24 DAY, NULL),
  ('00000000-5eed-7000-8000-000000000904', '00000000-5eed-7000-8000-000000000101', '00000000-5eed-7000-8000-000000000114', 'da_chap_nhan', UTC_TIMESTAMP(6) - INTERVAL 20 DAY, UTC_TIMESTAMP(6) - INTERVAL 20 DAY, NULL),
  ('00000000-5eed-7000-8000-000000000905', '00000000-5eed-7000-8000-000000000115', '00000000-5eed-7000-8000-000000000101', 'da_chap_nhan', UTC_TIMESTAMP(6) - INTERVAL 18 DAY, UTC_TIMESTAMP(6) - INTERVAL 17 DAY, NULL),
  ('00000000-5eed-7000-8000-000000000906', '00000000-5eed-7000-8000-000000000101', '00000000-5eed-7000-8000-000000000116', 'da_chap_nhan', UTC_TIMESTAMP(6) - INTERVAL 15 DAY, UTC_TIMESTAMP(6) - INTERVAL 14 DAY, NULL),
  ('00000000-5eed-7000-8000-000000000907', '00000000-5eed-7000-8000-000000000103', '00000000-5eed-7000-8000-000000000101', 'da_chap_nhan', UTC_TIMESTAMP(6) - INTERVAL 40 DAY, UTC_TIMESTAMP(6) - INTERVAL 39 DAY, NULL),
  ('00000000-5eed-7000-8000-000000000908', '00000000-5eed-7000-8000-000000000117', '00000000-5eed-7000-8000-000000000101', 'cho_phan_hoi', UTC_TIMESTAMP(6) - INTERVAL 2 DAY, NULL, NULL),
  ('00000000-5eed-7000-8000-000000000909', '00000000-5eed-7000-8000-000000000101', '00000000-5eed-7000-8000-000000000118', 'cho_phan_hoi', UTC_TIMESTAMP(6) - INTERVAL 1 DAY, NULL, NULL),
  ('00000000-5eed-7000-8000-000000000910', '00000000-5eed-7000-8000-000000000101', '00000000-5eed-7000-8000-000000000119', 'tu_choi', UTC_TIMESTAMP(6) - INTERVAL 10 DAY, UTC_TIMESTAMP(6) - INTERVAL 9 DAY, NULL),
  ('00000000-5eed-7000-8000-000000000911', '00000000-5eed-7000-8000-000000000102', '00000000-5eed-7000-8000-000000000111', 'da_chap_nhan', UTC_TIMESTAMP(6) - INTERVAL 22 DAY, UTC_TIMESTAMP(6) - INTERVAL 21 DAY, NULL),
  ('00000000-5eed-7000-8000-000000000912', '00000000-5eed-7000-8000-000000000112', '00000000-5eed-7000-8000-000000000102', 'da_chap_nhan', UTC_TIMESTAMP(6) - INTERVAL 19 DAY, UTC_TIMESTAMP(6) - INTERVAL 19 DAY, NULL),
  ('00000000-5eed-7000-8000-000000000913', '00000000-5eed-7000-8000-000000000102', '00000000-5eed-7000-8000-000000000117', 'da_chap_nhan', UTC_TIMESTAMP(6) - INTERVAL 12 DAY, UTC_TIMESTAMP(6) - INTERVAL 11 DAY, NULL),
  ('00000000-5eed-7000-8000-000000000914', '00000000-5eed-7000-8000-000000000118', '00000000-5eed-7000-8000-000000000102', 'da_chap_nhan', UTC_TIMESTAMP(6) - INTERVAL 9 DAY, UTC_TIMESTAMP(6) - INTERVAL 8 DAY, NULL),
  ('00000000-5eed-7000-8000-000000000915', '00000000-5eed-7000-8000-000000000102', '00000000-5eed-7000-8000-000000000113', 'da_huy_ket_ban', UTC_TIMESTAMP(6) - INTERVAL 35 DAY, UTC_TIMESTAMP(6) - INTERVAL 34 DAY, UTC_TIMESTAMP(6) - INTERVAL 5 DAY),
  ('00000000-5eed-7000-8000-000000000916', '00000000-5eed-7000-8000-000000000103', '00000000-5eed-7000-8000-000000000114', 'da_chap_nhan', UTC_TIMESTAMP(6) - INTERVAL 16 DAY, UTC_TIMESTAMP(6) - INTERVAL 15 DAY, NULL),
  ('00000000-5eed-7000-8000-000000000917', '00000000-5eed-7000-8000-000000000115', '00000000-5eed-7000-8000-000000000103', 'da_chap_nhan', UTC_TIMESTAMP(6) - INTERVAL 14 DAY, UTC_TIMESTAMP(6) - INTERVAL 14 DAY, NULL),
  ('00000000-5eed-7000-8000-000000000918', '00000000-5eed-7000-8000-000000000104', '00000000-5eed-7000-8000-000000000111', 'da_chap_nhan', UTC_TIMESTAMP(6) - INTERVAL 6 DAY, UTC_TIMESTAMP(6) - INTERVAL 5 DAY, NULL),
  ('00000000-5eed-7000-8000-000000000919', '00000000-5eed-7000-8000-000000000119', '00000000-5eed-7000-8000-000000000104', 'da_chap_nhan', UTC_TIMESTAMP(6) - INTERVAL 4 DAY, UTC_TIMESTAMP(6) - INTERVAL 4 DAY, NULL);

INSERT INTO ket_ban (Id, nguoi_gui_id, nguoi_nhan_id, trang_thai, ngay_gui, ngay_phan_hoi, ngay_huy_ket_ban)
SELECT UUID(), pt.Id, @id_cua_toi, 'da_chap_nhan', @bay_gio - INTERVAL 3 DAY, @bay_gio - INTERVAL 3 DAY, NULL
FROM tai_khoan pt
WHERE @id_cua_toi IS NOT NULL AND pt.Id IN ('00000000-5eed-7000-8000-000000000101', '00000000-5eed-7000-8000-000000000102');

COMMIT;

-- Kiểm tra: danh sách bạn của từng PT seed.
SELECT hs.ten_hien_thi AS pt,
       COUNT(*) AS so_ban,
       GROUP_CONCAT(ban.ten_hien_thi ORDER BY ban.ten_hien_thi SEPARATOR ', ') AS ban_be
FROM ket_ban kb
JOIN ho_so_nguoi_dung hs ON hs.tai_khoan_id IN (kb.nguoi_gui_id, kb.nguoi_nhan_id)
JOIN ho_so_nguoi_dung ban ON ban.tai_khoan_id IN (kb.nguoi_gui_id, kb.nguoi_nhan_id) AND ban.tai_khoan_id <> hs.tai_khoan_id
WHERE kb.trang_thai = 'da_chap_nhan'
  AND hs.tai_khoan_id IN ('00000000-5eed-7000-8000-000000000101', '00000000-5eed-7000-8000-000000000102', '00000000-5eed-7000-8000-000000000103', '00000000-5eed-7000-8000-000000000104')
GROUP BY hs.ten_hien_thi;
