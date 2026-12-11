-- Seed hai lộ trình của PT Minh Khôi cho development/test. KHÔNG chạy trên production.
-- Chạy SAU 01-nguoi-dung-ket-ban.sql (cần PT và học viên), rồi nạp ảnh: node database/scripts/nap-anh-seed-lo-trinh.mjs
--
--   Lộ trình đơn  "Giảm mỡ 8 tuần cùng PT Khôi"  : PT Minh Khôi + học viên Lê Minh Quân, đang ở tuần 3/8
--   Lộ trình nhóm "Nhóm tăng cơ 12 tuần"          : Nguyễn Mai Anh và Bùi Khánh Vy đang tham gia (tuần 2/12),
--                                                   Phan Đức Long mới được mời, chưa chấp nhận
--
-- Mỗi lộ trình có ảnh bìa, 4 bữa ăn có món và kcal (ảnh cho 3 bữa), lịch tập theo tuần có bài tập (ảnh cho 2 bài), nhắc cân nặng
-- và ảnh cơ thể. Học viên có check-in ở đủ trạng thái (chờ duyệt, đã duyệt, cần bổ sung, bỏ lỡ), cân nặng theo thời gian,
-- ảnh cơ thể theo mốc (có cả ảnh "chỉ mình tôi") và ảnh check-in bữa trưa. Ảnh đại diện của PT Khôi và 4 học viên cũng được gán.
--
-- Mọi ngày tính từ hôm nay (giờ Việt Nam) nên lộ trình luôn đang chạy và có việc "hôm nay". Nhiệm vụ hôm nay chỉ có check-in
-- cho những bữa/buổi đã qua giờ hơn 45 phút; phần còn lại để trống để thử nút "Check-in ngay".
--
-- Chạy lại được: mỗi lần xóa rồi tạo lại hai lộ trình seed (ID cố định, tiền tố 00000000-5eed-7000-8000-) cùng check-in, cân
-- nặng, ảnh của chúng, nên check-in hoặc chỉnh sửa làm trên hai lộ trình này sẽ mất. Lộ trình khác không bị đụng tới.

SET NAMES utf8mb4;

SET @bay_gio = UTC_TIMESTAMP(6);
SET @gio_vn = @bay_gio + INTERVAL 7 HOUR;
SET @hom_nay = DATE(@gio_vn);
SET @bd1 = @hom_nay - INTERVAL 16 DAY;   -- lộ trình đơn: hôm nay là ngày thứ 17, tuần 3
SET @bd2 = @hom_nay - INTERVAL 9 DAY;    -- lộ trình nhóm: hôm nay là ngày thứ 10, tuần 2

SET @pt = '00000000-5eed-7000-8000-000000000102';
SET @hv_quan = '00000000-5eed-7000-8000-000000000111';
SET @hv_mai_anh = '00000000-5eed-7000-8000-000000000112';
SET @hv_vy = '00000000-5eed-7000-8000-000000000117';
SET @hv_long = '00000000-5eed-7000-8000-000000000118';

SET @lt1 = '00000000-5eed-7000-8000-000000000201';
SET @lt2 = '00000000-5eed-7000-8000-000000000202';
SET @tv_quan = '00000000-5eed-7000-8000-000000000211';
SET @tv_mai_anh = '00000000-5eed-7000-8000-000000000221';
SET @tv_vy = '00000000-5eed-7000-8000-000000000222';
SET @tv_long = '00000000-5eed-7000-8000-000000000223';

SET @mt_giam_mo = (SELECT Id FROM danh_muc WHERE muc_luc_ma = 'muc_tieu_tap_luyen/giam_mo');
SET @mt_tang_co = (SELECT Id FROM danh_muc WHERE muc_luc_ma = 'muc_tieu_tap_luyen/tang_co');

-- ID tệp (khóa S3 khớp nap-anh-seed-lo-trinh.mjs)
SET @p = '00000000-5eed-7000-8000-';
SET @anh_bia1 = CONCAT(@p, '000000050201'), @anh_bia2 = CONCAT(@p, '000000050301');
SET @anh_sang1 = CONCAT(@p, '000000050211'), @anh_trua1 = CONCAT(@p, '000000050212'), @anh_toi1 = CONCAT(@p, '000000050213');
SET @anh_sang2 = CONCAT(@p, '000000050311'), @anh_trua2 = CONCAT(@p, '000000050312'), @anh_toi2 = CONCAT(@p, '000000050313');
SET @anh_bt11 = CONCAT(@p, '000000050221'), @anh_bt12 = CONCAT(@p, '000000050222');
SET @anh_bt21 = CONCAT(@p, '000000050321'), @anh_bt22 = CONCAT(@p, '000000050322');

START TRANSACTION;

-- 0. Dọn dữ liệu seed cũ
UPDATE ho_so_nguoi_dung SET anh_dai_dien_tep_tin_id = NULL
WHERE anh_dai_dien_tep_tin_id IN (SELECT Id FROM tep_tin WHERE s3_key LIKE 'avatar/seed/%');
DELETE FROM nhat_ky_hoat_dong
WHERE lo_trinh_thanh_vien_id IN (SELECT Id FROM lo_trinh_thanh_vien WHERE lo_trinh_id IN (@lt1, @lt2));
DELETE FROM chi_so_co_the
WHERE lo_trinh_thanh_vien_id IN (SELECT Id FROM lo_trinh_thanh_vien WHERE lo_trinh_id IN (@lt1, @lt2));
DELETE FROM lich_nhiem_vu WHERE lo_trinh_id IN (@lt1, @lt2);
DELETE FROM lo_trinh_thanh_vien WHERE lo_trinh_id IN (@lt1, @lt2);
DELETE FROM lo_trinh WHERE Id IN (@lt1, @lt2);
DELETE FROM tep_tin WHERE Id LIKE '00000000-5eed-7000-8000-%' AND s3_key LIKE '%/seed/%';

