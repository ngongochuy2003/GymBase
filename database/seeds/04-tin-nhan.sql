-- Seed tin nhắn cho development/test: 4 cuộc trò chuyện trực tiếp (một cuộc ở trạng thái chờ chấp nhận) và 1 Nhóm chat,
-- có tin chữ, ảnh, video, ghi âm, tin thu hồi, cảm xúc và tin chưa đọc. KHÔNG chạy trên production.
--
-- Cần chạy 01-nguoi-dung-ket-ban.sql trước. Các cuộc trò chuyện đều có PT Minh Khôi (hv/pt 102) hoặc Khánh Vy (117), hai tài khoản
-- hay dùng để thử, nên đăng nhập một trong hai là thấy ngay:
--
--   Minh Khôi (102) <-> Mai Anh (112)     8 tin, có ảnh và ghi âm, Minh Khôi còn 2 tin chưa đọc
--   Minh Khôi (102) <-> Bảo Ngọc (113)    6 tin, có video và một tin đã thu hồi
--   Mai Anh (112)   <-> Khánh Vy (117)    7 tin, có 2 ảnh và cảm xúc
--   Đức Anh (101)   -> Khánh Vy (117)     lời nhắn chờ chấp nhận (Khánh Vy là người gửi)
--   Nhóm "Hội tập sáng Q7"                5 thành viên (101, 102, 111, 112, 117), 9 tin có ảnh và video
--
-- Chỉ xóa và tạo lại dữ liệu có ID tiền tố 00000000-5eed-. Hai cuộc trò chuyện có sẵn từ seed lộ trình/thử tay (Minh Khôi và Minh Quân; Nhóm
-- "Nhóm tăng cơ 12 tuần") chỉ được thay các tin rác ("Hi", "a", "aa") bằng nội dung thật và thêm tin mới; tin nhắn khác không bị đụng tới. Ngày gửi tính từ
-- hôm nay. Chạy lại được nhiều lần. Sau đó nạp ảnh, video, ghi âm: node database/scripts/nap-anh-seed-tin-nhan.mjs
-- (chưa nạp thì tin có tệp hiện ô trống). Worker nền của API tự tạo ảnh xem trước cho các tệp này.

SET NAMES utf8mb4;

SET @bay_gio = UTC_TIMESTAMP(6);
SET @p = '00000000-5eed-7000-8000-';
SET @duc_anh = CONCAT(@p, '000000000101'), @minh_khoi = CONCAT(@p, '000000000102'), @quan = CONCAT(@p, '000000000111');
SET @mai_anh = CONCAT(@p, '000000000112'), @bao_ngoc = CONCAT(@p, '000000000113'), @khanh_vy = CONCAT(@p, '000000000117');

START TRANSACTION;

-- 0. Dọn seed cũ
DELETE FROM cam_xuc_tin_nhan WHERE tin_nhan_id LIKE '00000000-5eed-7000-8000-%';
DELETE FROM tin_nhan WHERE Id LIKE '00000000-5eed-7000-8000-%';
DELETE FROM tep_tin WHERE Id LIKE '00000000-5eed-7000-8000-%' AND s3_key LIKE 'tin_nhan/seed/%';
DELETE FROM thanh_vien_cuoc_tro_chuyen WHERE cuoc_tro_chuyen_id LIKE '00000000-5eed-7000-8000-%';
DELETE FROM cuoc_tro_chuyen WHERE Id LIKE '00000000-5eed-7000-8000-%';

-- 1. Cuộc trò chuyện (Id 70001..70005); thu_tu_cuoi và ngày cập nhật chỉnh lại ở cuối
INSERT INTO cuoc_tro_chuyen
  (Id, loai_cuoc_tro_chuyen, ma_hoi_thoai_doi, ten_nhom, ngay_tao, ngay_cap_nhat, ngay_chap_nhan, nguoi_khoi_tao_id,
   trang_thai_hoi_thoai, thu_tu_cuoi, lo_trinh_id)
SELECT CONCAT(@p, LPAD(70000 + c.so, 12, '0')), c.loai, c.ma, c.ten, @bay_gio - INTERVAL 3 DAY, @bay_gio,
       IF(c.trang_thai = 'da_chap_nhan', @bay_gio - INTERVAL 3 DAY, NULL), c.khoi_tao, c.trang_thai, 0, NULL
