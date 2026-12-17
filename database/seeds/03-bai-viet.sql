-- Seed bài viết cho development/test: 12 bài (văn bản, ảnh, video, hỗn hợp) kèm lượt thích và bình luận.
-- KHÔNG chạy trên production.
--
-- XÓA TOÀN BỘ bài viết đang có (kể cả bài tạo thật), tương tác và tệp đính kèm của chúng, rồi tạo lại 12 bài mẫu.
-- Cần chạy 01-nguoi-dung-ket-ban.sql trước (tác giả và người tương tác là tài khoản seed). Ngày đăng tính từ hôm nay
-- nên bài luôn mới. Chạy lại được nhiều lần.
--
-- Sau khi chạy SQL, nạp ảnh và video lên MinIO: node database/scripts/nap-anh-seed-bai-viet.mjs
-- (chưa nạp thì app hiện ô ảnh trống). Khóa S3 `bai_viet/seed/*` khớp với script.

SET NAMES utf8mb4;

SET @bay_gio = UTC_TIMESTAMP(6);
SET @p = '00000000-5eed-7000-8000-';

-- Tác giả và người tương tác (khớp 01-nguoi-dung-ket-ban.sql)
SET @duc_anh = CONCAT(@p, '000000000101'), @minh_khoi = CONCAT(@p, '000000000102'), @thu_ha = CONCAT(@p, '000000000103');
SET @quan = CONCAT(@p, '000000000111'), @mai_anh = CONCAT(@p, '000000000112'), @bao_ngoc = CONCAT(@p, '000000000113');
SET @gia_huy = CONCAT(@p, '000000000114'), @thao_linh = CONCAT(@p, '000000000115'), @tuan_kiet = CONCAT(@p, '000000000116');
SET @khanh_vy = CONCAT(@p, '000000000117'), @hong_nhung = CONCAT(@p, '000000000119');

START TRANSACTION;

-- 0. Dọn bài viết cũ
-- Xóa bình luận trả lời trước, vì khóa ngoại tự tham chiếu không cho xóa bình luận cha trước.
DELETE FROM tuong_tac_bai_viet WHERE tuong_tac_cha_id IS NOT NULL;
DELETE FROM tuong_tac_bai_viet;
DELETE FROM tep_tin WHERE loai_doi_tuong = 'bai_viet';
DELETE FROM bai_viet;

-- 1. Bài viết (Id 60001..60012)
INSERT INTO bai_viet
  (Id, tac_gia_id, noi_dung, loai_bai_viet, che_do_hien_thi, trang_thai, ngay_dang, ngay_tao, nguoi_tao)
SELECT CONCAT(@p, LPAD(60000 + b.so, 12, '0')), b.tac_gia, b.noi_dung, b.loai, 'cong_khai', 'da_dang',
       @bay_gio - INTERVAL b.gio_truoc HOUR, @bay_gio - INTERVAL b.gio_truoc HOUR, b.tac_gia