-- 1. Tệp ảnh: đại diện, bìa, bữa ăn, bài tập (ảnh check-in và ảnh cơ thể ở các bước sau)
INSERT INTO tep_tin
  (Id, nguoi_tai_len_id, loai_doi_tuong, doi_tuong_id, muc_dich, s3_bucket, s3_key, ten_tep_goc, loai_mime, kich_thuoc_byte,
   che_do_truy_cap, trang_thai, ngay_tao, ngay_xac_nhan, trang_thai_xu_ly)
-- kich_thuoc_byte chỉ là số ước lượng, không ai đọc lại.
SELECT CONCAT(@p, LPAD(50000 + (u.so % 1000), 12, '0')), u.id, 'ho_so_nguoi_dung', u.id, 'avatar', 'gymbase-files',
       CONCAT('avatar/seed/', u.id, '.jpg'), 'avatar.jpg', 'image/jpeg', 40000, 'cong_khai', 'da_lien_ket', @bay_gio, @bay_gio, 'khong_can'
FROM (SELECT @pt AS id, 102 AS so UNION ALL SELECT @hv_quan, 111 UNION ALL SELECT @hv_mai_anh, 112
      UNION ALL SELECT @hv_vy, 117 UNION ALL SELECT @hv_long, 118) u;

INSERT INTO tep_tin
  (Id, nguoi_tai_len_id, loai_doi_tuong, doi_tuong_id, muc_dich, s3_bucket, s3_key, ten_tep_goc, loai_mime, kich_thuoc_byte,
   che_do_truy_cap, trang_thai, ngay_tao, ngay_xac_nhan, trang_thai_xu_ly)
SELECT f.id, @pt, 'lo_trinh', f.lt, 'lo_trinh', 'gymbase-files', CONCAT('lo_trinh/seed/', f.ten, '.jpg'), CONCAT(f.ten, '.jpg'),
       'image/jpeg', 90000, 'rieng_tu', 'da_lien_ket', @bay_gio, @bay_gio, 'khong_can'
FROM (
  SELECT @anh_bia1 AS id, @lt1 AS lt, 'lt1-bia' AS ten UNION ALL
  SELECT @anh_sang1, @lt1, 'lt1-bua-sang' UNION ALL SELECT @anh_trua1, @lt1, 'lt1-bua-trua' UNION ALL
  SELECT @anh_toi1, @lt1, 'lt1-bua-toi' UNION ALL SELECT @anh_bt11, @lt1, 'lt1-bai-tap-1' UNION ALL
  SELECT @anh_bt12, @lt1, 'lt1-bai-tap-2' UNION ALL
  SELECT @anh_bia2, @lt2, 'lt2-bia' UNION ALL
  SELECT @anh_sang2, @lt2, 'lt2-bua-sang' UNION ALL SELECT @anh_trua2, @lt2, 'lt2-bua-trua' UNION ALL
  SELECT @anh_toi2, @lt2, 'lt2-bua-toi' UNION ALL SELECT @anh_bt21, @lt2, 'lt2-bai-tap-1' UNION ALL
  SELECT @anh_bt22, @lt2, 'lt2-bai-tap-2'
) f;

UPDATE ho_so_nguoi_dung hs
JOIN tep_tin t ON t.loai_doi_tuong = 'ho_so_nguoi_dung' AND t.doi_tuong_id = hs.tai_khoan_id AND t.s3_key LIKE 'avatar/seed/%'
SET hs.anh_dai_dien_tep_tin_id = t.Id;

-- 2. Lộ trình
INSERT INTO lo_trinh
  (Id, pt_id, nguoi_tao_id, loai_lo_trinh, ten_lo_trinh, mo_ta, muc_tieu_id, anh_bia_tep_tin_id, ngay_bat_dau, ngay_ket_thuc,
   phien_ban, trang_thai, ngay_tao, nguoi_tao)
VALUES
  (@lt1, @pt, @pt, 'don', 'Giảm mỡ 8 tuần cùng PT Khôi',
   'Giảm 6,5 kg mỡ trong 8 tuần: ăn thâm hụt nhẹ khoảng 1.900 kcal mỗi ngày, tập tạ 3 buổi mỗi tuần kèm cardio và core. Cân vào sáng thứ 2, 4, 6; chụp ảnh cơ thể cách tuần.',
   @mt_giam_mo, @anh_bia1, @bd1, @bd1 + INTERVAL 55 DAY, 1, 'dang_hoat_dong', @bd1 - INTERVAL 3 DAY, NULL),
  (@lt2, @pt, @pt, 'nhom', 'Nhóm tăng cơ 12 tuần',
   'Chương trình push – pull – legs cho nhóm nhỏ: tăng cơ nạc, mỗi tuần tăng dần mức tạ. Ăn dư khoảng 300 kcal, đủ đạm (1,8 g mỗi kg cân nặng). Cả nhóm cân vào sáng thứ 2, 4, 6.',
   @mt_tang_co, @anh_bia2, @bd2, @bd2 + INTERVAL 83 DAY, 1, 'dang_hoat_dong', @bd2 - INTERVAL 3 DAY, NULL);