FROM (
  SELECT 1 AS so, 'truc_tiep' AS loai, CONCAT(@minh_khoi, '|', @mai_anh) AS ma, NULL AS ten, @minh_khoi AS khoi_tao, 'da_chap_nhan' AS trang_thai UNION ALL
  SELECT 2, 'truc_tiep', CONCAT(@minh_khoi, '|', @bao_ngoc), NULL, @minh_khoi, 'da_chap_nhan' UNION ALL
  SELECT 3, 'truc_tiep', CONCAT(@mai_anh, '|', @khanh_vy), NULL, @mai_anh, 'da_chap_nhan' UNION ALL
  SELECT 4, 'truc_tiep', CONCAT(@duc_anh, '|', @khanh_vy), NULL, @khanh_vy, 'dang_cho' UNION ALL
  SELECT 5, 'nhom', NULL, 'Hội tập sáng Q7', @minh_khoi, 'da_chap_nhan'
) c;

-- 2. Thành viên; ngay_doc_den NULL là chưa đọc gì. Minh Khôi chỉ đọc đến trước 2 tin cuối của cuộc 1.
INSERT INTO thanh_vien_cuoc_tro_chuyen (cuoc_tro_chuyen_id, tai_khoan_id, ngay_tham_gia, ngay_doc_den, tat_chuong, thu_tu_vao)
SELECT CONCAT(@p, LPAD(70000 + m.so, 12, '0')), m.tk, @bay_gio - INTERVAL 3 DAY, @bay_gio - INTERVAL m.doc_phut MINUTE, 0, 0
FROM (
  SELECT 1 AS so, @minh_khoi AS tk, 40 AS doc_phut UNION ALL SELECT 1, @mai_anh, 0 UNION ALL
  SELECT 2, @minh_khoi, 0 UNION ALL SELECT 2, @bao_ngoc, 0 UNION ALL
  SELECT 3, @mai_anh, 0 UNION ALL SELECT 3, @khanh_vy, 0 UNION ALL
  SELECT 4, @duc_anh, 0 UNION ALL SELECT 4, @khanh_vy, 0 UNION ALL
  SELECT 5, @duc_anh, 0 UNION ALL SELECT 5, @minh_khoi, 0 UNION ALL SELECT 5, @quan, 0 UNION ALL
  SELECT 5, @mai_anh, 0 UNION ALL SELECT 5, @khanh_vy, 0
) m;

