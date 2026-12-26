-- Seed dữ liệu cho mọi màn của web quản trị, để development/test xem được số liệu thật qua API.
-- KHÔNG chạy trên production.
--
-- Cần chạy trước: 01-nguoi-dung-ket-ban.sql, 03-bai-viet.sql, 05-quan-tri.sql (nên có cả 02 và 04).
-- Chạy lại được nhiều lần: chỉ xóa và tạo lại dòng có ID cố định của file này (tiền tố 00000000-5eed-7000-8000-, số
-- 08xxxx); tài khoản được ghi đè. Tài khoản, bài viết tạo thật không bị đụng tới. Ngày tính từ hôm nay.
-- Chạy lại 03-bai-viet.sql thì chạy lại file này, vì 03 xóa mọi bài viết.
--
-- Tài khoản mới đăng nhập bằng email @gymbase.test, cùng mật khẩu với các tài khoản seed khác.

SET NAMES utf8mb4;

SET @bay_gio = UTC_TIMESTAMP(6);
SET @p = '00000000-5eed-7000-8000-';
SET @admin = CONCAT(@p, '000000000001');
-- Cùng bản băm với 01-nguoi-dung-ket-ban.sql.
SET @mat_khau_hash = 'AQAAAAIACSfAAAAAEB8sYq3RWoHHBiVnmPtKnQiplmZUpjDXoQdww+SkSxZSI1sxHNoT1tMHtbF+3aWWYA==';

START TRANSACTION;

-- 0. Dọn dữ liệu cũ của file này, con trước cha sau
SET @tu = CONCAT(@p, '000000080000'), @den = CONCAT(@p, '000000089999');
DELETE FROM lich_su_chinh_sua WHERE Id BETWEEN @tu AND @den;
DELETE FROM dot_thong_bao WHERE Id BETWEEN @tu AND @den;
DELETE FROM bao_cao_vi_pham WHERE Id BETWEEN @tu AND @den;
DELETE FROM khieu_nai_kiem_duyet WHERE tep_tin_id BETWEEN @tu AND @den;
DELETE FROM ket_qua_kiem_duyet WHERE tep_tin_id BETWEEN @tu AND @den;
DELETE FROM chung_chi_pt WHERE Id BETWEEN @tu AND @den;
DELETE FROM lo_trinh_thanh_vien WHERE Id BETWEEN @tu AND @den;
DELETE FROM lo_trinh WHERE Id BETWEEN @tu AND @den;
DELETE FROM tuong_tac_bai_viet WHERE Id BETWEEN @tu AND @den AND tuong_tac_cha_id IS NOT NULL;
DELETE FROM tuong_tac_bai_viet WHERE Id BETWEEN @tu AND @den OR bai_viet_id BETWEEN @tu AND @den;
DELETE FROM bai_viet WHERE Id BETWEEN @tu AND @den;
DELETE FROM tep_tin WHERE Id BETWEEN @tu AND @den;
DELETE FROM tai_khoan_goi WHERE Id BETWEEN @tu AND @den;
DELETE FROM phien_dang_nhap WHERE Id BETWEEN @tu AND @den;
DELETE FROM thiet_bi WHERE Id BETWEEN @tu AND @den;