-- 3. Thành viên
INSERT INTO lo_trinh_thanh_vien
  (Id, lo_trinh_id, hoc_vien_id, trang_thai, pham_vi_chia_se, chi_so_muc_tieu, gia_tri_bat_dau, gia_tri_muc_tieu, loi_nhan,
   ngay_moi, ngay_phan_hoi, ngay_bat_dau, ngay_tao, nguoi_tao)
VALUES
  (@tv_quan, @lt1, @hv_quan, 'tham_gia', '[]', 'can_nang', 78.50, 72.00,
   'Chào Quân, mình lên lộ trình giảm mỡ 8 tuần cho bạn nhé. Bạn xem kế hoạch rồi chấp nhận để bắt đầu.',
   @bd1 - INTERVAL 3 DAY, @bd1 - INTERVAL 2 DAY, @bd1 - INTERVAL 2 DAY, @bd1 - INTERVAL 3 DAY, NULL),
  (@tv_mai_anh, @lt2, @hv_mai_anh, 'tham_gia', '[]', 'can_nang', 62.00, 66.00,
   'Mời bạn vào nhóm tăng cơ 12 tuần, cả nhóm cùng tập sẽ có động lực hơn.',
   @bd2 - INTERVAL 3 DAY, @bd2 - INTERVAL 2 DAY, @bd2 - INTERVAL 2 DAY, @bd2 - INTERVAL 3 DAY, NULL),
  (@tv_vy, @lt2, @hv_vy, 'tham_gia', '[]', 'can_nang', 55.00, 58.00,
   'Mời bạn vào nhóm tăng cơ 12 tuần, cả nhóm cùng tập sẽ có động lực hơn.',
   @bd2 - INTERVAL 3 DAY, @bd2 - INTERVAL 1 DAY, @bd2 - INTERVAL 1 DAY, @bd2 - INTERVAL 3 DAY, NULL),
  (@tv_long, @lt2, @hv_long, 'cho_chap_nhan', '[]', NULL, NULL, NULL,
   'Mời bạn vào nhóm tăng cơ 12 tuần, cả nhóm cùng tập sẽ có động lực hơn.',
   @bay_gio - INTERVAL 1 DAY, NULL, NULL, @bay_gio - INTERVAL 1 DAY, NULL);

-- 4. Lịch nhiệm vụ: bữa ăn (mỗi ngày), nhắc cân nặng, ảnh cơ thể
INSERT INTO lich_nhiem_vu
  (Id, lo_trinh_id, loai_nhiem_vu, tieu_de, gio_du_kien, cac_thu_trong_tuan, mui_gio, chi_tiet, co_nhac, nhac_truoc_phut,
   trang_thai, tuan, chu_ky_tuan, hieu_luc_tu, hieu_luc_den, ngay_tao, nguoi_tao)