-- 3. Tin nhắn: [cuộc, số thứ tự (= thu_tu), người gửi, nội dung, tệp (anh, video, ghi_am), thu hồi, số phút trước]
CREATE TEMPORARY TABLE tmp_tin (
  cuoc INT, n INT, gui VARCHAR(36), noi_dung TEXT, tep VARCHAR(8), thu_hoi TINYINT, phut INT
) DEFAULT CHARSET = utf8mb4;
INSERT INTO tmp_tin VALUES
  (1, 1, @mai_anh,   'Chào thầy, em muốn hỏi về giáo án tuần này ạ.', NULL, 0, 300),
  (1, 2, @minh_khoi, 'Chào Mai Anh, tuần này mình tập chân và vai nhé.', NULL, 0, 295),
  (1, 3, @minh_khoi, 'Nhớ khởi động kỹ 10 phút trước khi vào bài.', NULL, 0, 294),
  (1, 4, @mai_anh,   'Hôm qua em tập squat, thầy xem form giúp em với.', 'anh', 0, 120),
  (1, 5, @minh_khoi, 'Lưng giữ thẳng hơn một chút, đầu gối đừng đổ vào trong nhé.', NULL, 0, 100),
  (1, 6, @minh_khoi, NULL, 'ghi_am', 0, 98),
  (1, 7, @mai_anh,   'Em hiểu rồi ạ, mai em tập lại.', NULL, 0, 35),
  (1, 8, @mai_anh,   'Cảm ơn thầy nhiều!', NULL, 0, 30),
  (2, 1, @bao_ngoc,  'Anh ơi, em vừa nấu xong bữa tối theo thực đơn.', NULL, 0, 600),
  (2, 2, @minh_khoi, 'Tuyệt, gửi anh xem thử nhé.', NULL, 0, 590),
  (2, 3, @bao_ngoc,  'Đây ạ, em quay lúc đang dọn ra đĩa.', 'video', 0, 585),
  (2, 4, @bao_ngoc,  'Em gửi nhầm tin này, anh bỏ qua giúp em.', NULL, 1, 580),
  (2, 5, @minh_khoi, 'Trông ổn đó, nhớ ăn chậm và uống đủ nước.', NULL, 0, 570),
  (2, 6, @bao_ngoc,  'Dạ vâng ạ.', NULL, 0, 565),
  (3, 1, @mai_anh,   'Vy ơi, mai đi tập cùng nhau không?', NULL, 0, 1500),
  (3, 2, @khanh_vy,  'Đi chứ! Mình đã chụp lại bài tập hôm nay này.', 'anh', 0, 1490),
  (3, 3, @mai_anh,   'Đẹp quá, tập vai à?', NULL, 0, 1485),
  (3, 4, @khanh_vy,  'Ừ, 4 hiệp đẩy tạ qua đầu.', NULL, 0, 1480),
  (3, 5, @khanh_vy,  'Còn đây là bữa trưa của mình.', 'anh', 0, 1475),
  (3, 6, @mai_anh,   'Nhìn ngon ghê, gửi công thức cho mình với.', NULL, 0, 1470),
  (3, 7, @khanh_vy,  'Ok, tối mình gửi nhé.', NULL, 0, 1465),
  (4, 1, @khanh_vy,  'Chào PT, em thấy hồ sơ của anh và muốn xin tư vấn lộ trình giảm mỡ ạ.', NULL, 0, 45),
  (5, 1, @minh_khoi, 'Chào cả nhà, lập nhóm để rủ nhau tập sáng nhé.', NULL, 0, 4000),
  (5, 2, @quan,      'Em tham gia ạ!', NULL, 0, 3990),
  (5, 3, @duc_anh,   'Sáng nay 6 giờ ở phòng gym Q7, mọi người nhớ mang khăn.', 'anh', 0, 3000),
  (5, 4, @mai_anh,   'Mình sẽ đến sớm 10 phút.', NULL, 0, 2990),
  (5, 5, @khanh_vy,  'Cho mình hỏi hôm nay tập gì vậy?', NULL, 0, 2980),
  (5, 6, @minh_khoi, 'Hôm nay tập lưng và tay trước, đây là bài mẫu.', 'video', 0, 2970),
  (5, 7, @quan,      'Em xin phép đến trễ khoảng 15 phút ạ.', NULL, 0, 2960),
  (5, 8, @duc_anh,   'Không sao, vào ngay khi tới nhé.', NULL, 0, 2950),
  (5, 9, @khanh_vy,  'Hẹn gặp mọi người!', NULL, 0, 200);

INSERT INTO tin_nhan
  (Id, cuoc_tro_chuyen_id, nguoi_gui_id, ma_tin_nhan_client, loai_tin_nhan, noi_dung, tra_loi_tin_nhan_id, ngay_gui, ngay_xoa,
   thu_tu, thu_tu_thay_doi, cuoc_goi_id, loai_tep, tep_tin_id)
SELECT CONCAT(@p, LPAD(71000 + t.cuoc * 100 + t.n, 12, '0')), CONCAT(@p, LPAD(70000 + t.cuoc, 12, '0')), t.gui, UUID(),
       CASE WHEN t.thu_hoi = 1 THEN 'van_ban' WHEN t.tep IS NULL THEN 'van_ban'
            WHEN t.noi_dung IS NULL THEN 'tep_tin' ELSE 'hon_hop' END,
       IF(t.thu_hoi = 1, NULL, t.noi_dung), NULL, @bay_gio - INTERVAL t.phut MINUTE,
       IF(t.thu_hoi = 1, @bay_gio - INTERVAL (t.phut - 2) MINUTE, NULL), t.n, t.n, NULL, t.tep,
       IF(t.tep IS NULL, NULL, CONCAT(@p, LPAD(72000 + t.cuoc * 100 + t.n, 12, '0')))
FROM tmp_tin t;

-- 4. Tệp đính kèm (khóa S3 khớp nap-anh-seed-tin-nhan.mjs: tin_nhan/seed/c<cuộc>-<số>.<đuôi>)
INSERT INTO tep_tin
  (Id, nguoi_tai_len_id, loai_doi_tuong, doi_tuong_id, muc_dich, s3_bucket, s3_key, ten_tep_goc, loai_mime, kich_thuoc_byte,
   che_do_truy_cap, trang_thai, ngay_tao, ngay_xac_nhan, trang_thai_xu_ly)