FROM (
  SELECT 1 AS so, @duc_anh AS tac_gia, 'hon_hop' AS loai, 2 AS gio_truoc,
    'Squat đúng form: chân rộng bằng vai, đầu gối thẳng hướng mũi chân, lưng giữ trung lập và hạ sâu tới khi đùi song song sàn. Tập nhẹ mà chuẩn thì lên tạ sau vẫn an toàn.' AS noi_dung UNION ALL
  SELECT 2, @mai_anh, 'hinh_anh', 5, 'Bữa trưa hôm nay: cơm gạo lứt, ức gà áp chảo và rau củ. Đủ đạm, đủ no, không thèm ăn vặt chiều.' UNION ALL
  SELECT 3, @quan, 'hon_hop', 9, 'Tuần 3 của lộ trình tăng cơ: tạ squat lên 70 kg x 8 rep. Cảm ơn PT Minh Khôi đã chỉnh form cho em!' UNION ALL
  SELECT 4, @thu_ha, 'van_ban', 14, 'Ngủ đủ 7 đến 8 tiếng quan trọng không kém buổi tập. Cơ bắp phát triển lúc nghỉ ngơi chứ không phải lúc nâng tạ. Tối nay tắt màn hình sớm 30 phút nhé cả nhà.' UNION ALL
  SELECT 5, @minh_khoi, 'video', 20, 'Bài tập mẫu cho người mới: plank 3 hiệp x 30 giây. Giữ bụng siết, mông không nhô cao, thở đều.' UNION ALL
  SELECT 6, @bao_ngoc, 'hinh_anh', 27, 'Meal prep Chủ nhật: chuẩn bị sẵn 5 hộp cho tuần này. Ăn đúng kế hoạch dễ hơn nhiều khi đã có sẵn đồ trong tủ lạnh.' UNION ALL
  SELECT 7, @gia_huy, 'van_ban', 33, 'Mọi người cho mình hỏi: mới tập được hai tuần thì nên tập mấy buổi một tuần để không bị quá sức? Mình đang tập 5 buổi và thấy hơi mệt.' UNION ALL
  SELECT 8, @thao_linh, 'hon_hop', 41, 'Check-in cuối tháng: giảm được 2,5 kg và vòng eo gọn hơn thấy rõ. Kiên trì đúng lộ trình là có kết quả.' UNION ALL
  SELECT 9, @khanh_vy, 'video', 50, 'Buổi tập vai sáng nay. Mình đang tập đẩy tạ qua đầu với mức tạ nhẹ để làm quen kỹ thuật trước.' UNION ALL
  SELECT 10, @hong_nhung, 'hinh_anh', 62, 'Góc tập yêu thích của mình. Phòng gym vắng vào buổi sáng nên tập thoải mái hơn hẳn.' UNION ALL
  SELECT 11, @duc_anh, 'van_ban', 75, 'Thử thách 7 ngày uống đủ 2 lít nước mỗi ngày. Ai tham gia bình luận "Tham gia" bên dưới, cuối tuần mình sẽ tổng kết và tặng một buổi tư vấn miễn phí.' UNION ALL
  SELECT 12, @thu_ha, 'hon_hop', 90, 'Gợi ý bữa sáng 400 kcal: yến mạch nấu sữa không đường, 2 quả trứng luộc và một quả chuối. Nhanh, đủ chất, hợp cho người bận rộn.'
) b;

-- 2. Tệp đính kèm: [bài, thứ tự, đuôi khóa S3, loại tệp]
INSERT INTO tep_tin
  (Id, nguoi_tai_len_id, loai_doi_tuong, doi_tuong_id, muc_dich, s3_bucket, s3_key, ten_tep_goc, loai_mime, kich_thuoc_byte,
   che_do_truy_cap, trang_thai, thu_tu_hien_thi, ngay_tao, ngay_xac_nhan, trang_thai_xu_ly)
SELECT CONCAT(@p, LPAD(61000 + f.so * 10 + f.stt, 12, '0')), bv.tac_gia_id, 'bai_viet', bv.Id, 'post', 'gymbase-files',
       CONCAT('bai_viet/seed/p', LPAD(f.so, 2, '0'), '-', f.stt, IF(f.video, '.mp4', '.jpg')),
       CONCAT('p', f.so, '-', f.stt, IF(f.video, '.mp4', '.jpg')), IF(f.video, 'video/mp4', 'image/jpeg'),
       IF(f.video, 400000, 90000), 'cong_khai', 'da_lien_ket', f.stt, bv.ngay_tao, bv.ngay_tao, 'khong_can'
FROM (
  SELECT 1 AS so, 1 AS stt, 0 AS video UNION ALL SELECT 1, 2, 0 UNION ALL
  SELECT 2, 1, 0 UNION ALL SELECT 3, 1, 0 UNION ALL
  SELECT 5, 1, 1 UNION ALL SELECT 6, 1, 0 UNION ALL SELECT 6, 2, 0 UNION ALL SELECT 8, 1, 0 UNION ALL SELECT 8, 2, 0 UNION ALL
  SELECT 8, 3, 0 UNION ALL SELECT 9, 1, 1 UNION ALL SELECT 10, 1, 0 UNION ALL SELECT 12, 1, 0
) f
JOIN bai_viet bv ON bv.Id = CONCAT(@p, LPAD(60000 + f.so, 12, '0'));

-- 3. Lượt thích: [bài, người thích]
INSERT INTO tuong_tac_bai_viet (Id, bai_viet_id, tai_khoan_id, loai_tuong_tac, ngay_tao)
SELECT CONCAT(@p, LPAD(62000 + t.so * 10 + t.stt, 12, '0')), CONCAT(@p, LPAD(60000 + t.so, 12, '0')), t.nguoi, 'thich',
       @bay_gio - INTERVAL (t.so * 2) HOUR