VALUES
  (CONCAT(@p, '000000031001'), @lt1, 'bua_an', 'Bữa sáng', '07:00:00', '[1,2,3,4,5,6,7]', 'Asia/Ho_Chi_Minh',
   JSON_OBJECT('mo_ta', 'Yến mạch nấu sữa không đường, 2 quả trứng luộc, 1 quả chuối', 'kcal', 420, 'anh_tep_tin_id', @anh_sang1),
   1, 0, 'dang_ap_dung', NULL, 1, @bd1, NULL, @bd1 - INTERVAL 3 DAY, NULL),
  (CONCAT(@p, '000000031002'), @lt1, 'bua_an', 'Bữa trưa', '12:00:00', '[1,2,3,4,5,6,7]', 'Asia/Ho_Chi_Minh',
   JSON_OBJECT('mo_ta', 'Cơm gạo lứt 1 chén, ức gà áp chảo 150 g, rau luộc và canh bí', 'kcal', 550, 'anh_tep_tin_id', @anh_trua1),
   1, 0, 'dang_ap_dung', NULL, 1, @bd1, NULL, @bd1 - INTERVAL 3 DAY, NULL),
  (CONCAT(@p, '000000031003'), @lt1, 'bua_an', 'Bữa xế', '15:30:00', '[1,2,3,4,5,6,7]', 'Asia/Ho_Chi_Minh',
   JSON_OBJECT('mo_ta', 'Sữa chua không đường với một nắm hạt hạnh nhân', 'kcal', 180, 'anh_tep_tin_id', NULL),
   1, 0, 'dang_ap_dung', NULL, 1, @bd1, NULL, @bd1 - INTERVAL 3 DAY, NULL),
  (CONCAT(@p, '000000031004'), @lt1, 'bua_an', 'Bữa tối', '19:00:00', '[1,2,3,4,5,6,7]', 'Asia/Ho_Chi_Minh',
   JSON_OBJECT('mo_ta', 'Cá hồi nướng 120 g, khoai lang luộc, salad rau xanh với dầu olive', 'kcal', 480, 'anh_tep_tin_id', @anh_toi1),
   1, 0, 'dang_ap_dung', NULL, 1, @bd1, NULL, @bd1 - INTERVAL 3 DAY, NULL),
  (CONCAT(@p, '000000031005'), @lt1, 'can_nang', 'Cân nặng', '07:00:00', '[1,3,5]', 'Asia/Ho_Chi_Minh', '{}',
   0, 0, 'dang_ap_dung', NULL, 1, @bd1, NULL, @bd1 - INTERVAL 3 DAY, NULL),
  (CONCAT(@p, '000000031006'), @lt1, 'anh_co_the', 'Ảnh cơ thể', '07:00:00', '[1]', 'Asia/Ho_Chi_Minh', '{}',
   0, 0, 'dang_ap_dung', NULL, 2, @bd1, NULL, @bd1 - INTERVAL 3 DAY, NULL),
  (CONCAT(@p, '000000032001'), @lt2, 'bua_an', 'Bữa sáng', '06:30:00', '[1,2,3,4,5,6,7]', 'Asia/Ho_Chi_Minh',
   JSON_OBJECT('mo_ta', '3 quả trứng ốp la, 2 lát bánh mì nguyên cám, nửa quả bơ, 1 ly sữa tươi', 'kcal', 620, 'anh_tep_tin_id', @anh_sang2),
   1, 0, 'dang_ap_dung', NULL, 1, @bd2, NULL, @bd2 - INTERVAL 3 DAY, NULL),
  (CONCAT(@p, '000000032002'), @lt2, 'bua_an', 'Bữa trưa', '12:00:00', '[1,2,3,4,5,6,7]', 'Asia/Ho_Chi_Minh',
   JSON_OBJECT('mo_ta', 'Cơm trắng 1,5 chén, thịt bò xào hành tây 150 g, rau muống luộc', 'kcal', 720, 'anh_tep_tin_id', @anh_trua2),
   1, 0, 'dang_ap_dung', NULL, 1, @bd2, NULL, @bd2 - INTERVAL 3 DAY, NULL),
  (CONCAT(@p, '000000032003'), @lt2, 'bua_an', 'Bữa xế', '15:30:00', '[1,2,3,4,5,6,7]', 'Asia/Ho_Chi_Minh',
   JSON_OBJECT('mo_ta', 'Sinh tố chuối, bơ đậu phộng và 1 muỗng whey', 'kcal', 380, 'anh_tep_tin_id', NULL),
   1, 0, 'dang_ap_dung', NULL, 1, @bd2, NULL, @bd2 - INTERVAL 3 DAY, NULL),
  (CONCAT(@p, '000000032004'), @lt2, 'bua_an', 'Bữa tối', '19:30:00', '[1,2,3,4,5,6,7]', 'Asia/Ho_Chi_Minh',
   JSON_OBJECT('mo_ta', 'Ức gà nướng 180 g, khoai lang 200 g, súp lơ xanh hấp', 'kcal', 600, 'anh_tep_tin_id', @anh_toi2),
   1, 0, 'dang_ap_dung', NULL, 1, @bd2, NULL, @bd2 - INTERVAL 3 DAY, NULL),
  (CONCAT(@p, '000000032005'), @lt2, 'can_nang', 'Cân nặng', '07:00:00', '[1,3,5]', 'Asia/Ho_Chi_Minh', '{}',
   0, 0, 'dang_ap_dung', NULL, 1, @bd2, NULL, @bd2 - INTERVAL 3 DAY, NULL),
  (CONCAT(@p, '000000032006'), @lt2, 'anh_co_the', 'Ảnh cơ thể', '07:00:00', '[1]', 'Asia/Ho_Chi_Minh', '{}',
   0, 0, 'dang_ap_dung', NULL, 2, @bd2, NULL, @bd2 - INTERVAL 3 DAY, NULL);