SELECT CONCAT(@p, LPAD(72000 + t.cuoc * 100 + t.n, 12, '0')), t.gui, 'tin_nhan',
       CONCAT(@p, LPAD(71000 + t.cuoc * 100 + t.n, 12, '0')),
       CASE t.tep WHEN 'anh' THEN 'tin_nhan_anh' WHEN 'video' THEN 'tin_nhan_video' ELSE 'tin_nhan_ghi_am' END,
       'gymbase-files',
       CONCAT('tin_nhan/seed/c', t.cuoc, '-', t.n, CASE t.tep WHEN 'anh' THEN '.jpg' WHEN 'video' THEN '.mp4' ELSE '.m4a' END),
       CONCAT('c', t.cuoc, '-', t.n, CASE t.tep WHEN 'anh' THEN '.jpg' WHEN 'video' THEN '.mp4' ELSE '.m4a' END),
       CASE t.tep WHEN 'anh' THEN 'image/jpeg' WHEN 'video' THEN 'video/mp4' ELSE 'audio/mp4' END,
       CASE t.tep WHEN 'anh' THEN 90000 WHEN 'video' THEN 30000 ELSE 20000 END,
       'rieng_tu', 'da_lien_ket', @bay_gio - INTERVAL t.phut MINUTE, @bay_gio - INTERVAL t.phut MINUTE, 'khong_can'
FROM tmp_tin t WHERE t.tep IS NOT NULL;

-- 5. Cảm xúc: [cuộc, số tin, người thả, cảm xúc]
INSERT INTO cam_xuc_tin_nhan (tin_nhan_id, tai_khoan_id, cam_xuc, ngay_tao)
SELECT CONCAT(@p, LPAD(71000 + c.cuoc * 100 + c.n, 12, '0')), c.nguoi, c.cam_xuc, @bay_gio - INTERVAL 10 MINUTE
FROM (
  SELECT 3 AS cuoc, 2 AS n, @mai_anh AS nguoi, '❤️' AS cam_xuc UNION ALL
  SELECT 3, 5, @mai_anh, '😮' UNION ALL
  SELECT 1, 5, @mai_anh, '👍' UNION ALL
  SELECT 5, 3, @mai_anh, '👍' UNION ALL
  SELECT 5, 3, @quan, '❤️' UNION ALL
  SELECT 5, 6, @khanh_vy, '😆'
) c;

-- 6. Chốt thu_tu_cuoi và ngày cập nhật theo tin cuối của từng cuộc
UPDATE cuoc_tro_chuyen c
JOIN (SELECT cuoc_tro_chuyen_id, MAX(thu_tu) AS cuoi, MAX(ngay_gui) AS ngay FROM tin_nhan
      WHERE Id LIKE '00000000-5eed-7000-8000-%' GROUP BY cuoc_tro_chuyen_id) t ON t.cuoc_tro_chuyen_id = c.Id
SET c.thu_tu_cuoi = t.cuoi, c.ngay_cap_nhat = t.ngay;

DROP TEMPORARY TABLE tmp_tin;

-- 7. Hai cuộc trò chuyện có sẵn: thay tin rác bằng nội dung thật rồi thêm tin mới (tìm theo mã đôi và lộ trình, nên không phụ thuộc Id sinh ngẫu nhiên)
SET @c_quan = (SELECT Id FROM cuoc_tro_chuyen WHERE ma_hoi_thoai_doi = CONCAT(@minh_khoi, '|', @quan));
SET @c_nhom = (SELECT Id FROM cuoc_tro_chuyen WHERE lo_trinh_id = CONCAT(@p, '000000000202'));