FROM (
  SELECT 1 AS so, 1 AS stt, @quan AS nguoi UNION ALL SELECT 1, 2, @mai_anh UNION ALL SELECT 1, 3, @bao_ngoc UNION ALL SELECT 1, 4, @thao_linh UNION ALL
  SELECT 2, 1, @duc_anh UNION ALL SELECT 2, 2, @thu_ha UNION ALL SELECT 2, 3, @bao_ngoc UNION ALL
  SELECT 3, 1, @minh_khoi UNION ALL SELECT 3, 2, @mai_anh UNION ALL SELECT 3, 3, @gia_huy UNION ALL SELECT 3, 4, @khanh_vy UNION ALL
  SELECT 3, 5, @thao_linh UNION ALL
  SELECT 4, 1, @quan UNION ALL SELECT 4, 2, @hong_nhung UNION ALL
  SELECT 5, 1, @quan UNION ALL SELECT 5, 2, @mai_anh UNION ALL SELECT 5, 3, @gia_huy UNION ALL SELECT 5, 4, @bao_ngoc UNION ALL
  SELECT 6, 1, @thu_ha UNION ALL SELECT 6, 2, @mai_anh UNION ALL
  SELECT 8, 1, @duc_anh UNION ALL SELECT 8, 2, @minh_khoi UNION ALL SELECT 8, 3, @khanh_vy UNION ALL SELECT 8, 4, @hong_nhung UNION ALL
  SELECT 9, 1, @minh_khoi UNION ALL SELECT 9, 2, @quan UNION ALL
  SELECT 10, 1, @mai_anh UNION ALL SELECT 11, 1, @quan UNION ALL SELECT 11, 2, @bao_ngoc UNION ALL SELECT 11, 3, @thao_linh UNION ALL
  SELECT 12, 1, @mai_anh UNION ALL SELECT 12, 2, @khanh_vy
) t;

-- 4. Bình luận: [bài, số thứ tự, người, nội dung, bình luận cha (số thứ tự cùng bài)]
INSERT INTO tuong_tac_bai_viet (Id, bai_viet_id, tai_khoan_id, loai_tuong_tac, noi_dung, tuong_tac_cha_id, ngay_tao)
SELECT CONCAT(@p, LPAD(63000 + c.so * 10 + c.stt, 12, '0')), CONCAT(@p, LPAD(60000 + c.so, 12, '0')), c.nguoi, 'binh_luan',
       c.noi_dung, IF(c.cha IS NULL, NULL, CONCAT(@p, LPAD(63000 + c.so * 10 + c.cha, 12, '0'))),
       @bay_gio - INTERVAL (c.so * 2 - c.stt) HOUR
FROM (
  SELECT 1 AS so, 1 AS stt, @quan AS nguoi, 'Cảm ơn PT, em sẽ tập lại theo hướng dẫn này.' AS noi_dung, NULL AS cha UNION ALL
  SELECT 1, 2, @duc_anh, 'Cứ tập nhẹ trước, khi nào chuẩn thì mình lên tạ nhé.', 1 UNION ALL
  SELECT 3, 1, @minh_khoi, 'Tiến bộ rất tốt, tuần sau mình thử 72,5 kg nhé.', NULL UNION ALL
  SELECT 3, 2, @quan, 'Dạ vâng, em cảm ơn thầy.', 1 UNION ALL
  SELECT 5, 1, @gia_huy, 'Mình giữ được 20 giây là run hết người rồi.', NULL UNION ALL
  SELECT 5, 2, @minh_khoi, 'Bắt đầu từ 20 giây cũng được, mỗi tuần tăng thêm 5 giây.', 1 UNION ALL
  SELECT 7, 1, @thu_ha, 'Người mới nên bắt đầu 3 buổi một tuần và nghỉ một ngày giữa hai buổi.', NULL UNION ALL
  SELECT 7, 2, @gia_huy, 'Mình hiểu rồi, tuần này mình giảm xuống 3 buổi.', 1 UNION ALL
  SELECT 8, 1, @duc_anh, 'Chúc mừng bạn! Giữ phong độ nhé.', NULL UNION ALL
  SELECT 11, 1, @quan, 'Tham gia!', NULL UNION ALL
  SELECT 11, 2, @bao_ngoc, 'Tham gia, mình đã chuẩn bị bình 2 lít rồi.', NULL UNION ALL
  SELECT 11, 3, @thao_linh, 'Tham gia nha PT.', NULL UNION ALL
  SELECT 12, 1, @mai_anh, 'Mai mình thử công thức này, cảm ơn chị Hà.', NULL
) c;

COMMIT;