-- 5. Lịch tập: ba buổi mỗi tuần, một dòng cho mỗi (tuần, buổi); bài tập giống nhau giữa các tuần
CREATE TEMPORARY TABLE tmp_buoi (lt CHAR(1), stt INT, thu INT, ten VARCHAR(160), gio TIME, chi_tiet JSON);
INSERT INTO tmp_buoi VALUES
  ('1', 1, 1, 'Upper A', '18:00:00', JSON_OBJECT('nhom_co', 'Ngực, vai, tay sau', 'thoi_luong_phut', 60, 'bai_tap', JSON_ARRAY(
    JSON_OBJECT('id', CONCAT(@p, '000000041001'), 'ten', 'Đẩy ngực với tạ đòn', 'so_set', 4, 'so_lan', '8–10 rep', 'link', NULL, 'anh_tep_tin_id', @anh_bt11),
    JSON_OBJECT('id', CONCAT(@p, '000000041002'), 'ten', 'Đẩy vai với tạ đơn', 'so_set', 3, 'so_lan', '10–12 rep', 'link', NULL, 'anh_tep_tin_id', NULL),
    JSON_OBJECT('id', CONCAT(@p, '000000041003'), 'ten', 'Kéo xô', 'so_set', 3, 'so_lan', '12 rep', 'link', NULL, 'anh_tep_tin_id', NULL),
    JSON_OBJECT('id', CONCAT(@p, '000000041004'), 'ten', 'Tay sau với cáp', 'so_set', 3, 'so_lan', '12 rep', 'link', NULL, 'anh_tep_tin_id', NULL)))),
  ('1', 2, 3, 'Lower B', '18:00:00', JSON_OBJECT('nhom_co', 'Chân, mông', 'thoi_luong_phut', 60, 'bai_tap', JSON_ARRAY(
    JSON_OBJECT('id', CONCAT(@p, '000000042001'), 'ten', 'Squat', 'so_set', 4, 'so_lan', '8–10 rep', 'link', NULL, 'anh_tep_tin_id', @anh_bt12),
    JSON_OBJECT('id', CONCAT(@p, '000000042002'), 'ten', 'Hip thrust', 'so_set', 3, 'so_lan', '12 rep', 'link', NULL, 'anh_tep_tin_id', NULL),
    JSON_OBJECT('id', CONCAT(@p, '000000042003'), 'ten', 'Romanian deadlift', 'so_set', 3, 'so_lan', '10 rep', 'link', NULL, 'anh_tep_tin_id', NULL),
    JSON_OBJECT('id', CONCAT(@p, '000000042004'), 'ten', 'Gập đùi sau', 'so_set', 3, 'so_lan', '12 rep', 'link', NULL, 'anh_tep_tin_id', NULL)))),
  ('1', 3, 5, 'Cardio và core', '18:00:00', JSON_OBJECT('nhom_co', 'Tim mạch, bụng', 'thoi_luong_phut', 45, 'bai_tap', JSON_ARRAY(
    JSON_OBJECT('id', CONCAT(@p, '000000043001'), 'ten', 'Chạy bộ nhẹ', 'so_set', 1, 'so_lan', '30 phút', 'link', NULL, 'anh_tep_tin_id', NULL),
    JSON_OBJECT('id', CONCAT(@p, '000000043002'), 'ten', 'Plank', 'so_set', 3, 'so_lan', '45 giây', 'link', NULL, 'anh_tep_tin_id', NULL),
    JSON_OBJECT('id', CONCAT(@p, '000000043003'), 'ten', 'Gập bụng', 'so_set', 3, 'so_lan', '15 rep', 'link', NULL, 'anh_tep_tin_id', NULL),
    JSON_OBJECT('id', CONCAT(@p, '000000043004'), 'ten', 'Leo núi tại chỗ', 'so_set', 3, 'so_lan', '30 giây', 'link', NULL, 'anh_tep_tin_id', NULL)))),
  ('2', 1, 1, 'Push', '17:30:00', JSON_OBJECT('nhom_co', 'Ngực, vai, tay sau', 'thoi_luong_phut', 70, 'bai_tap', JSON_ARRAY(
    JSON_OBJECT('id', CONCAT(@p, '000000044001'), 'ten', 'Đẩy ngực nghiêng với tạ đơn', 'so_set', 4, 'so_lan', '8–10 rep', 'link', NULL, 'anh_tep_tin_id', @anh_bt21),
    JSON_OBJECT('id', CONCAT(@p, '000000044002'), 'ten', 'Đẩy vai với tạ đòn', 'so_set', 3, 'so_lan', '8 rep', 'link', NULL, 'anh_tep_tin_id', NULL),
    JSON_OBJECT('id', CONCAT(@p, '000000044003'), 'ten', 'Dips', 'so_set', 3, 'so_lan', '10 rep', 'link', NULL, 'anh_tep_tin_id', NULL),
    JSON_OBJECT('id', CONCAT(@p, '000000044004'), 'ten', 'Nâng tạ đơn sang bên', 'so_set', 3, 'so_lan', '15 rep', 'link', NULL, 'anh_tep_tin_id', NULL)))),
  ('2', 2, 3, 'Pull', '17:30:00', JSON_OBJECT('nhom_co', 'Lưng, tay trước', 'thoi_luong_phut', 70, 'bai_tap', JSON_ARRAY(
    JSON_OBJECT('id', CONCAT(@p, '000000045001'), 'ten', 'Deadlift', 'so_set', 4, 'so_lan', '5 rep', 'link', NULL, 'anh_tep_tin_id', @anh_bt22),
    JSON_OBJECT('id', CONCAT(@p, '000000045002'), 'ten', 'Kéo xà', 'so_set', 3, 'so_lan', '8 rep', 'link', NULL, 'anh_tep_tin_id', NULL),
    JSON_OBJECT('id', CONCAT(@p, '000000045003'), 'ten', 'Chèo tạ đòn', 'so_set', 3, 'so_lan', '10 rep', 'link', NULL, 'anh_tep_tin_id', NULL),
    JSON_OBJECT('id', CONCAT(@p, '000000045004'), 'ten', 'Cuốn tạ đơn', 'so_set', 3, 'so_lan', '12 rep', 'link', NULL, 'anh_tep_tin_id', NULL)))),
  ('2', 3, 5, 'Legs', '17:30:00', JSON_OBJECT('nhom_co', 'Chân, bụng', 'thoi_luong_phut', 75, 'bai_tap', JSON_ARRAY(
    JSON_OBJECT('id', CONCAT(@p, '000000046001'), 'ten', 'Squat', 'so_set', 4, 'so_lan', '6–8 rep', 'link', NULL, 'anh_tep_tin_id', NULL),
    JSON_OBJECT('id', CONCAT(@p, '000000046002'), 'ten', 'Đạp đùi', 'so_set', 3, 'so_lan', '12 rep', 'link', NULL, 'anh_tep_tin_id', NULL),
    JSON_OBJECT('id', CONCAT(@p, '000000046003'), 'ten', 'Lunge với tạ đơn', 'so_set', 3, 'so_lan', '10 rep mỗi chân', 'link', NULL, 'anh_tep_tin_id', NULL),
    JSON_OBJECT('id', CONCAT(@p, '000000046004'), 'ten', 'Nâng bắp chân', 'so_set', 4, 'so_lan', '15 rep', 'link', NULL, 'anh_tep_tin_id', NULL))));

CREATE TEMPORARY TABLE tmp_tuan (n INT PRIMARY KEY);
INSERT INTO tmp_tuan WITH RECURSIVE t(n) AS (SELECT 1 UNION ALL SELECT n + 1 FROM t WHERE n < 12) SELECT n FROM t;