UPDATE tin_nhan SET noi_dung = 'Chào Quân, chào mừng em vào lộ trình tăng cơ. Mình bắt đầu từ tuần này nhé.'
WHERE cuoc_tro_chuyen_id = @c_quan AND thu_tu = 1 AND noi_dung = 'Hi';
UPDATE tin_nhan SET noi_dung = 'Chào cả nhóm, hôm nay mình bắt đầu tuần 2 nhé!'
WHERE cuoc_tro_chuyen_id = @c_nhom AND thu_tu = 1 AND noi_dung = 'aa';
UPDATE tin_nhan SET noi_dung = 'Chào mừng các bạn. Tuần này tập ngực và vai vào thứ Hai, thứ Tư, thứ Sáu.'
WHERE cuoc_tro_chuyen_id = @c_nhom AND thu_tu = 2 AND noi_dung = 'a';
UPDATE tin_nhan SET noi_dung = 'Mọi người nhớ check-in sau mỗi buổi để mình theo dõi tiến độ.'
WHERE cuoc_tro_chuyen_id = @c_nhom AND thu_tu = 3 AND noi_dung = 'a';

SET @max_quan = (SELECT COALESCE(MAX(thu_tu), 0) FROM tin_nhan WHERE cuoc_tro_chuyen_id = @c_quan);
SET @max_nhom = (SELECT COALESCE(MAX(thu_tu), 0) FROM tin_nhan WHERE cuoc_tro_chuyen_id = @c_nhom);

-- [cuộc (6 = Minh Quân, 7 = Nhóm tăng cơ), số thứ tự mới, người gửi, nội dung, số phút trước]
CREATE TEMPORARY TABLE tmp_them (cuoc INT, n INT, gui VARCHAR(36), noi_dung TEXT, phut INT) DEFAULT CHARSET = utf8mb4;
INSERT INTO tmp_them VALUES
  (6, 1, @quan,      'Dạ em chào thầy, em đã xem lịch tập rồi ạ.', 2000),
  (6, 2, @minh_khoi, 'Tốt. Buổi đầu em tập nhẹ thôi, tập trung vào kỹ thuật.', 1990),
  (6, 3, @quan,      'Em nên ăn gì trước khi tập hả thầy?', 1980),
  (6, 4, @minh_khoi, 'Ăn nhẹ trước khoảng 1 tiếng: chuối hoặc yến mạch, và uống đủ nước.', 1975),
  (6, 5, @quan,      'Dạ, em cảm ơn thầy!', 1970),
  (7, 1, @mai_anh,   'Em đã tập xong buổi sáng, cảm giác khá ổn ạ.', 1500),
  (7, 2, @minh_khoi, 'Giỏi lắm! Nhớ giãn cơ sau buổi tập nhé.', 1490),
  (7, 3, @khanh_vy,  'Em hơi đau vai sau bài đẩy tạ, có sao không thầy?', 900),
  (7, 4, @minh_khoi, 'Đau nhẹ là bình thường. Nếu đau nhói thì dừng bài đó và báo mình nhé.', 880),
  (7, 5, @mai_anh,   'Mình cũng bị hôm đầu, vài ngày là hết thôi bạn.', 870);

INSERT INTO tin_nhan
  (Id, cuoc_tro_chuyen_id, nguoi_gui_id, ma_tin_nhan_client, loai_tin_nhan, noi_dung, tra_loi_tin_nhan_id, ngay_gui, ngay_xoa,
   thu_tu, thu_tu_thay_doi, cuoc_goi_id, loai_tep, tep_tin_id)
SELECT CONCAT(@p, LPAD(71000 + t.cuoc * 100 + t.n, 12, '0')), IF(t.cuoc = 6, @c_quan, @c_nhom), t.gui, UUID(), 'van_ban',
       t.noi_dung, NULL, @bay_gio - INTERVAL t.phut MINUTE, NULL,
       t.n + IF(t.cuoc = 6, @max_quan, @max_nhom), t.n + IF(t.cuoc = 6, @max_quan, @max_nhom), NULL, NULL, NULL
FROM tmp_them t
WHERE IF(t.cuoc = 6, @c_quan, @c_nhom) IS NOT NULL;

UPDATE cuoc_tro_chuyen c
JOIN (SELECT cuoc_tro_chuyen_id, MAX(thu_tu) AS cuoi, MAX(ngay_gui) AS ngay FROM tin_nhan
      WHERE cuoc_tro_chuyen_id IN (@c_quan, @c_nhom) GROUP BY cuoc_tro_chuyen_id) t ON t.cuoc_tro_chuyen_id = c.Id
SET c.thu_tu_cuoi = t.cuoi, c.ngay_cap_nhat = t.ngay;

DROP TEMPORARY TABLE tmp_them;

COMMIT;