-- 1. Tài khoản và hồ sơ: [số, họ tên, tên người dùng, loại, giới tính, ngày sinh, mục tiêu, trình độ, đăng ký cách đây (ngày), lý do khóa]
DROP TEMPORARY TABLE IF EXISTS tmp_nguoi;
CREATE TEMPORARY TABLE tmp_nguoi (
  so INT PRIMARY KEY, ho_ten VARCHAR(100), ten_nd VARCHAR(30), loai VARCHAR(12), gioi_tinh VARCHAR(14), ngay_sinh DATE,
  muc_tieu VARCHAR(40), trinh_do VARCHAR(40), ngay_truoc INT, ly_do_khoa VARCHAR(500)
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;
INSERT INTO tmp_nguoi VALUES
  (301, 'Đinh Hoàng Nam',     'pt_hoangnam',   'pt',       'nam', '1993-02-18', NULL, NULL, 24, NULL),
  (302, 'Võ Thị Kim Ngân',    'pt_kimngan',    'pt',       'nu',  '1996-08-09', NULL, NULL, 9,  NULL),
  (303, 'Lương Thế Vinh',     'pt_thevinh',    'pt',       'nam', '1990-12-01', NULL, NULL, 6,  NULL),
  (304, 'Tạ Phương Thảo',     'pt_phuongthao', 'ca_hai',   'nu',  '1998-05-27', 'duy_tri', 'lau_nam', 4, NULL),
  (305, 'Mai Xuân Trường',    'pt_xuantruong', 'pt',       'nam', '1994-10-14', NULL, NULL, 18, NULL),
  (306, 'Hồ Ngọc Ánh',        'pt_ngocanh',    'pt',       'nu',  '1995-03-30', NULL, NULL, 41, NULL),
  (311, 'Nguyễn Hải Đăng',    'hv_haidang',    'hoc_vien', 'nam', '2002-01-11', 'tang_co',      'moi_bat_dau', 28, NULL),
  (312, 'Trịnh Thu Trang',    'hv_thutrang',   'hoc_vien', 'nu',  '1999-04-21', 'giam_mo',      'moi_bat_dau', 26, NULL),
  (313, 'Cao Minh Tuấn',      'hv_minhtuan',   'hoc_vien', 'nam', '1997-06-06', 'tang_co',      'co_nen_tang', 23, NULL),
  (314, 'Lý Bích Phương',     'hv_bichphuong', 'hoc_vien', 'nu',  '2001-09-17', 'giam_mo',      'co_nen_tang', 21, NULL),
  (315, 'Dương Quang Hiếu',   'hv_quanghieu',  'hoc_vien', 'nam', '1992-11-25', 'tang_suc_ben', 'co_nen_tang', 19, NULL),
  (316, 'Nguyễn Thanh Tâm',   'hv_thanhtam',   'hoc_vien', 'nu',  '2000-07-07', 'linh_hoat',    'moi_bat_dau', 16, NULL),
  (317, 'Phùng Anh Khoa',     'hv_anhkhoa',    'hoc_vien', 'nam', '2003-03-15', 'tang_co',      'moi_bat_dau', 14, NULL),
  (318, 'Trần Diệu Linh',     'hv_dieulinh',   'hoc_vien', 'nu',  '1998-12-12', 'giam_mo',      'co_nen_tang', 12, NULL),
  (319, 'Lê Văn Phúc',        'hv_vanphuc',    'hoc_vien', 'nam', '1989-08-19', 'duy_tri',      'lau_nam',     11, 'Đăng quảng cáo thực phẩm chức năng nhiều lần dù đã được nhắc.'),
  (320, 'Hoàng Yến Nhi',      'hv_yennhi',     'hoc_vien', 'nu',  '2002-10-02', 'giam_mo',      'moi_bat_dau', 8,  NULL),
  (321, 'Bùi Đức Thịnh',      'hv_ducthinh',   'hoc_vien', 'nam', '1995-05-05', 'tang_co',      'co_nen_tang', 7,  NULL),
  (322, 'Đoàn Mỹ Duyên',      'hv_myduyen',    'hoc_vien', 'nu',  '2001-02-28', 'linh_hoat',    'moi_bat_dau', 5,  NULL),
  (323, 'Vương Tấn Phát',     'hv_tanphat',    'hoc_vien', 'nam', '1996-09-23', 'tang_suc_ben', 'lau_nam',     3,  NULL),
  (324, 'Nguyễn Hà My',       'hv_hamy',       'hoc_vien', 'nu',  '2003-06-18', 'giam_mo',      'moi_bat_dau', 2,  NULL),
  (325, 'Phạm Trung Kiên',    'hv_trungkien',  'hoc_vien', 'nam', '2000-01-29', 'tang_co',      'moi_bat_dau', 1,  NULL),
  (326, 'Tài khoản ảo 01',    'hv_taikhoanao', 'hoc_vien', 'khac','2000-01-01', NULL,           NULL,          13, 'Mạo danh huấn luyện viên để xin chuyển khoản.');

INSERT INTO tai_khoan
  (Id, ho_ten, email, so_dien_thoai, vai_tro, dang_hoat_dong, mat_khau_hash, ngay_tao, is_dang_nhap_lan_dau, ly_do_khoa, ngay_khoa)
SELECT CONCAT(@p, LPAD(n.so, 12, '0')), n.ho_ten, CONCAT(REPLACE(n.ten_nd, '_', '.'), '@gymbase.test'), CONCAT('0903000', n.so),
       'User', n.ly_do_khoa IS NULL, @mat_khau_hash, @bay_gio - INTERVAL n.ngay_truoc DAY, 0,
       n.ly_do_khoa, IF(n.ly_do_khoa IS NULL, NULL, @bay_gio - INTERVAL 2 DAY)
FROM tmp_nguoi n
ON DUPLICATE KEY UPDATE
  ho_ten = VALUES(ho_ten), email = VALUES(email), so_dien_thoai = VALUES(so_dien_thoai), dang_hoat_dong = VALUES(dang_hoat_dong),
  mat_khau_hash = VALUES(mat_khau_hash), ngay_tao = VALUES(ngay_tao), ly_do_khoa = VALUES(ly_do_khoa), ngay_khoa = VALUES(ngay_khoa);

INSERT INTO ho_so_nguoi_dung
  (tai_khoan_id, loai_nguoi_dung, ten_hien_thi, gioi_tinh, ngay_sinh, ten_nguoi_dung, muc_tieu_tap_luyen_id, trinh_do_tap_id, ngay_tao)
SELECT CONCAT(@p, LPAD(n.so, 12, '0')), n.loai, n.ho_ten, n.gioi_tinh, n.ngay_sinh, n.ten_nd, mt.Id, td.Id,
       @bay_gio - INTERVAL n.ngay_truoc DAY
FROM tmp_nguoi n
LEFT JOIN danh_muc mt ON mt.muc_luc_ma = CONCAT('muc_tieu_tap_luyen/', n.muc_tieu)
LEFT JOIN danh_muc td ON td.muc_luc_ma = CONCAT('trinh_do_tap/', n.trinh_do)
ON DUPLICATE KEY UPDATE
  loai_nguoi_dung = VALUES(loai_nguoi_dung), ten_hien_thi = VALUES(ten_hien_thi), gioi_tinh = VALUES(gioi_tinh),
  ngay_sinh = VALUES(ngay_sinh), ten_nguoi_dung = VALUES(ten_nguoi_dung), muc_tieu_tap_luyen_id = VALUES(muc_tieu_tap_luyen_id),
  trinh_do_tap_id = VALUES(trinh_do_tap_id), ngay_tao = VALUES(ngay_tao);

-- Tài khoản của 01-nguoi-dung-ket-ban.sql đều tạo cùng lúc; rải ngày để biểu đồ và so sánh kỳ trước có số.
UPDATE tai_khoan
SET ngay_tao = @bay_gio - INTERVAL (25 + CAST(RIGHT(Id, 2) AS UNSIGNED) * 7 % 40) DAY
WHERE Id BETWEEN CONCAT(@p, '000000000101') AND CONCAT(@p, '000000000120');

-- 2. Hồ sơ PT: bốn chờ duyệt, một bị từ chối, một đã xác minh
INSERT INTO ho_so_pt
  (ho_so_id, chuyen_mon, so_nam_kinh_nghiem, hinh_thuc_huan_luyen, trang_thai_xac_minh, ngay_xac_minh, nguoi_xac_minh_id, ly_do_tu_choi, ngay_tao)
VALUES
  (CONCAT(@p, '000000000301'), '["tang_co","giam_mo"]', 7, 'ca_hai', 'da_xac_minh', @bay_gio - INTERVAL 20 DAY, @admin, NULL, @bay_gio - INTERVAL 24 DAY),
  (CONCAT(@p, '000000000302'), '["giam_mo","dinh_duong"]', 4, 'online', 'dang_xem_xet', NULL, NULL, NULL, @bay_gio - INTERVAL 9 DAY),
  (CONCAT(@p, '000000000303'), '["phuc_hoi_chuc_nang"]', 10, 'offline', 'dang_xem_xet', NULL, NULL, NULL, @bay_gio - INTERVAL 6 DAY),
  (CONCAT(@p, '000000000304'), '["cai_thien_voc_dang","dinh_duong"]', 2, 'online', 'chua_xac_minh', NULL, NULL, NULL, @bay_gio - INTERVAL 4 DAY),
  (CONCAT(@p, '000000000305'), '["tang_co"]', 5, 'offline', 'dang_xem_xet', NULL, NULL, NULL, @bay_gio - INTERVAL 18 HOUR),
  (CONCAT(@p, '000000000306'), '["cai_thien_voc_dang"]', 1, 'ca_hai', 'tu_choi', NULL, @admin, 'Ảnh chứng chỉ bị mờ, không đọc được tên và ngày cấp. Vui lòng chụp lại.', @bay_gio - INTERVAL 40 DAY)
ON DUPLICATE KEY UPDATE
  chuyen_mon = VALUES(chuyen_mon), so_nam_kinh_nghiem = VALUES(so_nam_kinh_nghiem), hinh_thuc_huan_luyen = VALUES(hinh_thuc_huan_luyen),
  trang_thai_xac_minh = VALUES(trang_thai_xac_minh), ngay_xac_minh = VALUES(ngay_xac_minh), nguoi_xac_minh_id = VALUES(nguoi_xac_minh_id),
  ly_do_tu_choi = VALUES(ly_do_tu_choi), ngay_tao = VALUES(ngay_tao), ngay_chinh_sua = NULL;

-- Chứng chỉ: [số, PT, thứ tự, tên, đơn vị cấp, năm]. PT 304 không có chứng chỉ để thấy cảnh báo khi duyệt.
DROP TEMPORARY TABLE IF EXISTS tmp_chung_chi;
CREATE TEMPORARY TABLE tmp_chung_chi (so INT PRIMARY KEY, pt INT, stt INT, ten VARCHAR(160), don_vi VARCHAR(160), nam SMALLINT)
  DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;
INSERT INTO tmp_chung_chi VALUES
  (80101, 301, 1, 'Huấn luyện viên thể hình cấp 2', 'Trung tâm đào tạo mẫu A', 2019),
  (80102, 302, 1, 'Huấn luyện viên cá nhân', 'Trung tâm đào tạo mẫu B', 2022),
  (80103, 302, 2, 'Dinh dưỡng thể thao cơ bản', 'Trung tâm đào tạo mẫu B', 2023),
  (80104, 303, 1, 'Phục hồi chức năng vận động', 'Trung tâm đào tạo mẫu C', 2016),
  (80105, 305, 1, 'Huấn luyện viên thể hình cấp 1', 'Trung tâm đào tạo mẫu A', 2021),
  (80106, 306, 1, 'Huấn luyện viên yoga', 'Trung tâm đào tạo mẫu C', 2025);
INSERT INTO tep_tin
  (Id, nguoi_tai_len_id, loai_doi_tuong, doi_tuong_id, muc_dich, s3_bucket, s3_key, ten_tep_goc, loai_mime, kich_thuoc_byte,
   che_do_truy_cap, trang_thai, ngay_tao, ngay_xac_nhan)
SELECT CONCAT(@p, LPAD(c.so, 12, '0')), h.ho_so_id, 'ho_so_nguoi_dung', h.ho_so_id, 'chung_chi_pt', 'gymbase-files',
       CONCAT('chung_chi_pt/seed-quan-tri/', c.so, '.jpg'), CONCAT('chung-chi-', c.stt, '.jpg'), 'image/jpeg', 120000,
       'rieng_tu', 'da_lien_ket', h.ngay_tao, h.ngay_tao
FROM tmp_chung_chi c JOIN ho_so_pt h ON h.ho_so_id = CONCAT(@p, LPAD(c.pt, 12, '0'));
INSERT INTO chung_chi_pt (Id, ho_so_id, ten, don_vi_cap, nam_cap, tep_tin_id, thu_tu, ngay_tao)
SELECT CONCAT(@p, LPAD(c.so, 12, '0')), CONCAT(@p, LPAD(c.pt, 12, '0')), c.ten, c.don_vi, c.nam, CONCAT(@p, LPAD(c.so, 12, '0')), c.stt, @bay_gio
FROM tmp_chung_chi c;

-- 3. Gói dịch vụ. Mã đã có (gói tự tạo) thì dùng gói đó, không ghi đè hạn mức.
INSERT INTO goi_dich_vu (Id, ma, ten, so_lo_trinh_pt_toi_da, so_lo_trinh_tu_tao_toi_da, so_tuan_tu_tao_toi_da, ngay_tao)
SELECT CONCAT(@p, LPAD(g.so, 12, '0')), g.ma, g.ten, g.pt, g.tu_tao, g.tuan, @bay_gio - INTERVAL 60 DAY
FROM (SELECT 501 AS so, 'plus' AS ma, 'Nâng cao' AS ten, 3 AS pt, 5 AS tu_tao, 12 AS tuan
      UNION ALL SELECT 502, 'pro', 'Chuyên nghiệp', NULL, NULL, NULL) g
WHERE NOT EXISTS (SELECT 1 FROM goi_dich_vu cu WHERE cu.ma = g.ma);

-- [số, tài khoản, mã gói, bắt đầu cách đây (ngày), kết thúc sau (ngày; âm là đã hết hạn)]
INSERT INTO tai_khoan_goi (Id, tai_khoan_id, goi_dich_vu_id, ngay_bat_dau, ngay_ket_thuc, ngay_tao)
SELECT CONCAT(@p, LPAD(d.so, 12, '0')), tk.Id, g.Id, @bay_gio - INTERVAL d.tu DAY, @bay_gio + INTERVAL d.den DAY, @bay_gio - INTERVAL d.tu DAY
FROM (
  SELECT 80201 AS so, 101 AS tk, 'pro' AS ma, 30 AS tu, 335 AS den UNION ALL
  SELECT 80202, 102, 'pro', 25, 5 UNION ALL SELECT 80203, 301, 'pro', 15, 350 UNION ALL
  SELECT 80204, 111, 'plus', 20, 10 UNION ALL SELECT 80205, 112, 'plus', 18, 72 UNION ALL
  SELECT 80206, 115, 'plus', 27, 3 UNION ALL SELECT 80207, 117, 'plus', 10, 80 UNION ALL
  SELECT 80208, 313, 'plus', 12, 18 UNION ALL SELECT 80209, 318, 'plus', 6, 24 UNION ALL
  SELECT 80210, 321, 'plus', 3, NULL UNION ALL SELECT 80211, 116, 'plus', 60, -30
) d
JOIN tai_khoan tk ON tk.Id = CONCAT(@p, LPAD(d.tk, 12, '0'))
JOIN goi_dich_vu g ON g.ma = d.ma
-- Mỗi tài khoản chỉ có một gói còn hiệu lực: bỏ qua người đã được gán gói bằng tay.
WHERE NOT EXISTS (SELECT 1 FROM tai_khoan_goi cu WHERE cu.tai_khoan_id = tk.Id AND (cu.ngay_ket_thuc IS NULL OR cu.ngay_ket_thuc > @bay_gio));

-- 4. Thiết bị và phiên đăng nhập. Mã phiên lấy ngẫu nhiên nên không ai dùng được các phiên này.
INSERT INTO thiet_bi (Id, tai_khoan_id, ma_thiet_bi, nen_tang, dang_hoat_dong, ngay_hoat_dong_cuoi, ngay_tao, mui_gio)
SELECT CONCAT(@p, LPAD(80300 + CAST(RIGHT(Id, 3) AS UNSIGNED), 12, '0')), Id, CONCAT('seed-', RIGHT(Id, 3)),
       IF(CAST(RIGHT(Id, 3) AS UNSIGNED) % 3 = 0, 'ios', 'android'), 1,
       @bay_gio - INTERVAL CAST(RIGHT(Id, 3) AS UNSIGNED) % 9 DAY, ngay_tao, 'Asia/Ho_Chi_Minh'
FROM tai_khoan
WHERE dang_hoat_dong = 1 AND (Id BETWEEN CONCAT(@p, '000000000101') AND CONCAT(@p, '000000000120')
   OR Id BETWEEN CONCAT(@p, '000000000301') AND CONCAT(@p, '000000000326'));
INSERT INTO phien_dang_nhap (Id, tai_khoan_id, token_hash, ngay_xoay_vong, ngay_het_han, ngay_het_han_toi_da, ten_thiet_bi, ngay_tao, thiet_bi_id)
SELECT CONCAT(@p, LPAD(81000 + CAST(RIGHT(t.tai_khoan_id, 3) AS UNSIGNED), 12, '0')), t.tai_khoan_id, LOWER(HEX(RANDOM_BYTES(32))),
       t.ngay_hoat_dong_cuoi, @bay_gio + INTERVAL 20 DAY, @bay_gio + INTERVAL 60 DAY,
       IF(t.nen_tang = 'ios', 'iPhone', 'Điện thoại Android'), t.ngay_hoat_dong_cuoi, t.Id
FROM thiet_bi t WHERE t.Id BETWEEN @tu AND @den;

-- 5. Bài viết trong 28 ngày qua: [số, tác giả, cách đây (ngày), trạng thái, nội dung]
INSERT INTO bai_viet (Id, tac_gia_id, noi_dung, loai_bai_viet, che_do_hien_thi, trang_thai, ngay_dang, ngay_tao)
SELECT CONCAT(@p, LPAD(b.so, 12, '0')), CONCAT(@p, LPAD(b.tac_gia, 12, '0')), b.noi_dung, 'van_ban', 'cong_khai', b.trang_thai,
       @bay_gio - INTERVAL b.ngay DAY, @bay_gio - INTERVAL b.ngay DAY
FROM (
  SELECT 82001 AS so, 301 AS tac_gia, 28 AS ngay, 'da_dang' AS trang_thai, 'Khởi động 10 phút trước buổi tập giúp khớp vai và hông vận động tốt hơn, đừng bỏ qua nhé.' AS noi_dung UNION ALL
  SELECT 82002, 311, 26, 'da_dang', 'Buổi tập đầu tiên của mình. Mệt nhưng vui, hẹn gặp lại phòng gym vào ngày mai.' UNION ALL
  SELECT 82003, 313, 24, 'da_dang', 'Có ai tập buổi tối ở khu Cầu Giấy không? Mình tìm bạn tập cùng cho có động lực.' UNION ALL
  SELECT 82004, 102, 22, 'da_dang', 'Giảm mỡ không cần nhịn ăn. Chỉ cần thâm hụt nhẹ và ăn đủ đạm mỗi ngày.' UNION ALL
  SELECT 82005, 319, 19, 'an', 'Thuốc giảm cân thần tốc 10 kg trong 7 ngày, nhắn mình để nhận giá sỉ!' UNION ALL
  SELECT 82006, 315, 17, 'da_dang', 'Chạy bền 5 km dưới 28 phút, kỷ lục mới của mình.' UNION ALL
  SELECT 82007, 316, 14, 'da_dang', 'Giãn cơ 15 phút trước khi ngủ, lưng đỡ mỏi hẳn sau một tuần.' UNION ALL
  SELECT 82008, 318, 12, 'da_dang', 'Tuần này mình giảm được 0,8 kg. Chậm mà chắc.' UNION ALL
  SELECT 82009, 326, 10, 'an', 'Đóng học phí PT giảm 50% nếu chuyển khoản trong hôm nay cho mình.' UNION ALL
  SELECT 82010, 321, 7, 'da_dang', 'Deadlift 100 kg lần đầu tiên! Cảm ơn mọi người đã động viên.' UNION ALL
  SELECT 82011, 319, 5, 'da_dang', 'Ai cần thực phẩm bổ sung chính hãng thì để lại số điện thoại, mình tư vấn riêng.' UNION ALL
  SELECT 82012, 322, 4, 'da_dang', 'Lớp yoga sáng nay đông quá, may mà vẫn còn chỗ.'
) b;
INSERT INTO tuong_tac_bai_viet (Id, bai_viet_id, tai_khoan_id, loai_tuong_tac, noi_dung, ngay_tao, ngay_xoa)
SELECT CONCAT(@p, LPAD(c.so, 12, '0')), CONCAT(@p, LPAD(c.bai, 12, '0')), CONCAT(@p, LPAD(c.nguoi, 12, '0')), 'binh_luan', c.noi_dung,
       @bay_gio - INTERVAL c.ngay DAY, NULL
FROM (
  SELECT 82101 AS so, 82002 AS bai, 301 AS nguoi, 'Cố lên bạn, tuần đầu là khó nhất.' AS noi_dung, 25 AS ngay UNION ALL
  SELECT 82102, 82003, 314, 'Mình hay tập lúc 19 giờ ở đó, hôm nào gặp nhé.', 23 UNION ALL
  SELECT 82103, 82004, 319, 'Mua thuốc bên mình cho nhanh, khỏi tập!', 21 UNION ALL
  SELECT 82104, 82006, 323, 'Nhanh quá, mình vẫn đang ở mốc 32 phút.', 16 UNION ALL
  SELECT 82105, 82010, 326, 'Tập sai bét mà cũng khoe, trông buồn cười.', 6 UNION ALL
  SELECT 82106, 82010, 102, 'Form tốt lắm, lần sau siết bụng thêm một chút.', 6
) c;
INSERT INTO tuong_tac_bai_viet (Id, bai_viet_id, tai_khoan_id, loai_tuong_tac, ngay_tao)
SELECT CONCAT(@p, LPAD(83000 + (b.so - 82000) * 50 + n.so - 311, 12, '0')), CONCAT(@p, LPAD(b.so, 12, '0')), CONCAT(@p, LPAD(n.so, 12, '0')),
       'thich', b.ngay_tao + INTERVAL n.so % 20 HOUR
FROM (SELECT CAST(RIGHT(Id, 5) AS UNSIGNED) AS so, ngay_tao FROM bai_viet WHERE Id BETWEEN @tu AND @den AND trang_thai = 'da_dang') b
JOIN tmp_nguoi n ON n.so BETWEEN 311 AND 325 AND (n.so + b.so) % 3 = 0;

-- 6. Lộ trình ở đủ trạng thái, chỉ để xem trong danh sách (không có lịch tập)
INSERT INTO lo_trinh (Id, pt_id, nguoi_tao_id, loai_lo_trinh, ten_lo_trinh, muc_tieu_id, ngay_bat_dau, ngay_ket_thuc, phien_ban, trang_thai, ly_do_dong, nguoi_dong_id, ngay_dong, ngay_tao)
SELECT CONCAT(@p, LPAD(l.so, 12, '0')), IF(l.pt IS NULL, NULL, CONCAT(@p, LPAD(l.pt, 12, '0'))), CONCAT(@p, LPAD(COALESCE(l.pt, l.hv), 12, '0')),
       l.loai, l.ten, mt.Id, DATE(@bay_gio) - INTERVAL l.tu DAY, DATE(@bay_gio) + INTERVAL l.den DAY, 1, l.trang_thai, l.ly_do,
       IF(l.trang_thai IN ('hoan_thanh', 'that_bai'), CONCAT(@p, LPAD(COALESCE(l.pt, l.hv), 12, '0')), NULL),
       IF(l.trang_thai IN ('hoan_thanh', 'that_bai'), @bay_gio + INTERVAL l.den DAY, NULL), @bay_gio - INTERVAL l.tu + 1 DAY
FROM (
  SELECT 84001 AS so, 301 AS pt, 313 AS hv, 'don' AS loai, 'Tăng cơ thân trên 10 tuần' AS ten, 'tang_co' AS muc_tieu, 18 AS tu, 52 AS den, 'dang_hoat_dong' AS trang_thai, NULL AS ly_do UNION ALL
  SELECT 84002, 301, 318, 'don', 'Giảm mỡ sau sinh 12 tuần', 'giam_mo', 10, 74, 'dang_hoat_dong', NULL UNION ALL
  SELECT 84003, 101, 315, 'don', 'Chuẩn bị chạy 21 km', 'tang_suc_ben', 30, 26, 'tam_dung', NULL UNION ALL
  SELECT 84004, 101, 114, 'don', 'Làm quen phòng tập 4 tuần', 'tang_co', 45, -17, 'hoan_thanh', 'Hoàn thành đủ các buổi tập.' UNION ALL
  SELECT 84005, 103, 115, 'don', 'Ăn sạch 6 tuần', 'duy_tri', 50, -20, 'that_bai', 'Học viên dừng tập vì chuyển nơi ở.' UNION ALL
  SELECT 84006, NULL, 323, 'don', 'Tự tập sức bền 8 tuần', 'tang_suc_ben', 2, 54, 'dang_hoat_dong', NULL
) l JOIN danh_muc mt ON mt.muc_luc_ma = CONCAT('muc_tieu_tap_luyen/', l.muc_tieu);
INSERT INTO lo_trinh_thanh_vien (Id, lo_trinh_id, hoc_vien_id, trang_thai, pham_vi_chia_se, ngay_moi, ngay_phan_hoi, ngay_bat_dau, ngay_ket_thuc, ngay_tao)
SELECT CONCAT(@p, LPAD(t.so + 100, 12, '0')), l.Id, CONCAT(@p, LPAD(t.hv, 12, '0')), IF(l.ngay_dong IS NULL, 'tham_gia', 'da_ket_thuc'), '[]',
       l.ngay_tao, l.ngay_tao, l.ngay_tao, l.ngay_dong, l.ngay_tao
FROM (SELECT 84001 AS so, 313 AS hv UNION ALL SELECT 84002, 318 UNION ALL SELECT 84003, 315 UNION ALL
      SELECT 84004, 114 UNION ALL SELECT 84005, 115 UNION ALL SELECT 84006, 323) t
JOIN lo_trinh l ON l.Id = CONCAT(@p, LPAD(t.so, 12, '0'));

-- 7. Kiểm duyệt ảnh, video: [số, người tải, mục đích, loại tệp, trạng thái, điểm, cách đây (giờ), lý do khiếu nại]
-- Gắn vào hồ sơ người dùng để 03-bai-viet.sql chạy lại không vướng khóa ngoại.
DROP TEMPORARY TABLE IF EXISTS tmp_kiem_duyet;
CREATE TEMPORARY TABLE tmp_kiem_duyet (
  so INT PRIMARY KEY, nguoi INT, muc_dich VARCHAR(32), mime VARCHAR(100), trang_thai VARCHAR(24), diem DOUBLE, gio INT, khieu_nai VARCHAR(500)
) DEFAULT CHARSET = utf8mb4 COLLATE = utf8mb4_0900_ai_ci;
INSERT INTO tmp_kiem_duyet VALUES
  (85001, 319, 'post',   'image/jpeg', 'can_xem_xet', 0.97, 3,   NULL),
  (85002, 317, 'avatar', 'image/jpeg', 'can_xem_xet', 0.72, 8,   NULL),
  (85003, 322, 'post',   'video/mp4',  'can_xem_xet', 0.66, 15,  NULL),
  (85004, 314, 'post',   'image/jpeg', 'can_xem_xet', 0.58, 27,  'Đây là ảnh tập bình thường ở phòng gym, mong được xem lại.'),
  (85005, 326, 'avatar', 'image/png',  'can_xem_xet', 0.81, 40,  NULL),
  (85006, 320, 'avatar', 'image/jpeg', 'da_duyet',    0.41, 60,  NULL),
  (85007, 312, 'post',   'image/jpeg', 'da_duyet',    0.36, 90,  NULL),
  (85008, 319, 'post',   'image/jpeg', 'tu_choi',     0.93, 120, NULL),
  (85009, 326, 'post',   'video/mp4',  'bi_go',       0.95, 150, NULL);
INSERT INTO tep_tin
  (Id, nguoi_tai_len_id, loai_doi_tuong, doi_tuong_id, muc_dich, s3_bucket, s3_key, ten_tep_goc, loai_mime, kich_thuoc_byte, che_do_truy_cap,
   trang_thai, ngay_tao, ngay_xac_nhan, trang_thai_kiem_duyet, ma_ly_do_kiem_duyet, ngay_duyet, thoi_luong_giay)
SELECT CONCAT(@p, LPAD(k.so, 12, '0')), CONCAT(@p, LPAD(k.nguoi, 12, '0')), 'ho_so_nguoi_dung', CONCAT(@p, LPAD(k.nguoi, 12, '0')), k.muc_dich,
       'gymbase-files', CONCAT('kiem_duyet/seed-quan-tri/', k.so, '.', SUBSTRING_INDEX(k.mime, '/', -1)),
       CONCAT('tep-', k.so, '.', SUBSTRING_INDEX(k.mime, '/', -1)), k.mime, IF(k.mime = 'video/mp4', 900000, 180000), 'cong_khai',
       IF(k.trang_thai = 'bi_go', 'bi_go', 'da_lien_ket'), @bay_gio - INTERVAL k.gio HOUR, @bay_gio - INTERVAL k.gio HOUR, k.trang_thai,
       IF(k.trang_thai IN ('tu_choi', 'bi_go'), 'policy_violation', NULL),
       IF(k.trang_thai = 'can_xem_xet', NULL, @bay_gio - INTERVAL k.gio - 2 HOUR), IF(k.mime = 'video/mp4', 24, NULL)
FROM tmp_kiem_duyet k;
INSERT INTO ket_qua_kiem_duyet (Id, tep_tin_id, model_version, policy_version, diem_toi_da, ma_ly_do, quyet_dinh, ngay_duyet)
SELECT CONCAT(@p, LPAD(so + 100, 12, '0')), CONCAT(@p, LPAD(so, 12, '0')), 'seed', 'seed', diem, NULL, 'can_xem_xet', @bay_gio - INTERVAL gio HOUR
FROM tmp_kiem_duyet;
INSERT INTO ket_qua_kiem_duyet (Id, tep_tin_id, model_version, policy_version, diem_toi_da, ma_ly_do, quyet_dinh, nguoi_duyet_id, ngay_duyet)
SELECT CONCAT(@p, LPAD(so + 200, 12, '0')), CONCAT(@p, LPAD(so, 12, '0')), 'seed', 'seed', diem,
       IF(trang_thai = 'da_duyet', NULL, 'policy_violation'), trang_thai, @admin, @bay_gio - INTERVAL gio - 2 HOUR
FROM tmp_kiem_duyet WHERE trang_thai <> 'can_xem_xet';
INSERT INTO khieu_nai_kiem_duyet (Id, tep_tin_id, nguoi_khieu_nai_id, ly_do, trang_thai, ngay_tao)
SELECT CONCAT(@p, LPAD(so + 300, 12, '0')), CONCAT(@p, LPAD(so, 12, '0')), CONCAT(@p, LPAD(nguoi, 12, '0')), khieu_nai, 'moi', @bay_gio - INTERVAL gio - 4 HOUR
FROM tmp_kiem_duyet WHERE khieu_nai IS NOT NULL;

-- 8. Báo cáo vi phạm: [số, người báo cáo, loại, đối tượng, lý do, mô tả, trạng thái, nghiêm trọng, cách đây (giờ), ghi chú xử lý]
INSERT INTO bao_cao_vi_pham
  (Id, nguoi_bao_cao_id, loai_doi_tuong, doi_tuong_id, ly_do, mo_ta, trang_thai, muc_do_nghiem_trong, ngay_tao, nguoi_xu_ly_id, ngay_xu_ly, ghi_chu_xu_ly)
SELECT CONCAT(@p, LPAD(r.so, 12, '0')), CONCAT(@p, LPAD(r.nguoi, 12, '0')), r.loai, CONCAT(@p, LPAD(r.doi_tuong, 12, '0')), r.ly_do, r.mo_ta,
       r.trang_thai, r.nghiem_trong, @bay_gio - INTERVAL r.gio HOUR, IF(r.trang_thai = 'moi', NULL, @admin),
       IF(r.trang_thai IN ('da_giai_quyet', 'bo_qua'), @bay_gio - INTERVAL r.gio - 5 HOUR, NULL), r.ghi_chu
FROM (
  SELECT 86001 AS so, 312 AS nguoi, 'bai_viet' AS loai, 82011 AS doi_tuong, 'spam' AS ly_do, 'Đăng quảng cáo bán hàng nhiều lần.' AS mo_ta, 'moi' AS trang_thai, 0 AS nghiem_trong, 20 AS gio, NULL AS ghi_chu UNION ALL
  SELECT 86002, 321, 'tuong_tac_bai_viet', 82105, 'quay_roi', 'Bình luận xúc phạm người khác.', 'moi', 0, 30, NULL UNION ALL
  SELECT 86003, 320, 'tai_khoan', 326, 'gia_mao', 'Tự nhận là PT và xin chuyển khoản học phí.', 'moi', 1, 5, NULL UNION ALL
  SELECT 86004, 314, 'tep_tin', 85001, 'noi_dung_xau', NULL, 'moi', 1, 2, NULL UNION ALL
  SELECT 86005, 313, 'tuong_tac_bai_viet', 82103, 'spam', NULL, 'dang_xu_ly', 0, 70, NULL UNION ALL
  SELECT 86006, 102, 'bai_viet', 82005, 'spam', 'Quảng cáo thuốc giảm cân không rõ nguồn gốc.', 'da_giai_quyet', 0, 200, 'Đã ẩn bài viết.' UNION ALL
  SELECT 86007, 324, 'bai_viet', 82009, 'gia_mao', NULL, 'da_giai_quyet', 1, 160, 'Đã ẩn bài và khóa tài khoản.' UNION ALL
  SELECT 86008, 325, 'bai_viet', 82006, 'khac', 'Bài này nhàm chán.', 'bo_qua', 0, 110, 'Không vi phạm quy định.'
) r;

-- 9. Thông báo đã gửi. Chỉ ghi đợt đã hoàn tất để worker không gửi thật.
INSERT INTO dot_thong_bao (Id, tieu_de, noi_dung, nhom_nhan, trang_thai, so_nguoi_nhan, nguoi_tao_id, ngay_tao, ngay_hoan_tat)
VALUES
  (CONCAT(@p, '000000087001'), 'Bảo trì hệ thống tối Chủ nhật', 'GymBase tạm dừng từ 23 giờ đến 24 giờ để nâng cấp.', 'tat_ca', 'hoan_tat', 32, @admin, @bay_gio - INTERVAL 15 DAY, @bay_gio - INTERVAL 15 DAY + INTERVAL 1 MINUTE),
  (CONCAT(@p, '000000087002'), 'Bổ sung chứng chỉ trước cuối tháng', 'PT chưa có chứng chỉ vui lòng tải lên trong mục Hồ sơ.', 'pt', 'hoan_tat', 9, @admin, @bay_gio - INTERVAL 8 DAY, @bay_gio - INTERVAL 8 DAY + INTERVAL 1 MINUTE),
  (CONCAT(@p, '000000087003'), 'Thử thách 30 ngày vận động', 'Check-in đủ 30 ngày để nhận huy hiệu trong hồ sơ.', 'hoc_vien', 'hoan_tat', 27, @admin, @bay_gio - INTERVAL 3 DAY, @bay_gio - INTERVAL 3 DAY + INTERVAL 1 MINUTE);

-- 10. Nhật ký quản trị, khớp với các quyết định ở trên
INSERT INTO lich_su_chinh_sua (Id, loai_doi_tuong, doi_tuong_id, hanh_dong, nguoi_thuc_hien_id, du_lieu_truoc, du_lieu_sau, ngay_thuc_hien)
SELECT CONCAT(@p, LPAD(n.so, 12, '0')), n.loai, CONCAT(@p, LPAD(n.doi_tuong, 12, '0')), n.hanh_dong, @admin, n.truoc, n.sau, @bay_gio - INTERVAL n.gio HOUR
FROM (
  SELECT 88001 AS so, 'ho_so_pt' AS loai, 301 AS doi_tuong, 'duyet' AS hanh_dong, JSON_OBJECT('trang_thai', 'dang_xem_xet') AS truoc, JSON_OBJECT('trang_thai', 'da_xac_minh') AS sau, 480 AS gio UNION ALL
  SELECT 88002, 'ho_so_pt', 306, 'tu_choi', JSON_OBJECT('trang_thai', 'dang_xem_xet'), JSON_OBJECT('trang_thai', 'tu_choi', 'ly_do', 'Ảnh chứng chỉ bị mờ, không đọc được tên và ngày cấp. Vui lòng chụp lại.'), 400 UNION ALL
  SELECT 88003, 'dot_thong_bao', 87001, 'gui_thong_bao', NULL, JSON_OBJECT('tieu_de', 'Bảo trì hệ thống tối Chủ nhật', 'nhom_nhan', 'tat_ca'), 360 UNION ALL
  SELECT 88004, 'bao_cao_vi_pham', 86006, 'xu_ly_bao_cao', JSON_OBJECT('trang_thai', 'moi'), JSON_OBJECT('trang_thai', 'da_giai_quyet', 'ghi_chu', 'Đã ẩn bài viết.', 'an_noi_dung', TRUE), 195 UNION ALL
  SELECT 88005, 'dot_thong_bao', 87002, 'gui_thong_bao', NULL, JSON_OBJECT('tieu_de', 'Bổ sung chứng chỉ trước cuối tháng', 'nhom_nhan', 'pt'), 192 UNION ALL
  SELECT 88006, 'bai_viet', 82009, 'an', JSON_OBJECT('trang_thai', 'da_dang'), JSON_OBJECT('trang_thai', 'an', 'ly_do', 'Lừa chuyển khoản học phí.'), 155 UNION ALL
  SELECT 88007, 'tep_tin', 85009, 'kiem_duyet', NULL, JSON_OBJECT('quyet_dinh', 'bi_go', 'ly_do', 'policy_violation'), 148 UNION ALL
  SELECT 88008, 'tep_tin', 85008, 'kiem_duyet', NULL, JSON_OBJECT('quyet_dinh', 'tu_choi', 'ly_do', 'policy_violation'), 118 UNION ALL
  SELECT 88009, 'bao_cao_vi_pham', 86008, 'xu_ly_bao_cao', JSON_OBJECT('trang_thai', 'moi'), JSON_OBJECT('trang_thai', 'bo_qua', 'ghi_chu', 'Không vi phạm quy định.', 'an_noi_dung', FALSE), 105 UNION ALL
  SELECT 88010, 'dot_thong_bao', 87003, 'gui_thong_bao', NULL, JSON_OBJECT('tieu_de', 'Thử thách 30 ngày vận động', 'nhom_nhan', 'hoc_vien'), 72 UNION ALL
  SELECT 88011, 'tai_khoan', 321, 'gan_goi', NULL, JSON_OBJECT('goi', 'plus', 'ten', 'Nâng cao', 'den_ngay', NULL), 71 UNION ALL
  SELECT 88012, 'tai_khoan', 319, 'khoa', NULL, JSON_OBJECT('ly_do', 'Đăng quảng cáo thực phẩm chức năng nhiều lần dù đã được nhắc.'), 48 UNION ALL
  SELECT 88013, 'tai_khoan', 326, 'khoa', NULL, JSON_OBJECT('ly_do', 'Mạo danh huấn luyện viên để xin chuyển khoản.'), 48 UNION ALL
  SELECT 88014, 'tai_khoan', 316, 'dat_lai_mat_khau', NULL, NULL, 26
) n;

COMMIT;

DROP TEMPORARY TABLE tmp_nguoi, tmp_chung_chi, tmp_kiem_duyet;

-- Kiểm tra: số dòng đang chờ xử lý ở từng màn.
SELECT (SELECT COUNT(*) FROM ho_so_pt WHERE trang_thai_xac_minh IN ('chua_xac_minh', 'dang_xem_xet')) AS pt_cho_duyet,
       (SELECT COUNT(*) FROM tep_tin WHERE trang_thai_kiem_duyet = 'can_xem_xet') AS tep_can_xem,
       (SELECT COUNT(*) FROM bao_cao_vi_pham WHERE trang_thai IN ('moi', 'dang_xu_ly')) AS bao_cao_mo,
       (SELECT COUNT(*) FROM tai_khoan WHERE vai_tro = 'User') AS nguoi_dung;