INSERT INTO lich_nhiem_vu
  (Id, lo_trinh_id, loai_nhiem_vu, tieu_de, gio_du_kien, cac_thu_trong_tuan, mui_gio, chi_tiet, co_nhac, nhac_truoc_phut,
   trang_thai, tuan, chu_ky_tuan, hieu_luc_tu, hieu_luc_den, ngay_tao, nguoi_tao)
SELECT CONCAT(@p, LPAD(CONCAT('3', b.lt, LPAD(w.n, 2, '0'), b.stt), 12, '0')),
       IF(b.lt = '1', @lt1, @lt2), 'buoi_tap', b.ten, b.gio, JSON_ARRAY(b.thu), 'Asia/Ho_Chi_Minh', b.chi_tiet, 1, 0,
       'dang_ap_dung', w.n, 1, IF(b.lt = '1', @bd1, @bd2), NULL, IF(b.lt = '1', @bd1, @bd2) - INTERVAL 3 DAY, NULL
FROM tmp_buoi b
JOIN tmp_tuan w ON w.n <= IF(b.lt = '1', 8, 12);

-- 6. Hai bảng phụ cho phần sinh dữ liệu theo ngày
CREATE TEMPORARY TABLE tmp_ngay (d INT PRIMARY KEY);
INSERT INTO tmp_ngay WITH RECURSIVE t(d) AS (SELECT 0 UNION ALL SELECT d + 1 FROM t WHERE d < 40) SELECT d FROM t;

CREATE TEMPORARY TABLE tmp_tv (tv CHAR(36), hv CHAR(36), lt CHAR(36), bd DATE, can_dau DECIMAL(5,1), doc DECIMAL(4,2));
INSERT INTO tmp_tv VALUES
  (@tv_quan, @hv_quan, @lt1, @bd1, 78.5, -0.17),
  (@tv_mai_anh, @hv_mai_anh, @lt2, @bd2, 62.0, 0.07),
  (@tv_vy, @hv_vy, @lt2, @bd2, 55.0, 0.05);

-- 7. Cân nặng: theo đúng thứ trong lịch nhắc cân nặng, giảm hoặc tăng dần có dao động nhỏ
INSERT INTO chi_so_co_the
  (Id, hoc_vien_id, lo_trinh_thanh_vien_id, lich_nhiem_vu_id, che_do_xem_anh, ngay_do, can_nang_kg, ghi_chu, nguoi_nhap_id, ngay_tao)
SELECT CONCAT(@p, LPAD(CONCAT('9', RIGHT(t.tv, 2), LPAD(n.d, 2, '0'), '0'), 12, '0')), t.hv, t.tv, l.Id, 'rieng_tu',
       TIMESTAMP(DATE_ADD(t.bd, INTERVAL n.d DAY), '07:30:00') - INTERVAL 7 HOUR,
       ROUND(t.can_dau + t.doc * n.d + (CAST(CRC32(CONCAT(t.tv, n.d)) % 5 AS SIGNED) - 2) * 0.1, 1),
       IF(n.d % 6 = 0, 'Cân lúc mới ngủ dậy, chưa ăn sáng.', NULL), t.hv,
       TIMESTAMP(DATE_ADD(t.bd, INTERVAL n.d DAY), '07:30:00') - INTERVAL 7 HOUR
FROM tmp_tv t
JOIN tmp_ngay n ON TIMESTAMP(DATE_ADD(t.bd, INTERVAL n.d DAY), '07:30:00') <= @gio_vn
JOIN lich_nhiem_vu l ON l.lo_trinh_id = t.lt AND l.loai_nhiem_vu = 'can_nang'
 AND JSON_CONTAINS(l.cac_thu_trong_tuan, CAST(WEEKDAY(DATE_ADD(t.bd, INTERVAL n.d DAY)) + 1 AS CHAR));

-- 8. Ảnh cơ thể theo mốc (kèm tệp). Khánh Vy để "Chỉ mình tôi" nên PT không thấy và chỉ thấy số ảnh bị ẩn.
INSERT INTO chi_so_co_the
  (Id, hoc_vien_id, lo_trinh_thanh_vien_id, lich_nhiem_vu_id, che_do_xem_anh, ngay_do, nguoi_nhap_id, ngay_tao)
VALUES
  (CONCAT(@p, '000000911011'), @hv_quan, @tv_quan, CONCAT(@p, '000000031006'), 'cho_pt', TIMESTAMP(@bd1 + INTERVAL 1 DAY, '07:40:00') - INTERVAL 7 HOUR, @hv_quan, TIMESTAMP(@bd1 + INTERVAL 1 DAY, '07:40:00') - INTERVAL 7 HOUR),
  (CONCAT(@p, '000000911141'), @hv_quan, @tv_quan, CONCAT(@p, '000000031006'), 'cho_pt', TIMESTAMP(@bd1 + INTERVAL 14 DAY, '07:40:00') - INTERVAL 7 HOUR, @hv_quan, TIMESTAMP(@bd1 + INTERVAL 14 DAY, '07:40:00') - INTERVAL 7 HOUR),
  (CONCAT(@p, '000000921011'), @hv_mai_anh, @tv_mai_anh, CONCAT(@p, '000000032006'), 'cho_pt', TIMESTAMP(@bd2 + INTERVAL 1 DAY, '07:40:00') - INTERVAL 7 HOUR, @hv_mai_anh, TIMESTAMP(@bd2 + INTERVAL 1 DAY, '07:40:00') - INTERVAL 7 HOUR),
  (CONCAT(@p, '000000931011'), @hv_vy, @tv_vy, CONCAT(@p, '000000032006'), 'rieng_tu', TIMESTAMP(@bd2 + INTERVAL 1 DAY, '07:40:00') - INTERVAL 7 HOUR, @hv_vy, TIMESTAMP(@bd2 + INTERVAL 1 DAY, '07:40:00') - INTERVAL 7 HOUR);

INSERT INTO tep_tin
  (Id, nguoi_tai_len_id, loai_doi_tuong, doi_tuong_id, muc_dich, s3_bucket, s3_key, ten_tep_goc, loai_mime, kich_thuoc_byte,
   che_do_truy_cap, trang_thai, ngay_tao, ngay_xac_nhan, trang_thai_xu_ly)
SELECT CONCAT(@p, f.id), f.hv, 'chi_so_co_the', CONCAT(@p, f.chi_so), 'progress', 'gymbase-files', CONCAT('progress/seed/', f.ten, '.jpg'),
       CONCAT(f.ten, '.jpg'), 'image/jpeg', 60000, 'rieng_tu', 'da_lien_ket', @bay_gio, @bay_gio, 'khong_can'
FROM (
  SELECT '000000050401' AS id, @hv_quan AS hv, '000000911011' AS chi_so, 'quan-d01' AS ten UNION ALL
  SELECT '000000050402', @hv_quan, '000000911141', 'quan-d14' UNION ALL
  SELECT '000000050403', @hv_mai_anh, '000000921011', 'maianh-d01' UNION ALL
  SELECT '000000050404', @hv_vy, '000000931011', 'khanhvy-d01'
) f;

-- 9. Check-in bữa ăn và buổi tập. Mỗi (thành viên, nhiệm vụ, ngày) một dòng; ~10% bị bỏ lỡ (không có dòng).
CREATE TEMPORARY TABLE tmp_ci AS
SELECT t.tv, t.hv, l.Id AS lich, l.loai_nhiem_vu AS loai, n.d,
       DATE_ADD(t.bd, INTERVAL n.d DAY) AS ngay, l.gio_du_kien AS gio,
       CAST(CRC32(CONCAT(t.tv, l.Id, n.d)) % 20 AS SIGNED) AS pat,
       CONCAT('7', RIGHT(t.tv, 2), LPAD(n.d, 2, '0'), RIGHT(l.Id, 5)) AS so
FROM tmp_tv t
JOIN tmp_ngay n ON DATE_ADD(t.bd, INTERVAL n.d DAY) <= @hom_nay
JOIN lich_nhiem_vu l ON l.lo_trinh_id = t.lt AND l.loai_nhiem_vu IN ('bua_an', 'buoi_tap')
 AND JSON_CONTAINS(l.cac_thu_trong_tuan, CAST(WEEKDAY(DATE_ADD(t.bd, INTERVAL n.d DAY)) + 1 AS CHAR))
 AND (l.tuan IS NULL OR l.tuan = n.d DIV 7 + 1)
WHERE DATE_ADD(t.bd, INTERVAL n.d DAY) < @hom_nay
   OR TIMESTAMP(DATE_ADD(t.bd, INTERVAL n.d DAY), l.gio_du_kien) <= @gio_vn - INTERVAL 45 MINUTE;

-- Bữa trưa của Minh Quân ở ngày 9, 12, 15 luôn có, đã duyệt và kèm ảnh.
UPDATE tmp_ci SET pat = 10 WHERE tv = @tv_quan AND d IN (9, 12, 15) AND lich = CONCAT(@p, '000000031002');
DELETE FROM tmp_ci WHERE pat < 2;

INSERT INTO nhat_ky_hoat_dong
  (Id, lo_trinh_thanh_vien_id, lich_nhiem_vu_id, hoc_vien_id, phien_ban_ke_hoach, loai_hoat_dong, ngay_hoat_dong,
   thoi_gian_thuc_hien, noi_dung, chi_tiet, trang_thai, ket_qua, phien_ban, nguoi_danh_gia_id, nhan_xet, ngay_danh_gia, ngay_tao)
SELECT CONCAT(@p, LPAD(c.so, 12, '0')), c.tv, c.lich, c.hv, 1, IF(c.loai = 'bua_an', 'an_uong', 'tap_luyen'), c.ngay,
       TIMESTAMP(c.ngay, c.gio) + INTERVAL 10 MINUTE - INTERVAL 7 HOUR,
       CASE WHEN c.pat IN (5, 9, 13) THEN IF(c.loai = 'bua_an', 'Ăn xong thấy no vừa, không thèm đồ ngọt.', 'Hơi mệt nhưng hoàn thành đủ bài.') END,
       JSON_OBJECT(
         'tieu_de', l.tieu_de, 'gio', TIME_FORMAT(l.gio_du_kien, '%H:%i'),
         'mo_ta', JSON_EXTRACT(l.chi_tiet, '$.mo_ta'), 'kcal', JSON_EXTRACT(l.chi_tiet, '$.kcal'),
         'anh_ke_hoach_tep_tin_id', JSON_EXTRACT(l.chi_tiet, '$.anh_tep_tin_id'),
         'nhom_co', JSON_EXTRACT(l.chi_tiet, '$.nhom_co'), 'thoi_luong_phut', JSON_EXTRACT(l.chi_tiet, '$.thoi_luong_phut'),
         'bai_tap', COALESCE(JSON_EXTRACT(l.chi_tiet, '$.bai_tap'), JSON_ARRAY()),
         'bai_tap_xong_ids',
           CASE WHEN c.loai = 'buoi_tap' AND c.pat NOT IN (2, 3, 4, 5) THEN JSON_EXTRACT(l.chi_tiet, '$.bai_tap[*].id')
                WHEN c.loai = 'buoi_tap' AND c.pat IN (3, 4, 5)
                  THEN JSON_ARRAY(JSON_EXTRACT(l.chi_tiet, '$.bai_tap[0].id'), JSON_EXTRACT(l.chi_tiet, '$.bai_tap[1].id'))
                ELSE JSON_ARRAY() END,
         'anh_tep_tin_ids', JSON_ARRAY()),
       CASE WHEN c.ngay >= @hom_nay - INTERVAL 2 DAY THEN 'cho_kiem_tra' WHEN c.pat IN (7, 14) THEN 'can_dieu_chinh' ELSE 'dat' END,
       CASE WHEN c.loai = 'bua_an' THEN IF(c.pat IN (2, 3), 'bo_bua', 'da_an')
            ELSE CASE WHEN c.pat = 2 THEN 'nghi_tap' WHEN c.pat IN (3, 4, 5) THEN 'tap_mot_phan' ELSE 'da_tap' END END,
       1,
       IF(c.ngay >= @hom_nay - INTERVAL 2 DAY, NULL, @pt),
       CASE WHEN c.ngay >= @hom_nay - INTERVAL 2 DAY THEN NULL
            WHEN c.pat IN (7, 14) THEN IF(c.loai = 'bua_an', 'Bữa này hơi nhiều tinh bột, lần sau giảm bớt cơm và thêm rau nhé.', 'Bạn bỏ dở khá nhiều bài, lần sau cố hoàn thành đủ số set nhé.')
            WHEN c.pat % 3 = 0 THEN 'Tốt lắm, giữ nhịp này nhé!'
            WHEN c.pat % 3 = 2 THEN 'Làm tốt, tuần sau mình tăng thêm một chút nhé.' END,
       IF(c.ngay >= @hom_nay - INTERVAL 2 DAY, NULL, TIMESTAMP(c.ngay, c.gio) + INTERVAL 3 HOUR - INTERVAL 7 HOUR + INTERVAL 10 MINUTE),
       TIMESTAMP(c.ngay, c.gio) + INTERVAL 10 MINUTE - INTERVAL 7 HOUR
FROM tmp_ci c
JOIN lich_nhiem_vu l ON l.Id = c.lich;

-- Ảnh cho ba check-in bữa trưa đã chọn
INSERT INTO tep_tin
  (Id, nguoi_tai_len_id, loai_doi_tuong, doi_tuong_id, muc_dich, s3_bucket, s3_key, ten_tep_goc, loai_mime, kich_thuoc_byte,
   che_do_truy_cap, trang_thai, ngay_tao, ngay_xac_nhan, trang_thai_xu_ly)
SELECT CONCAT(@p, LPAD(CONCAT('8', SUBSTRING(c.so, 2)), 12, '0')), c.hv, 'nhat_ky_hoat_dong', CONCAT(@p, LPAD(c.so, 12, '0')),
       'check_in', 'gymbase-files', CONCAT('check_in/seed/lt1-d', LPAD(c.d, 2, '0'), '.jpg'), CONCAT('bua-trua-d', c.d, '.jpg'),
       'image/jpeg', 80000, 'rieng_tu', 'da_lien_ket', @bay_gio, @bay_gio, 'khong_can'
FROM tmp_ci c
WHERE c.tv = @tv_quan AND c.d IN (9, 12, 15) AND c.lich = CONCAT(@p, '000000031002');

UPDATE nhat_ky_hoat_dong n
JOIN tmp_ci c ON n.Id = CONCAT(@p, LPAD(c.so, 12, '0'))
SET n.chi_tiet = JSON_SET(n.chi_tiet, '$.anh_tep_tin_ids', JSON_ARRAY(CONCAT(@p, LPAD(CONCAT('8', SUBSTRING(c.so, 2)), 12, '0'))))
WHERE c.tv = @tv_quan AND c.d IN (9, 12, 15) AND c.lich = CONCAT(@p, '000000031002');

DROP TEMPORARY TABLE tmp_ci;
DROP TEMPORARY TABLE tmp_tv;
DROP TEMPORARY TABLE tmp_ngay;
DROP TEMPORARY TABLE tmp_tuan;
DROP TEMPORARY TABLE tmp_buoi;

COMMIT;

-- Kiểm tra nhanh
SELECT lt.ten_lo_trinh, lt.loai_lo_trinh, lt.ngay_bat_dau, lt.ngay_ket_thuc,
       (SELECT COUNT(*) FROM lo_trinh_thanh_vien WHERE lo_trinh_id = lt.Id) AS thanh_vien,
       (SELECT COUNT(*) FROM lich_nhiem_vu WHERE lo_trinh_id = lt.Id) AS dong_lich,
       (SELECT COUNT(*) FROM nhat_ky_hoat_dong n JOIN lo_trinh_thanh_vien tv ON tv.Id = n.lo_trinh_thanh_vien_id WHERE tv.lo_trinh_id = lt.Id) AS check_in,
       (SELECT COUNT(*) FROM chi_so_co_the c JOIN lo_trinh_thanh_vien tv ON tv.Id = c.lo_trinh_thanh_vien_id WHERE tv.lo_trinh_id = lt.Id) AS chi_so
FROM lo_trinh lt WHERE lt.Id IN (@lt1, @lt2);
