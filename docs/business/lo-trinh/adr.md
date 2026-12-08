---
status: in-progress
---

# Lộ trình: các quyết định đã chốt và còn mở

Ngày 21/11/2026, cập nhật 22/11/2026 (thêm thông tin từ sếp, mục 1b), 25/11/2026 (mục 1c), 26/11/2026 (mục 1d), 27/11/2026 (mục 1e), 30/11/2026 (mục 1f, 1g, 1h, 1i; đánh dấu các mục cũ đã bị thay). Ghi lại từng câu hỏi trong lúc chốt phạm vi và mâu thuẫn thiết kế của màn Lộ trình (xem
[luong-man-hinh.md](luong-man-hinh.md)), cùng câu trả lời. Chia hai phần: quyết định nghiệp vụ (người dùng chốt) và
quyết định kỹ thuật (hệ quả của quyết định nghiệp vụ). Mục nào do Claude suy ra, chưa được người dùng xác nhận, ghi rõ
"chờ xác nhận".

## 1. Quyết định nghiệp vụ

### N1. Phạm vi V1: làm đủ vòng PT và học viên

- **Câu hỏi:** Phạm vi màn Lộ trình ở V1 là gì? [phan-quyen.md](../../api/phan-quyen.md) đang ghi bốn bảng lộ trình không làm ở V1.
- **Các lựa chọn:** làm đủ vòng PT và học viên; chỉ học viên xem và check-in; chỉ giao diện với dữ liệu mock; không làm ở V1.
- **Chốt:** làm đủ vòng. PT tạo lộ trình, học viên check-in, PT duyệt.
- **Hệ quả:** phải làm các bảng lộ trình ở V1 và sửa ghi chú cũ trong `phan-quyen.md` mục 7 (xem K1).

### N2. Lộ trình là một thực thể riêng, check-in và tiến độ tính riêng cho từng học viên

- **Câu hỏi:** Một lộ trình có thể gán cho nhiều học viên không? (form tạo lộ trình có ô "Học viên tham gia" dạng chip.)
- **Các lựa chọn:** một lộ trình một học viên; chọn nhiều, mỗi người một bản riêng; một lộ trình dùng chung cho nhiều học viên.
- **Chốt (nguyên văn):** lộ trình là một cái riêng vì sau này có chức năng chia sẻ lộ trình, nhưng check-in và tiến độ cần tính riêng.
- **Cách hiểu ban đầu của Claude (đã xác nhận):** lộ trình là thực thể độc lập; mỗi học viên tham gia có một **lượt tham gia** riêng, check-in và tiến độ gắn vào lượt đó.
- **Sửa ngày 21/11/2026 (theo M2):** khi đối chiếu với schema 21 bảng đã có (mục 3), người dùng chọn mô hình **mỗi học viên một lộ trình riêng, chia sẻ về sau là sao chép**. Do đó:
  - Không có bảng lượt tham gia và không có "một lộ trình dùng chung nhiều học viên". Lộ trình luôn thuộc một học viên qua một kết nối PT.
  - Chia sẻ lộ trình (làm sau) là sao chép lộ trình sang học viên khác, không dùng chung bản ghi. Vì vậy check-in và tiến độ tính riêng cho từng học viên mà không cần bảng nối.
  - Ô "Học viên tham gia" ở form tạo lộ trình: ban đầu hiểu là chọn được nhiều (tạo n lộ trình độc lập); sau đó người dùng chốt chỉ chọn **một** học viên (N18).
- **Ghi chú:** lựa chọn này làm N2 gốc (lộ trình dùng chung) không còn đúng; ý "lộ trình là một cái riêng để chia sẻ sau" vẫn giữ, bằng sao chép.
- **Sửa ngày 22/11/2026 (theo N24):** sếp yêu cầu **lộ trình nhóm** (một lộ trình, nhiều học viên). Phần "không có bảng lượt tham gia, mỗi học viên một lộ trình riêng" **không còn đúng** cho lộ trình nhóm; cần có lượt tham gia, tức quay lại cách hiểu ban đầu của N2. Xem N24 và K9.

### N3. Trạng thái check-in bữa ăn có 2 giá trị

- **Câu hỏi:** Trạng thái check-in bữa ăn gồm những giá trị nào? (Phần 08 có 3, phần 09 có 2.)
- **Chốt:** hai giá trị, **Đã ăn** và **Bỏ bữa**. Không có "Ăn một phần".
- **Hệ quả:** bỏ nút "Ăn một phần" ở màn HV-04. Ăn thiếu hoặc ăn khác kế hoạch thì học viên ghi trong ghi chú. Buổi tập vẫn giữ ba giá trị (Đã tập, Tập một phần, Nghỉ tập) theo thiết kế phần 10, vì chưa có quyết định ngược lại.

### N4. PT chọn chu kỳ cân nặng và ảnh cơ thể khi tạo lộ trình

- **Câu hỏi:** Chu kỳ cân nặng và ảnh cơ thể do ai quyết định, mặc định bao nhiêu? (Các ảnh ghi hằng ngày, hằng tuần, 2 lần/tuần, mỗi 2 tuần.)
- **Chốt:** PT chọn khi tạo lộ trình, theo form phần 13. Mặc định gợi ý: cân nặng 2 lần mỗi tuần, ảnh cơ thể mỗi 2 tuần.
- **Hệ quả:** các màn khác (nhiệm vụ hôm nay, tiến độ, nhắc nhở) đọc chu kỳ từ cấu hình của lộ trình, không cố định hằng ngày hay hằng tuần. Dòng "Cân nặng hằng ngày" ở phần 07 và "Chủ nhật hằng tuần" ở phần 08 chỉ là dữ liệu mẫu.

### N5. Sửa lộ trình đã có học viên tham gia: sửa chung, áp dụng từ hôm nay

- **Câu hỏi:** Khi lộ trình đã có học viên tham gia, PT sửa lộ trình (đổi bữa ăn, lịch tập, chu kỳ) thì áp dụng thế nào?
- **Các lựa chọn:** sửa chung và áp dụng từ hôm nay; tạo phiên bản mới, học viên đang tham gia giữ bản cũ; mỗi lượt tham gia có bản sao riêng khi sửa.
- **Chốt:** sửa chung, áp dụng từ hôm nay. Kế hoạch mới có hiệu lực từ ngày sửa; check-in cũ giữ nguyên.
- **Sau M2:** vì mỗi lộ trình chỉ thuộc một học viên (N2), "sửa chung" chỉ còn nghĩa là sửa lộ trình của học viên đó, áp dụng từ hôm nay. Việc sửa một lộ trình không ảnh hưởng học viên nào khác, kể cả lộ trình được sao chép từ nó.
- **Hệ quả:** không có phiên bản lộ trình ở V1. Cần bảo đảm check-in cũ không đổi nghĩa khi kế hoạch đổi (xem K5).
- **Bị thay một phần ngày 30/11/2026 (theo N52):** thay đổi áp dụng **từ ngày mai**, không phải từ hôm nay. Lộ trình nhóm thì sửa áp dụng cho mọi thành viên (K9).

### N6. Ghi chú gửi PT trong check-in tối đa 300 ký tự

- **Câu hỏi:** Ghi chú gửi PT trong check-in tối đa bao nhiêu ký tự? (Phần 08 ghi 200, phần 09 ghi 300.)
- **Chốt:** 300 ký tự, thống nhất với ghi chú lộ trình của PT (cũng 300). Học viên có chỗ tả bữa ăn khác kế hoạch vì đã bỏ "Ăn một phần" (N3).

### N7. Màn đầu của "Lộ trình của tôi" là danh sách nhóm theo trạng thái

- **Câu hỏi:** Màn đầu của sub-tab "Lộ trình của tôi" (HV-01) dùng bản nào?
- **Các lựa chọn:** danh sách nhóm theo trạng thái (phần 06); tổng quan một lộ trình (phần 05).
- **Chốt:** danh sách nhóm theo trạng thái, ví dụ nhóm "Đang thực hiện (n)" bằng thẻ gọn, bên dưới là nhiệm vụ hôm nay. Phù hợp khi học viên có nhiều lộ trình.
- **Hệ quả:** thẻ lớn có 4 lối tắt của phần 05 không dùng cho màn đầu; các lối tắt đó chuyển vào màn chi tiết lộ trình (HV-02).

### N8. Tên sub-tab theo phần 12, không có tab "Lộ trình mẫu" ở V1

- **Câu hỏi:** Phía PT, lộ trình dùng chung (mẫu) hiển thị ở đâu? Thiết kế phần 14 có tab "Lộ trình mẫu" cạnh "Lộ trình tôi quản lý".
- **Trả lời của người dùng (nguyên văn):** "xem phần 12 có mà".
- **Cách hiểu của Claude, chờ xác nhận:** theo phần 12, phía PT chỉ có hai sub-tab "Lộ trình tôi quản lý" và "Lộ trình của tôi" (vì PT cũng có thể là học viên). Tab "Lộ trình mẫu" ở phần 14 là bản thiết kế cũ, bỏ.
- **Chốt:** tên hai sub-tab là **Lộ trình của tôi** và **Lộ trình tôi quản lý** cho cả hai nhóm người dùng; không có tab mẫu ở V1. Chia sẻ lộ trình làm sau (N2).

### N9. Hàng chip chỉ có ở Trang chủ

- **Câu hỏi:** Hàng chip "Dành cho bạn, Xu hướng, Lộ trình, Tập luyện, Kiến thức" xuất hiện ở một số ảnh (nhiệm vụ hôm nay, Lộ trình của PT), không có ở ảnh khác. Dùng thế nào?
- **Chốt:** chỉ ở Trang chủ. Lộ trình là tab riêng của thanh dưới, đầu màn chỉ có tiêu đề và hai sub-tab (N8).
- **Hệ quả:** các ảnh có hàng chip ở màn Lộ trình (HV-03, PT-01) bỏ hàng chip khi làm. Chip "Lộ trình" trong hàng chip của Trang chủ là lối vào bài viết cộng đồng về chủ đề lộ trình, không phải màn Lộ trình.

### N10. Thanh điều hướng dưới ẩn ở mọi màn con

- **Câu hỏi:** Thanh dưới (5 mục) có còn ở các màn con như check-in, chi tiết, tạo lộ trình không?
- **Chốt:** ẩn ở mọi màn con. Chỉ hiện ở các màn tab gốc (HV-01, PT-01); màn con có nút quay lại.

### N11. Nút `+` giữa thanh dưới giữ nguyên

- **Câu hỏi:** Nút `+` ở giữa thanh dưới mở gì? (Thiết kế không nói; mobile đang có màn soạn bài `compose`.)
- **Chốt:** giữ nguyên như hiện tại (soạn bài). Không thêm hành động nào của Lộ trình vào nút này.

### N12. Lộ trình kích hoạt ngay khi PT tạo

- **Câu hỏi:** PT tạo lộ trình xong, học viên phải chấp nhận hay kích hoạt luôn? (SRS FR-PRG-02 để mở; thiết kế giao diện không có màn chấp nhận.)
- **Chốt:** kích hoạt luôn. Học viên đã đồng ý khi kết nối PT nên không thêm bước; PT tạo xong là "đang thực hiện", học viên nhận thông báo.
- **Hệ quả:** không có trạng thái "chờ học viên chấp nhận" và không có màn lời mời, từ chối. "Lưu nháp" (PT-02) vẫn giữ: nháp chỉ PT thấy, học viên không thấy. Cách lưu và mở lại: xem N22.
- **Bị thay thế ngày 22/11/2026 (theo N23):** sếp yêu cầu học viên phải chấp nhận lời mời mới tham gia. Quyết định N12 (kích hoạt ngay) **bỏ**; "Lưu nháp" vẫn giữ.

### N13. Sửa check-in: sửa khi chưa duyệt, sau duyệt chỉ PT mở lại

- **Câu hỏi:** Quy tắc sửa check-in sau khi gửi? (SRS FR-CHK-04 để mở: hạn sửa, ai sửa sau duyệt, trạng thái khi sửa.)
- **Các lựa chọn:** sửa khi chưa duyệt, sau duyệt chỉ PT mở lại; sửa trong 24 giờ kể cả sau duyệt; không cho sửa sau khi gửi.
- **Chốt:** học viên sửa được khi check-in đang chờ PT hoặc bị yêu cầu bổ sung; sửa xong về lại chờ duyệt. Sau khi PT duyệt thì không sửa; muốn đổi phải nhắn PT, PT dùng "Yêu cầu bổ sung" để mở lại. Mọi lần sửa ghi vào `lich_su_chinh_sua`.
- **Tạm hoãn (01/12/2026):** chưa làm việc PT mở lại bản đã duyệt; hiện mỗi lần học viên gửi chỉ nhận một đánh giá (N39).
- **Hệ quả:** nút "Chỉnh sửa check-in" ở HV-05 ẩn khi đã duyệt. PT đang đánh giá mà học viên vừa sửa thì phải báo phiên bản cũ (SRS mục 6.4).

### N14. Một lộ trình do một PT phụ trách cả bữa ăn và buổi tập

- **Câu hỏi:** Một học viên có thể có lộ trình tập và lộ trình ăn từ hai PT khác nhau không? (`pham_vi_phu_trach` của kết nối là `tap_luyen` và/hoặc `dinh_duong`.)
- **Các lựa chọn:** có, hai PT riêng, mỗi lộ trình thuộc một kết nối; một PT phụ trách cả hai.
- **Chốt:** một PT phụ trách cả hai. Một lộ trình có đủ bữa ăn và buổi tập như màn hình, do đúng một PT lập và đánh giá.
- **Hệ quả:**
  - Lộ trình thuộc một kết nối PT (N2 sau M2). Học viên vẫn có thể có nhiều lộ trình từ nhiều PT (SRS 3.2, đã chốt "một học viên nhiều PT"), mỗi lộ trình do một PT phụ trách trọn vẹn.
  - Một lộ trình chứa cả hai loại mục, không tách hai kế hoạch (K6).
  - Kết nối không có đủ phạm vi thì xử lý thế nào: xem M8.
- **Sau N48 (27/11/2026):** không còn kết nối PT. Lộ trình gắn PT phụ trách trực tiếp, học viên tham gia qua `lo_trinh_thanh_vien`. Ý "một PT phụ trách cả bữa ăn và buổi tập trong một lộ trình" vẫn giữ.

### N15. Tạo lộ trình bắt buộc kết nối có đủ cả hai phạm vi

- **Câu hỏi:** Nếu kết nối PT chỉ có một phạm vi (chỉ tập luyện hoặc chỉ dinh dưỡng), PT xử lý thế nào khi tạo lộ trình?
- **Các lựa chọn:** chỉ tạo phần được giao (ẩn phần ngoài phạm vi); bắt buộc đủ cả hai phạm vi.
- **Chốt:** bắt buộc đủ cả hai. PT phải có kết nối với phạm vi `tap_luyen` và `dinh_duong` mới tạo được lộ trình.
- **Hệ quả:**
  - Lộ trình luôn có đủ bữa ăn và buổi tập như thiết kế; màn học viên và PT không cần xử lý trường hợp thiếu một phần.
  - PT-02 chỉ liệt kê học viên có kết nối `dang_hoat_dong` và `pham_vi_phu_trach` chứa cả hai mã. Kết nối thiếu phạm vi thì PT phải mở rộng phạm vi trước (luồng này thuộc module kết nối PT, chưa có thiết kế).
  - Backend kiểm tra phạm vi khi tạo lộ trình, không tin giao diện.
- **Không còn áp dụng từ 27/11/2026 (theo N48):** bỏ kết nối PT nên không còn phạm vi để kiểm. Danh sách chọn học viên là bạn bè của PT (N25).

### N16. Cân nặng và ảnh cơ thể không qua PT duyệt

- **Câu hỏi:** Check-in cân nặng và ảnh cơ thể có đi qua PT duyệt như bữa ăn không? (Thiết kế PT-03 có dòng "Cập nhật cân nặng, Chờ duyệt" trong hàng chờ duyệt.)
- **Các lựa chọn:** có, dùng `nhat_ky_hoat_dong`; không, ghi thẳng `chi_so_co_the`.
- **Chốt:** không qua duyệt. Học viên nhập là xong; PT chỉ xem trong tiến độ.
- **Hệ quả:**
  - Bỏ dòng "Cập nhật cân nặng, Chờ duyệt" khỏi khối "Check-in chờ duyệt" ở PT-03 và khỏi số "check-in cần duyệt" ở PT-01. Hàng chờ duyệt chỉ có bữa ăn và buổi tập.
  - Nhiệm vụ cân nặng và ảnh ở HV-03 có trạng thái "đã ghi" thay cho "đã check-in, chờ PT".
  - Không có "Yêu cầu bổ sung" cho cân nặng và ảnh. PT muốn nhận xét thì nhắn tin.
  - Ảnh cơ thể gắn vào `chi_so_co_the` (xem K7).
  - Bổ sung 22/11/2026 (N33): ảnh cơ thể có chế độ riêng tư, học viên chọn "chỉ mình tôi" hoặc cho PT xem.

### N17. PT không chọn thứ trong tuần cho cân nặng và ảnh

- **Câu hỏi:** "2 lần/tuần" cân nặng rơi vào những thứ nào? (Form phần 13 chỉ chọn số lần.)
- **Chốt:** hệ thống tự chia đều các ngày, PT không chọn thứ; ví dụ 2 lần mỗi tuần là Thứ 2 và Thứ 5. Form tạo lộ trình giữ nguyên, không thêm ô chọn thứ.
- **Hệ quả:** cần một quy tắc chia ngày cố định cho từng số lần mỗi tuần (viết ở tài liệu vòng đời hoặc quy tắc).

### N18. Tạo lộ trình chỉ chọn một học viên

- **Câu hỏi:** Chọn nhiều học viên ở PT-02 (N2) thì tạo xong về đâu, và học viên đã có lộ trình đang chạy với cùng PT thì có chặn không? (Đề xuất ban đầu: về PT-01 nếu tạo nhiều, vào PT-03 nếu một.)
- **Chốt (nguyên văn):** "chỉ chọn 1 thôi".
- **Hệ quả:**
  - Ô "Học viên tham gia" chỉ chứa một học viên; không còn trường hợp tạo nhiều lộ trình cùng lúc, nên tạo xong luôn vào PT-03 của lộ trình vừa tạo.
  - Muốn cùng nội dung cho học viên khác thì dùng chức năng chia sẻ (sao chép), làm sau.
  - Việc có chặn học viên đã có lộ trình đang chạy với cùng PT hay không chưa được trả lời (M12).
- **Bị thay thế ngày 22/11/2026 (theo N24):** có lộ trình nhóm nên chọn được nhiều học viên; lộ trình đơn vẫn một học viên. Giới hạn số lộ trình đang hoạt động: xem N36 và M12.

### N19. "Đánh giá từ PT" ở tiến độ là nhận xét mới nhất

- **Câu hỏi:** "Đánh giá từ PT" ở HV-07 là nhận xét của check-in mới nhất hay một đánh giá tổng quan riêng do PT viết theo tuần?
- **Chốt (nguyên văn):** "hiện nhận xét mới nhất".
- **Hệ quả:** HV-07 hiển thị nhận xét PT gần nhất trên một check-in (bữa ăn hoặc buổi tập), kèm tên PT và thời điểm. Không cần bảng hay cột mới; đọc từ `nhat_ky_hoat_dong.nhan_xet` và `ngay_danh_gia` của check-in được đánh giá gần nhất của lộ trình.

### N20. PT-02 thêm phần đặt lịch tập (buổi tập và bài tập)

- **Đề xuất của người dùng (nguyên văn):** "nên có thêm 1 phần set là tập những cái gì nữa".
- **Cách hiểu của Claude, chờ xác nhận:** form tạo lộ trình có thêm một khối **Lịch tập**, nơi PT đặt học viên tập những gì: danh sách buổi tập, mỗi buổi có tên, nhóm cơ, giờ, thời lượng và danh sách bài tập (tên bài, số hiệp x số lần), như nội dung học viên thấy ở HV-06. Khối này thay cho hàng "Buổi tập" cũ trong "Kế hoạch hằng ngày".
- **Hệ quả:** mỗi buổi mở một màn con (PT-02b, `luong-man-hinh.md`). Buổi tập không lặp mỗi ngày như bữa ăn, nên PT phải chỉ ra buổi rơi vào thứ nào trong tuần (xem M14). Lưu vào `muc_ke_hoach` loại `buoi_tap`, danh sách bài tập trong `chi_tiet`.
- **Bổ sung 22/11/2026 (N29):** sếp nói rõ lịch tập gồm khung thời gian trong tuần, giờ, bài tập, video hoặc ảnh minh họa, và lặp theo số tuần. M14 đã trả lời phần lớn; xem N29.

### N21. Mỗi bữa ăn mở một màn con đặt món

- **Đề xuất của người dùng (nguyên văn):** "Với mỗi bữa dấu > mở ra 1 tab để set các món cho mỗi bữa, bao gồm thời gian ăn, danh sách món, tổng dinh dưỡng".
- **Chốt:** dấu `>` ở từng bữa (sáng, trưa, tối) mở màn con PT-02a gồm: thời gian ăn, danh sách món, tổng dinh dưỡng.
- **Hệ quả:**
  - Thời gian ăn ở PT-02a và giờ ở hàng bữa ăn của PT-02 là một giá trị, đổi một nơi thì cả hai cập nhật.
  - Dữ liệu lưu vào `muc_ke_hoach` loại `bua_an`: giờ ở `gio_du_kien`, món và tổng dinh dưỡng ở `chi_tiet`. HV-04 đọc lại để hiển thị kế hoạch bữa, kcal, P, C, F.
  - Chưa chốt: tổng dinh dưỡng là cộng từ dinh dưỡng từng món hay PT nhập tay (M13).
  - Cập nhật 22/11/2026 (N30): sếp nói calo bữa ăn do PT **nhập tay**, không cần công thức tính; có thêm ghi chú món ưu tiên. M13 đã chốt.

### N22. Lưu nháp ở lại màn, nháp được nạp lại khi bấm "Tạo lộ trình"

- **Đề xuất của người dùng (nguyên văn):** "Nút lưu nháp sẽ lưu thôi chứ chưa về đâu cả, sau này nếu thoát thì nếu ấn Tạo lộ trình ở PT-01 thì sẽ load nháp nếu có".
- **Chốt:**
  - "Lưu nháp" chỉ lưu, **ở lại PT-02**, không thoát về PT-01.
  - Khi PT thoát và bấm "Tạo lộ trình" ở PT-01 thì PT-02 nạp sẵn bản nháp nếu có.
  - Nháp chỉ PT thấy, học viên không thấy (N12).
- **Cách hiểu của Claude, chờ xác nhận:** mỗi PT có tối đa một bản nháp. Chưa nói rõ làm sao bỏ nháp để làm lộ trình mới (M15).
- **Hệ quả:** thay cho mô tả cũ "Lưu nháp thoát về PT-01, chỗ mở lại nháp chưa có thiết kế". Về nơi lưu nháp có vướng schema (K8).
- **Sau N53 (30/11/2026):** nháp lưu ở server, bảng `lo_trinh_nhap`, mỗi người một nháp, có "Bắt đầu lại" để xóa. Câu M15 đã trả lời.

## 1b. Bổ sung từ sếp (22/11/2026)

Nguồn: hai đoạn yêu cầu người dùng chuyển lại từ sếp ngày 22/11/2026. Đây là yêu cầu của người ra quyết định nên ghi là đã
chốt về nghiệp vụ; những chỗ mâu thuẫn với N1 đến N22 hoặc với schema hiện có ghi rõ ở từng mục và đưa vào mục 4.
Chi tiết giao diện chưa viết vào `luong-man-hinh.md`.

### N23. Học viên phải chấp nhận lời mời mới tham gia lộ trình

- **Yêu cầu:** PT tạo lộ trình rồi thêm học viên; học viên chấp nhận thì mới tham gia.
- **Hệ quả:** thay N12. Cần trạng thái lời mời (chờ chấp nhận, đã chấp nhận, từ chối) và màn lời mời cho học viên; học viên
  nhận thông báo khi được mời. Lộ trình chỉ tính nhiệm vụ, check-in cho học viên đã chấp nhận.
- **Mâu thuẫn:** N12 ("kích hoạt luôn, học viên đã đồng ý khi kết nối PT") bị bỏ; trạng thái `ke_hoach` (K6) phải xét lại vì
  lời mời thuộc từng học viên, không thuộc cả lộ trình (M16).

### N24. Có hai loại lộ trình: đơn và nhóm

- **Yêu cầu:** khi bấm tạo lộ trình chọn **lộ trình đơn** (quản lý một người) hoặc **lộ trình nhóm** (nhiều người chung một
  lộ trình).
- **Hệ quả:**
  - Lộ trình nhóm là một thực thể chung, nhiều học viên tham gia; check-in và tiến độ vẫn tính riêng từng học viên (khớp N2
    gốc). Vì vậy cần bảng lượt tham gia (lộ trình, học viên, trạng thái lời mời, ngày vào, ngày ra).
  - Lộ trình đơn có thể dùng cùng cấu trúc với một lượt tham gia, để màn hình và API không tách hai đường (M17).
  - PT-02 cho chọn nhiều học viên khi là lộ trình nhóm, một học viên khi là lộ trình đơn.
- **Sửa ngày 30/11/2026 (theo N62):** không chọn loại khi bấm tạo; loại suy ra từ số người chọn.
- **Mâu thuẫn:** N2 sau M2, N18 và K6 (không có bảng nối, mỗi học viên một lộ trình, chia sẻ là sao chép) không còn đúng.
  Xem K9.

### N25. Chỉ người đã kết bạn mới hiện trong danh sách để PT mời

- **Yêu cầu:** danh sách chọn học viên chỉ gồm người kết bạn với PT.
- **Mâu thuẫn:** N15 và `phan-quyen.md` đang dùng **kết nối PT** (`ket_noi_pt` đang hoạt động, đủ phạm vi `tap_luyen` và
  `dinh_duong`) làm điều kiện. "Kết bạn" và "kết nối PT" có phải cùng một thứ không, và N15 (bắt buộc đủ hai phạm vi) còn áp
  dụng không: chưa rõ (M18).

### N26. Danh sách chọn người dùng phải tải dần và phân trang

- **Yêu cầu:** trang chọn người dùng dùng lazy load kèm phân trang.
- **Hệ quả:** API danh sách bạn của PT nhận `PagingRequest` có sẵn trong `apps/api/src/Base`, có ô tìm theo tên; mobile cuộn
  vô hạn. Áp dụng cho cả lộ trình đơn và nhóm.

### N27. Màn "Lộ trình tôi quản lý": lọc, mặc định tháng này và đang hoạt động

- **Yêu cầu:** một PT quản lý nhiều lộ trình. Có bộ lọc theo trạng thái (đang hoạt động, đã hoàn thành, thất bại) và theo
  tháng; mặc định là tháng hiện tại và đang hoạt động.
- **Mục đích:** PT thấy tháng này đang dạy bao nhiêu người, bao nhiêu lộ trình, lộ trình nào sắp hết hạn.
- **Hệ quả:**
  - Cần ngày bắt đầu và ngày kết thúc của lộ trình để lọc và để biết "sắp hết".
  - Màn hiển thị tổng số lộ trình đang hoạt động và (với lộ trình nhóm) số người; cần ngưỡng "sắp hết" (M20).
  - API danh sách có tham số trạng thái, tháng và phân trang.

### N28. Đóng lộ trình trước thời hạn

- **Yêu cầu:** PT đóng lộ trình trước hạn; trạng thái chuyển sang hoàn thành hoặc thất bại; có hộp xác nhận và bắt buộc
  nhập lý do.
- **Hệ quả:** lưu lý do, người đóng và thời điểm đóng; thông báo cho học viên. Sau khi đóng, lộ trình chỉ xem. PT chọn hoàn
  thành hay thất bại khi đóng, hay hệ thống tự suy ra: chưa rõ (M19).
- **Mâu thuẫn:** `ke_hoach.trang_thai` hiện có `nhap`, `dang_ap_dung`, `tam_dung`, `ket_thuc`; chưa có "thất bại" (K9).

### N29. Lịch tập: số tuần, khung giờ trong tuần, tuần đầu tự điền cho các tuần sau

- **Yêu cầu của sếp, tổng hợp từ hai đoạn:**
  - Chọn khung thời gian trong tuần; mỗi buổi có ca tập mấy giờ, bài tập gì, có video hướng dẫn hoặc ảnh minh họa hay không.
  - Số tuần của lịch lấy từ độ dài lộ trình. PT lập tuần 1 thì các tuần sau tự điền giống tuần 1; PT có thể sang từng tuần
    để sửa riêng; gắn được video.
  - Học viên phải xem được trước khi check-in: tuần này tập những buổi nào, ngày đó mấy giờ, tập bài gì, video hoặc ảnh.
- **Hệ quả:** trả lời phần lớn M14 (lặp theo thứ trong tuần, PT chọn từng buổi). Cần lưu **theo từng tuần** vì tuần sau sửa
  riêng được, không chỉ "mẫu tuần". Video và ảnh dùng `tep_tin` (cần giá trị `loai_doi_tuong` cho bài tập, K7). Quy tắc khi PT
  sửa tuần 1 sau khi đã sửa riêng tuần khác chưa rõ (M21).
- **Mâu thuẫn:** `muc_ke_hoach` hiện lặp theo `cac_thu_trong_tuan` mỗi tuần, không có chỗ cho tuần khác nhau; xem K10.

### N30. Lịch ăn: ca, giờ, calo nhập tay, ghi chú món ưu tiên

- **Yêu cầu:** PT đặt ăn những ca nào, mấy giờ, số calo của bữa đó (nhập tay, không cần công thức), kèm ghi chú món ưu tiên.
- **Hệ quả:** chốt M13: calo là số PT nhập, không cộng từ món; không cần bảng món và dinh dưỡng từng món. Cột P, C, F ở màn
  HV-04 hiện chưa rõ còn dùng không (M22). Ghi chú gắn mỗi bữa; giới hạn ký tự thống nhất với N6.

### N31. Học viên được xem trước chi tiết khi đến giờ check-in

- **Yêu cầu:** đến giờ có thông báo; vào check-in thì xem được những gì PT thiết lập ở mục cần check-in (bữa ăn: giờ, calo,
  ghi chú; buổi tập: bài, video, ảnh).
- **Hệ quả:** màn check-in đọc chi tiết từ mục kế hoạch của đúng ngày; snapshot khi gửi vẫn theo K5.

### N32. Quyền sửa: lộ trình tôi quản lý chỉ PT sửa; lộ trình của tôi thì chủ lộ trình sửa

- **Yêu cầu:** lộ trình trong "Lộ trình tôi quản lý" chỉ PT tạo ra được sửa và thao tác. Lộ trình trong "Lộ trình của tôi"
  thì ai là chủ lộ trình đều được sửa.
- **Hệ quả:** học viên tham gia lộ trình của PT chỉ xem và check-in, không sửa kế hoạch. Cần xác định "chủ lộ trình" là một
  cột của lộ trình. Câu "ai là chủ lộ trình" gợi ý có lộ trình học viên tự tạo cho mình, điều N1 chưa nói (M23).
- **Sửa ngày 30/11/2026 (theo N60, N64):** lộ trình tự tạo được quản lý (sửa, đóng) ở "Lộ trình tôi quản lý" như lộ trình PT tạo, và hiện cả ở "Lộ trình của tôi" để làm nhiệm vụ.

### N33. Ảnh cơ thể có chế độ riêng tư

- **Yêu cầu:** ảnh cơ thể theo dõi định kỳ chọn được "chỉ mình tôi" hoặc cho cả PT xem.
- **Hệ quả:** thêm cờ hiển thị cho ảnh; kiểm quyền đọc ảnh theo cờ này ngoài kết nối PT (K7 nói ảnh là riêng tư, đọc qua URL
  ký). Mặc định nên là "chỉ mình tôi" (chờ xác nhận, M24). Đổi cờ sau khi đã đăng có hiệu lực ngay.

### N34. Chọn ngày có hiển thị thứ

- **Yêu cầu:** bộ chọn ngày (DatePicker) hiện thứ trong tuần.
- **Hệ quả:** dùng cho ngày bắt đầu và kết thúc của lộ trình; thuộc phần giao diện, không ảnh hưởng schema.

### N35. Màn tạo lộ trình theo yêu cầu sếp

- **Yêu cầu:** ngày bắt đầu và ngày kết thúc bắt buộc (N27); loại lộ trình đơn hoặc nhóm (N24); lịch tập (N29); lịch ăn (N30);
  chọn học viên (N25, N26).
- **Hệ quả:** thứ tự và bố cục màn chưa viết lại; làm trong `luong-man-hinh.md` sau khi chốt các câu mở.
- **Sửa ngày 30/11/2026 (theo N62, N67):** không có ô loại lộ trình; ngày kết thúc tự tính từ ngày bắt đầu và số tuần, không chọn.

### N36. Chuẩn bị cho V2: gói Free giới hạn 5 lộ trình đang hoạt động mỗi PT

- **Yêu cầu:** gói Free chỉ cho một PT tạo tối đa 5 lộ trình đang hoạt động; V2 mới làm.
- **Hệ quả:** V1 chưa giới hạn, nhưng nên gom việc đếm lộ trình đang hoạt động theo PT vào một hàm để V2 bổ sung mà không sửa
  nhiều nơi. Schema chưa có khái niệm gói. Đề xuất cho M12 ở V1: không chặn.
- **Bổ sung 26/11/2026:** cách đếm và hạn mức của học viên xem N44 đến N47.

### N37. PT-02a, PT-02b: bài tập theo buổi và theo tuần, bữa ăn lặp mỗi ngày

- **Nguồn:** người dùng hỏi cách PT đặt món và bài tập (22/11/2026), Claude đề xuất, người dùng đồng ý ("ok"). Chưa có bản thiết kế
  chính thức; app đã dựng theo đề xuất này.
- **Chốt:**
  - Bài tập gắn vào **buổi tập của từng tuần**. Sửa Tuần 1 thì các tuần **chưa sửa riêng** đổi theo, tuần đã sửa riêng giữ nguyên
    (đề xuất cho M21). Sửa ở tuần khác thì tách riêng tuần đó (N29).
  - **Sau N51 (30/11/2026):** quy tắc "sửa Tuần 1 thì các tuần chưa sửa riêng đổi theo" chỉ áp dụng lúc đang tạo; lưu rồi thì các tuần độc lập.
  - Bữa ăn **lặp mỗi ngày**; V1 không có thực đơn khác nhau theo ngày.
  - Mỗi bữa gồm: giờ ăn, một ô "mô tả món ăn" kèm ghi chú món ưu tiên (tối đa 300 ký tự, N6), năng lượng nhập tay (kcal, N30),
    một ảnh tùy chọn. **Không có P, C, F** (đề xuất cho M22; màn học viên đã bỏ các cột này).
  - Mỗi bài tập gồm: tên (PT tự gõ, trả lời một phần M14), số set, số lần (chữ tự do như "8–10 rep" hoặc "45 giây"), một ảnh
    minh họa tùy chọn. Đổi thứ tự và xóa được. **Video chưa làm** (N29 nhắc tới video).
- **Hệ quả:** lưu trong `muc_ke_hoach.chi_tiet` (JSON) theo từng tuần (K10); ảnh dùng `tep_tin` (K7). Học viên đọc lại đúng các giá
  trị này ở HV-04 và HV-06 (N31).

### N38. PT-03: công việc hôm nay là của cả lộ trình, trạng thái là của cả nhóm

- **Nguồn:** người dùng chốt ngày 22/11/2026 khi làm màn chi tiết lộ trình của PT: "phần công việc hôm nay là của chung cả nhóm,
  không phải của cá nhân; trạng thái là của cả nhóm; thành viên nào check-in rồi thì ở task đó có avatar nhỏ".
- **Chốt:**
  - Danh sách "Công việc hôm nay" **chung** cho cả lộ trình; lộ trình nhóm không có danh sách riêng từng người.
  - Trạng thái nhiệm vụ là của cả nhóm: **Đã hoàn thành** khi mọi thành viên *đang tham gia* đã check-in (lộ trình đơn là một
    người); chưa thì theo mốc giờ: Chờ check-in (đến giờ), Sắp tới giờ, Ngày mai, Quá hạn.
  - Thành viên đã check-in hiện bằng ảnh đại diện nhỏ xếp chồng ở dòng nhiệm vụ (tối đa 3, nhiều hơn thì "+n"), chỉ ở lộ trình
    nhóm. Dòng phụ ghi "n/m đã check-in" khi mới có một phần.
  - Người chưa chấp nhận lời mời (N23), đã từ chối hoặc đã rời **không chặn** việc hoàn thành và không được tính vào "m".
  - Check-in chờ duyệt vẫn **từng người một** vì PT duyệt riêng từng bản (ghi tên học viên ở mỗi dòng). Tab Tiến độ có chọn thành
    viên vì cân nặng và ảnh là của từng người.
  - Đóng lộ trình: PT chọn Hoàn thành hoặc Thất bại và bắt buộc nhập lý do (N28; đề xuất cho M19, người dùng đồng ý).
    Lộ trình đã đóng chỉ xem.
- **Hệ quả:** hoàn thành của nhiệm vụ nhóm phải suy ra từ tập thành viên đang tham gia (bảng lượt tham gia, K9), không lưu
  một cột trạng thái riêng cho nhiệm vụ nhóm. Ảnh cơ thể chỉ hiện cho PT khi học viên để chế độ "Cho PT xem" (N33).

### N39. PT-04: cách PT duyệt và yêu cầu bổ sung

- **Nguồn:** người dùng hỏi có làm được phần duyệt và xem chi tiết không (22/11/2026), Claude đề xuất, người dùng đồng ý ("ok").
  Thiết kế gốc chỉ vẽ ba nút Duyệt, Yêu cầu bổ sung, Nhắn tin học viên cho bữa ăn.
- **Chốt:**
  - **Duyệt:** nhận xét **không bắt buộc**. **Yêu cầu bổ sung:** nhận xét **bắt buộc** để học viên biết cần bổ sung gì.
  - Gửi xong quay về PT-03: banner "Đã gửi đánh giá cho học viên" (đóng được), check-in đổi trạng thái, số "chờ duyệt" giảm
    (cả ở thẻ PT-01), "Hoạt động gần đây" thêm một dòng.
  - Check-in **đã duyệt** chỉ xem (hiện nhận xét đã gửi, học viên không sửa nữa, N13). Check-in **cần bổ sung** hiện "đang chờ
    học viên bổ sung", PT chưa đánh giá tiếp cho đến khi học viên gửi lại. Lộ trình đã đóng (N28) thì mọi check-in chỉ xem.
  - **Học viên sửa lúc PT đang xem (N13):** mỗi check-in có số phiên bản; PT đánh giá bản cũ thì không ghi và hiện thông báo xem
    lại. Một check-in chỉ nhận một đánh giá (gửi hai lần vì mạng chậm thì lần sau bị chặn).
  - Màn hiện kế hoạch lúc check-in (K5), không phải kế hoạch sau khi PT sửa.
- **Hệ quả:** backend cần cột phiên bản (hoặc thời điểm sửa cuối) ở check-in và kiểm khi lưu đánh giá, trả lỗi để app báo PT. Ví dụ
  này nằm trong các ca ngoại lệ bắt buộc kiểm thử của SRS (mục 6.4).

## 1c. Bổ sung (25/11/2026)

Nguồn: bốn yêu cầu người dùng đưa ngày 25/11/2026. Yêu cầu là của người dùng; **cách làm** dưới đây do Claude đề xuất, người dùng
bảo làm luôn mà chưa trả lời các câu hỏi đi kèm, nên những chỗ đó ghi ở mục 4 (M25 đến M28) là "chờ xác nhận".

### N40. Kế hoạch dinh dưỡng thêm được bữa

- **Yêu cầu:** khi tạo lộ trình, kế hoạch dinh dưỡng thêm được buổi.
- **Chốt (cách hiểu "buổi" là bữa/ca ăn, M25):** ba bữa sáng, trưa, tối vẫn là mặc định. Nút "Thêm bữa" tạo bữa mới và mở
  PT-02a; PT đặt tên bữa (tối đa 40 ký tự) và xóa được bữa. Tối đa **6 bữa** (mỗi bữa tốn lượt nhắc trên máy). Danh sách xếp
  theo giờ.

### N41. Bài tập gắn được link hướng dẫn

- **Yêu cầu:** đặt buổi tập thì gắn được video hoặc link hướng dẫn (nhắc lại N29).
- **Chốt (M26, M27):** mỗi **bài tập** có tối đa một link `https`; học viên mở bằng "Xem hướng dẫn", link mở ngoài app.
  **Tải video lên chưa làm.**
- **Hệ quả:** thay phần "Video chưa làm" của N37 một phần (đã có link, chưa có tệp video).

### N42. Bấm thông số tiến độ mở lịch sử check-in

- **Yêu cầu:** ở chi tiết lộ trình, bấm các thông số thì mở màn xem lịch sử check-in.
- **Chốt:** học viên bấm "Buổi tập hoàn thành" hoặc "Bữa ăn đã check" mở màn Lịch sử check-in lọc sẵn theo loại, gồm cả bữa,
  buổi bỏ lỡ, nhóm theo ngày; bấm một check-in để xem chi tiết. PT bấm hai ô đó ở tab Tiến độ của PT-03 thì sang tab Check-in
  lọc sẵn theo loại. Ô "Tuân thủ kế hoạch" (cập nhật 02/12/2026): bấm mở lịch sử check-in không lọc loại, vì ô tính cả bữa ăn và buổi tập; PT bấm thì sang tab Check-in, không lọc.

### N43. PT duyệt nhanh check-in

- **Yêu cầu:** màn duyệt nhanh check-in, xem nhanh ảnh của nhiều người và duyệt xong nhanh.
- **Chốt (M28):** vào từ ô "check-in cần duyệt" ở PT-01 (mọi lộ trình đang chạy) hoặc từ PT-03 (một lộ trình). Thẻ có ảnh lớn,
  bấm ảnh xem toàn màn hình; mỗi thẻ có "Duyệt" và "Cần bổ sung" (bắt buộc nhận xét, như N39); chọn nhiều bản rồi duyệt một lần
  có hộp xác nhận. Bản học viên vừa sửa thì không ghi và báo lại (N13). Cân nặng, ảnh cơ thể không có ở đây (N16).

## 1d. Chuẩn bị cho V2: gói và hạn mức (26/11/2026)

Nguồn: người dùng đưa yêu cầu và trả lời các câu hỏi ngày 26/11/2026. Lúc ghi chưa làm phần nào trong code; bảng gói tạo sau theo N50. Chỗ do Claude suy ra
ghi "chờ xác nhận".

### N44. PT gói Free: tối đa 5 lộ trình đang hoạt động, tính cả đang mời

- **Chốt:** làm rõ N36. Hạn mức 5 đếm lộ trình đang hoạt động **và lộ trình đang chờ học viên nhận lời mời** (N23). Bản hiện tại
  cho tạo không giới hạn, nhưng số lượng phải là giá trị đặt được.
- **Cách hiểu của Claude, chờ xác nhận:** lộ trình nhóm tính là 1 dù mời nhiều người; mọi người được mời đều từ chối thì không
  còn chiếm suất; nháp không tính.

### N45. Học viên gói Free được tự tạo một lộ trình, tối đa 1 tháng, một lần duy nhất

- **Chốt:** học viên **tự tạo được lộ trình** cho mình (trả lời một phần M23). Gói Free được 1 lộ trình, dài tối đa 1 tháng, một
  lần duy nhất. Bản hiện tại phần chọn thời gian chỉ hiện đến 1 tháng; bản sau hiện cả mốc dài hơn nhưng khóa, cần Premium.
- **Phạm vi:** giới hạn thời gian và số lần chỉ áp cho lộ trình học viên tự tạo, không áp cho lộ trình PT tạo cho học viên.
- **Cách hiểu của Claude, chờ xác nhận:** 1 tháng là 4 tuần; nháp không tính là đã dùng lượt.
- **Hệ quả:** `ke_hoach.ket_noi_pt_id NOT NULL` không chứa được lộ trình không có PT; cần sửa khi viết schema lộ trình, cùng K9.

### N46. Không ai được xóa lộ trình; vượt hạn mức chỉ chặn tạo mới

- **Chốt:** không vai trò nào có quyền xóa lộ trình. Khi vượt hạn mức (ví dụ hết Premium), chỉ chặn tạo mới; lộ trình đang có vẫn
  chạy bình thường.
- **Hệ quả:** lượt "một lần duy nhất" (N45) suy ra được bằng cách đếm lộ trình học viên đã tự tạo, trừ nháp, kể cả đã kết thúc;
  không cần cờ "đã dùng lượt". Xóa nháp (M15) chưa thuộc quyết định này.

### N47. Hạn mức nằm trong bảng (ban đầu chưa tạo bảng; đã tạo theo N50)

- **Sửa ngày 30/11/2026 (theo N50):** cần làm sẵn nền cho hạn mức; phần "chưa tạo bảng" không còn áp dụng.
- **Người dùng nêu:** chuẩn bị sẵn bảng cho gói cũng không thừa. Ngày 26/11/2026 người dùng chốt **chưa tạo** bảng, chỉ ghi ADR.
- **Đề xuất của Claude, chờ xác nhận:**
  - `goi_dich_vu`: `ma` (`free`, `premium`), `ten`, `so_lo_trinh_pt_toi_da`, `so_lo_trinh_tu_tao_toi_da`,
    `so_tuan_tu_tao_toi_da`; `NULL` là không giới hạn.
  - `tai_khoan_goi`: `tai_khoan_id`, `goi_dich_vu_id`, `ngay_bat_dau`, `ngay_ket_thuc`; không có dòng còn hiệu lực thì là Free.
  - Backend gom việc kiểm hạn mức vào một chỗ và trả mã lỗi riêng; mobile nhận danh sách thời gian kèm cờ khóa từ API.
  - Chưa thiết kế bảng giao dịch, thanh toán.
- **Hệ quả:** thêm hai bảng thì phải sửa quyết định "V1 chỉ làm 21 bảng" trong `database/diagrams/README.md`.

## 1e. Bỏ gói buổi PT (27/11/2026)

### N48. Không làm gói buổi PT; bỏ kết nối PT

- **Chốt:** bỏ hẳn gói buổi PT. Hiện ghi là **không dùng, dự định xóa**: `ket_noi_pt`, `goi_pt_hoc_vien`, `buoi_tap`, `bien_dong_so_buoi`.
  PT và học viên chỉ làm việc qua lộ trình (`lo_trinh_thanh_vien`).
- **Hệ quả:** N15 không còn áp dụng; M9 và phần "kết nối PT" của M18 không còn cần trả lời. Những chỗ ở N14, K2, K6, K9 dựa vào
  `ket_noi_pt_id` bị thay bằng thành viên lộ trình. Lệch với SRS (buổi PT và gói buổi, BR-04, BR-05), SRS chưa sửa.
- Chi tiết bảng và quy tắc quyền: [12-thay-doi-schema.md](../../../database/diagrams/12-thay-doi-schema.md) phần B mục 5.

## 1f. Lộ trình tự tạo và hạn mức (30/11/2026)

Nguồn: người dùng chốt ngày 30/11/2026. **Code:** đã có bảng `goi_dich_vu`, `tai_khoan_goi` (migration `ThemGoiDichVu`); chưa có code kiểm hạn mức, chưa có API, mobile chưa làm lộ trình tự tạo.

### N49. Lộ trình tự tạo: gửi check-in là duyệt luôn

- **Chốt:** lộ trình không có PT (học viên tự tạo cho chính mình, N45) thì check-in gửi xong là được duyệt ngay (trả lời một phần M23).
- **Cách hiểu của Claude, chờ xác nhận:** `nhat_ky_hoat_dong.trang_thai = dat`, `nguoi_danh_gia_id` để null để phân biệt với bản PT duyệt.
- **Còn mở:** theo N13, check-in đã duyệt chỉ PT mở lại được, mà lộ trình tự tạo không có PT (M31).

### N50. Hiện chưa giới hạn gì, nhưng làm sẵn nền để xử lý hạn mức

- **Chốt:** bản hiện tại chưa áp giới hạn nào cho lộ trình, kể cả số lần và độ dài của lộ trình tự tạo (trả lời M29). Cần làm sẵn nền móng để xử lý giới hạn về sau.
- **Bổ sung cùng ngày:** nhiều khả năng làm code kiểm hạn mức luôn, tạm đặt hạn mức cao rồi chỉnh sau (thay ý để `NULL` ở mục dưới).
- **Cách hiểu của Claude, chờ xác nhận:** "nền móng" là tạo luôn `goi_dich_vu` và `tai_khoan_goi` theo cột đề xuất ở N47; gói `free` ban đầu để mọi hạn mức `NULL` (không giới hạn); backend kiểm hạn mức ở một chỗ.
- **Hệ quả:** thay phần "chưa tạo bảng" của N47, và ý ở N45 "bản hiện tại phần chọn thời gian chỉ hiện đến 1 tháng". Các mức ở N44, N45 là mức áp khi bật giới hạn.

## 1g. Chốt khi rà schema lộ trình (30/11/2026)

Nguồn: người dùng chốt ngày 30/11/2026 khi rà phần B của [12-thay-doi-schema.md](../../../database/diagrams/12-thay-doi-schema.md). **Code:** schema đã làm (migration `ChuyenSangLoTrinh`), chưa áp lên database đang dùng; chưa có API; mobile chưa theo hết (vẫn còn trạng thái `da_roi`, PT-02 chưa có ngày bắt đầu, kết thúc và nút "Bắt đầu lại").

### N51. Các tuần độc lập sau khi tạo

- **Chốt:** lúc tạo, các tuần chép từ tuần 1; UI theo dõi tuần nào đã sửa riêng. Lưu rồi thì mỗi tuần có dòng buổi tập riêng và độc lập.
- **Hệ quả:** thay N29, N37 ở chỗ sửa tuần 1 sau khi tạo không đổi tuần khác (trả lời M21).

### N52. Sửa kế hoạch có hiệu lực từ ngày mai

- **Chốt:** sửa lộ trình áp dụng **từ ngày mai**; quá khứ và hôm nay giữ nguyên. Mỗi dòng `lich_nhiem_vu` có `hieu_luc_tu`, `hieu_luc_den`; sửa thì đóng dòng cũ và tạo dòng mới.
- **Hệ quả:** thay "áp dụng từ hôm nay" ở N5.

### N53. Nháp lưu ở bảng riêng, mỗi người một nháp

- **Chốt:** nháp lưu ở server, bảng `lo_trinh_nhap`, mỗi người một nháp, có "Bắt đầu lại" để xóa (trả lời M15; thay hướng (b) ở K8).

### N54. Một loại thông báo cho đóng và sửa lộ trình

- **Chốt:** dùng chung `cap_nhat_lo_trinh`. Thông báo sửa kế hoạch gộp tối đa một lần mỗi lộ trình mỗi ngày; thông báo đóng gửi riêng.

### N55. Trạng thái thành viên khi đóng; học viên không được tự rời

- **Chốt:** lộ trình đóng thì thành viên đang tham gia chuyển `da_ket_thuc`; hoàn thành hay thất bại đọc ở lộ trình. Học viên **không có quyền tự rời**.
- **Hệ quả:** bỏ trạng thái "Đã rời" (`da_roi`) ở N38, `luong-man-hinh.md` và mobile; câu "rời giữa chừng" của M16 không còn.
- **Cách hiểu của Claude, chờ xác nhận:** lời mời còn chờ khi đóng thì thành `da_huy`. Chặn tài khoản vẫn chấm dứt tham gia (`cham_dut`).

### N56. Nhắn tin nhóm và gửi thẻ vào chat làm sau

- **Chốt:** không làm ở đợt này.

### N57. Tên giá trị

- **Chốt:** quyền xem ảnh cơ thể dùng `rieng_tu`, `cho_pt`; lộ trình đang chạy dùng `dang_hoat_dong`. Trạng thái `tam_dung` giữ lại nhưng chưa dùng.

### N58. Mục tiêu số không chỉ là cân nặng

- **Chốt:** mỗi thành viên có `chi_so_muc_tieu` (`can_nang`, `ty_le_mo`), `gia_tri_bat_dau`, `gia_tri_muc_tieu`, đều cho phép trống.
- **Còn mở:** chưa có màn đặt, nhập và vẽ biểu đồ cho tỷ lệ mỡ.

### N59. Bỏ trạng thái "đã chấp nhận" của thành viên

- **Chốt:** đồng ý lời mời thì vào thẳng `tham_gia`. Thành viên có sáu trạng thái: `cho_chap_nhan`, `tham_gia`, `tu_choi`, `da_huy`, `da_ket_thuc`, `cham_dut`.

## 1h. Chốt khi chuẩn bị làm API (30/11/2026)

Nguồn: người dùng trả lời ba vòng câu hỏi ngày 30/11/2026, trước khi nối API thật cho các màn đã dựng. **Code:** đã làm phần tạo và xem lộ trình (N60 đến N62, N65 đến N67, N63 phần mời lúc tạo), lời mời (N71, trừ chấm dứt vì chặn tài khoản), nhiệm vụ theo ngày (N66, N68) và check-in bữa ăn, buổi tập (N13 phần học viên sửa, N49, N64, N69, N76 phần sửa không báo thêm), PT đánh giá từng check-in (N13, N39) và duyệt nhanh nhiều bản (N43), học viên ghi cân nặng, ảnh cơ thể (N16, N74, N76 phần không báo PT), đổi chế độ xem ảnh của ngày trước, tiến độ và lịch sử check-in (N19, N42, N74, N75), nhiệm vụ tiếp theo và cảnh báo quá hạn trên thẻ, đóng lộ trình và tự hoàn thành khi hết hạn (N28, N54 phần đóng, N55, N72), sửa kế hoạch (N51, N52, N54 phần sửa, N73); các phần còn lại chưa làm.

### N60. Ai cũng tạo được lộ trình; chỉ PT đã xác minh tạo cho người khác

- **Chốt:** nút "Tạo lộ trình" ở "Lộ trình tôi quản lý" dành cho mọi người. Người chưa phải PT đã xác minh chỉ tạo được lộ trình tự tạo: ô "Học viên tham gia" cố định là chính mình, chỉ đọc. PT đã xác minh mới mở được ô này để chọn bạn bè.
- **Hệ quả:** sub-tab "Lộ trình tôi quản lý" hiện cho mọi người, cũng là nơi quản lý lộ trình tự tạo. Thay N32 ở chỗ "lộ trình của tôi thì chủ lộ trình sửa".

### N61. PT chọn "Tôi" để tạo lộ trình cho chính mình

- **Chốt:** danh sách chọn của PT đã xác minh có dòng "Tôi" ở đầu. Chọn "Tôi" là lộ trình tự tạo (không có PT phụ trách, check-in duyệt ngay); đã chọn "Tôi" thì không chọn thêm người khác, và ngược lại.

### N62. Loại đơn hay nhóm suy ra từ số người chọn lúc tạo

- **Chốt:** chọn một người là lộ trình đơn, từ hai người là lộ trình nhóm; loại giữ cố định sau khi tạo. Form không có ô chọn loại.
- **Hệ quả:** thay phần "khi bấm tạo chọn lộ trình đơn hoặc nhóm" của N24 và ô loại ở N35.

### N63. Mời được mọi bạn bè, chỉ mời lúc tạo

- **Chốt:** người được mời là bạn bè đã chấp nhận kết bạn, không xét nhóm người dùng. Hủy kết bạn sau đó không ảnh hưởng lộ trình đang chạy. **Không mời thêm** sau khi tạo. Lời mời không hết hạn, chỉ bị hủy khi lộ trình đóng.
- **Hệ quả:** trả lời M16 phần mời thêm.

### N64. Lộ trình tự tạo

- **Chốt:** luôn là lộ trình đơn của chính người tạo; người tạo vào thẳng `tham_gia`, không qua lời mời. Check-in gửi là duyệt ngay (N49) và người tạo vẫn sửa được sau khi đã duyệt. Người tạo tự sửa kế hoạch và tự đóng (chọn hoàn thành hoặc thất bại, kèm lý do). Lộ trình hiện ở cả hai sub-tab: "Tôi quản lý" để sửa, đóng, xem check-in; "Của tôi" để làm nhiệm vụ. Thẻ có nhãn "Tự tạo".
- **Hệ quả:** trả lời M23 và M31.

### N65. Ba ô thống kê ở "Lộ trình tôi quản lý"

- **Chốt:** chỉ hiện với PT đã xác minh. Ô "học viên" không đếm bản thân; ô "check-in cần duyệt" không có bản của lộ trình tự tạo; ô "lịch tập hôm nay" có đếm buổi tập của lộ trình tự tạo.

### N66. Múi giờ cố định

- **Chốt:** V1 dùng `Asia/Ho_Chi_Minh` cho mọi lộ trình; "hôm nay", giờ nhiệm vụ và khung check-in tính theo giờ này.

### N67. Ngày bắt đầu, số tuần và tuần của lộ trình

- **Chốt:** ngày bắt đầu từ hôm nay trở đi. PT chọn số tuần (4 đến 24); ngày kết thúc tự tính bằng ngày bắt đầu + số tuần × 7 − 1. Tuần 1 là 7 ngày tính từ ngày bắt đầu, không theo tuần lịch.
- **Hệ quả:** thay phần "ngày kết thúc bắt buộc" ở N35: ngày kết thúc chỉ hiển thị, không chọn.

### N68. Lộ trình chạy theo ngày bắt đầu; người vào muộn tính từ ngày chấp nhận

- **Chốt:** lộ trình chạy theo ngày bắt đầu kể cả khi chưa ai chấp nhận. Người chấp nhận sau ngày bắt đầu thì nhiệm vụ tính từ ngày chấp nhận; ngày trước đó không tính bỏ lỡ và không kéo tuân thủ xuống. Lộ trình nhóm chạy với người đã tham gia, người chưa trả lời vẫn chấp nhận được đến khi lộ trình đóng.
- **Hệ quả:** trả lời phần còn lại của M16.

### N69. Khung check-in

- **Chốt:** bữa ăn và buổi tập gửi check-in lần đầu được từ 15 phút trước giờ dự kiến đến giờ của nhiệm vụ bữa ăn hoặc buổi tập kế tiếp trong ngày của cùng lộ trình (khác loại cũng tính). Nhiệm vụ cuối ngày mở đến 23:59; hai nhiệm vụ trùng giờ dùng chung khung. Qua khung mà chưa gửi là bỏ lỡ, không gửi bù. Cân nặng và ảnh cơ thể ghi được cả ngày đến hạn.
- Khung chỉ chặn lần gửi đầu: check-in chưa duyệt hoặc đang cần bổ sung vẫn sửa được sau khi khung đóng (N13).

### N70. Tiến độ lộ trình và tuân thủ kế hoạch

- **Chốt:** tiến độ lộ trình là số ngày đã qua trên tổng số ngày. Tuân thủ kế hoạch là số nhiệm vụ bữa ăn và buổi tập đã đến hạn có check-in trên tổng số đã đến hạn, tính từ ngày tham gia; bỏ bữa và nghỉ tập tính 0, tập một phần tính một nửa, check-in chưa duyệt vẫn tính; cân nặng và ảnh không tính.
- **Hệ quả:** ô "Tuân thủ kế hoạch" có công thức (màn riêng cho ô này vẫn chưa có thiết kế).

### N71. Không còn ai thì lộ trình tự thất bại

- **Chốt:** ngay khi lộ trình không còn thành viên `tham_gia` và không còn lời mời `cho_chap_nhan` (kể cả khi người cuối bị chấm dứt vì chặn tài khoản), lộ trình chuyển `that_bai`, lý do "Không còn học viên tham gia", người đóng để trống; PT được thông báo.

### N72. Hết hạn thì tự hoàn thành

- **Chốt:** qua ngày kết thúc mà chưa đóng, job chạy mỗi đêm chuyển lộ trình sang `hoan_thanh`, lý do "Hết thời gian", người đóng để trống. Thành viên đang tham gia chuyển `da_ket_thuc`, lời mời còn chờ chuyển `da_huy`, gửi thông báo đóng như khi đóng tay.
- **Hệ quả:** trả lời M19.
- **Xác nhận ngày 02/12/2026 (đóng lộ trình):**
  - Thông báo đóng gửi cho người đang tham gia lúc đóng và người có lời mời bị hủy lúc đóng. Lý do: người có lời mời đã nhận thông báo mời nên cần biết lời mời không còn hiệu lực; người đã từ chối từ trước thì không báo. Người tự bấm đóng không nhận; job tự hoàn thành thì người tự tạo vẫn nhận.
  - Hộp xác nhận đóng chỉ nói có thông báo khi có người được báo (người đóng không tính), để không hứa điều không xảy ra với lộ trình tự tạo hay chưa ai tham gia.
  - Thẻ "Đã kết thúc" ở HV-01 hiện kết quả cùng lý do đóng cho thành viên. Lý do: đó là thứ thành viên cần đọc để hiểu vì sao lộ trình dừng.
  - Thông báo đẩy vẫn không ghi lý do đóng, vì đó là chữ tự do có thể có chuyện sức khỏe mà thông báo hiện cả trên màn hình khóa.
- **Cách hiểu của Claude khi làm phần đóng lộ trình (02/12/2026), chờ xác nhận:**
  - Job chạy 00:05 giờ Việt Nam và chạy thêm một lần lúc API khởi động để bù các đêm server tắt. Cả lượt lỗi thì thử lại sau 5 phút.

### N73. Sửa kế hoạch: sửa được gì

- **Chốt:** được sửa tên, ghi chú, ảnh bìa, mục tiêu, bữa ăn, lịch tập các tuần từ ngày mai, theo dõi định kỳ. Không được sửa ngày bắt đầu, loại, thành viên, **số tuần**. Hiệu lực từ ngày mai (N52).
- **Xác nhận ngày 02/12/2026 (sửa kế hoạch):** tên, ghi chú, ảnh bìa, mục tiêu đổi ngay; chỉ lịch (bữa ăn, lịch tập, theo dõi định kỳ) đổi từ ngày mai. Lý do: bốn thứ này không gắn với ngày nào nên không có "từ ngày mai" để áp, còn lịch phải giữ nguyên hôm nay để check-in đã gửi và nhiệm vụ đang làm không đổi giữa chừng. Thông báo thành viên khi đổi bất kỳ thứ gì giữ nguyên.
- **Quyết định theo ủy quyền ngày 02/12/2026 (sửa lịch vào ngày cuối):** chủ dự án để Claude chọn cách hợp lý. Đổi lịch vào ngày cuối của lộ trình bị từ chối (422, `ROADMAP_FIELD_LOCKED`, kèm lời giải thích), vì ngày mai đã ngoài lộ trình và lịch mới không bao giờ áp dụng. Chọn chặn thay vì cho lưu rồi bỏ đó vì đơn giản và người sửa biết ngay; tên, ghi chú, ảnh bìa, mục tiêu vẫn sửa được.
- **Cách hiểu của Claude khi làm phần sửa kế hoạch (02/12/2026), chờ xác nhận:**
  - Chỉ dòng lịch đổi nội dung mới bị đóng và thay; dòng giữ nguyên thì không đổi id. Dòng bị thay: `hieu_luc_den` là hôm nay, `trang_thai` là `ngung`.
  - Lịch tập chỉ sửa được từ tuần chứa ngày mai; tuần đã qua không đổi.
  - Thông báo gửi khi có bất kỳ thay đổi nào (kể cả chỉ đổi tên), cho thành viên đang tham gia trừ người sửa; người có lời mời đang chờ không nhận. Lưu mà không đổi gì thì không ghi, không báo.
  - Ảnh của dòng cũ và ảnh bìa cũ vẫn gắn vào lộ trình (không dọn).

### N74. Chế độ xem ảnh cơ thể theo từng ảnh

- **Chốt:** chọn theo từng ảnh, mặc định "Chỉ mình tôi"; đổi được cho ảnh đã lưu, có hiệu lực ngay.
- **Hệ quả:** trả lời M24.
- **Cách hiểu của Claude khi làm phần ghi số đo (01/12/2026), chờ xác nhận:**
  - Chỉ ghi được vào ngày đến hạn, cả ngày đến 23:59; ngày khác không ghi được.
  - Đổi chế độ xem được cả khi lộ trình đã đóng hoặc đã thôi tham gia. URL ảnh đã cấp trước đó còn dùng được đến khi hết hạn.
- **Xác nhận ngày 02/12/2026 (quyền xem ảnh):** người quản lý lộ trình vẫn xem được ảnh check-in và ảnh "Cho PT xem" sau khi lộ trình đóng, sau khi học viên thôi tham gia hoặc bị chấm dứt. Lý do: quyền gắn với lộ trình mà ảnh thuộc về, PT cần xem lại quá trình để đánh giá kết quả, và học viên muốn ẩn một ảnh thì đổi sang "Chỉ mình tôi". Ảnh "Chỉ mình tôi" thì PT không xem ở bất kỳ lúc nào. ADR-0003 đã sửa theo.
- **Quyết định theo ủy quyền ngày 02/12/2026 (việc tồn):** chủ dự án để Claude xử lý theo cách hợp lý. "Hoạt động gần đây" của PT-03 dựng từ dữ liệu đã có (tham gia, từ chối, check-in, đánh giá, đóng) qua API đọc có phân trang, chỉ người quản lý xem, không có ảnh, ghi chú hay số đo; chưa có sửa kế hoạch và ghi số đo vì không lưu lúc xảy ra hoặc là dữ liệu riêng tư. Ảnh bìa lộ trình hiện ở thẻ "của tôi", thẻ lời mời và màn lời mời. HV-07a về 0 khi vượt đích, thẻ PT-01 đếm ngày theo giờ Việt Nam.
- **Xác nhận ngày 02/12/2026 (số đo):**
  - Ảnh cân nặng có chế độ xem như ảnh cơ thể: mặc định "Chỉ mình tôi", chọn "Cho PT xem", đổi được về sau, PT chỉ thấy ảnh "Cho PT xem". Lý do: học viên có thể muốn PT thấy ảnh lúc cân (ví dụ ảnh số trên cân) nhưng không muốn lộ ảnh còn lại; hai loại ảnh dùng chung một quy tắc thì dễ nhớ và dễ kiểm. App hỏi chế độ xem chỉ khi đã chọn ảnh cân nặng.
  - Cân nặng ghi trong lộ trình cập nhật cân nặng ở hồ sơ. Hồ sơ lưu theo từng dòng không gắn lộ trình, nên mỗi ngày có tối đa một dòng hồ sơ do lộ trình tạo (đánh dấu bằng `ghi_chu` là `lo_trinh`): lần cân đầu trong ngày thêm dòng mới chỉ đổi cân nặng, chép chiều cao và tỷ lệ mỡ từ dòng mới nhất (không ghi đè, không làm mất chiều cao); ghi lại trong ngày thì sửa đúng dòng đó; cân nặng không đổi thì không ghi gì. Số đo của lộ trình và dòng hồ sơ ghi chung một transaction nên lỗi giữa chừng không để lệch. Dòng này không mang ảnh hay ghi chú, và việc ai xem được chỉ số hồ sơ vẫn theo `cong_khai_chi_so`, nên không lộ nếu người dùng không bật. Lộ trình vẫn đọc số kg từ dòng của lộ trình.
  - Khi người dùng bật `cong_khai_chi_so`, cân nặng ghi trong lộ trình cũng hiện theo hồ sơ. Lý do: đó là cân nặng hiện tại của người dùng, để hai nơi hiện hai số khác nhau thì gây nhầm; người dùng đã chủ động bật công khai chỉ số thì số mới nhất phải đi theo. Màn ghi cân nặng có một dòng báo điều này (chữ mới, chờ thiết kế).
- **Cách hiểu của Claude khi làm phần tiến độ và lịch sử (02/12/2026), chờ xác nhận:**
  - Một API tổng quan trả luôn mọi lần cân và mọi ảnh theo mốc, vì một lộ trình dài nhất 24 tuần nên số dòng nhỏ.
  - "Đã check trên tổng" đếm trên số đến hạn như tuân thủ: bỏ bữa, nghỉ tập vẫn là đã check.
  - Ảnh theo mốc chỉ gồm ảnh cơ thể, không gồm ảnh kèm lần cân.
  - Thẻ PT-01 cảnh báo quá hạn khi nhiệm vụ đến hạn gần nhất trong 7 ngày của một người đang tham gia bị bỏ lỡ; chỉ xét bữa ăn, buổi tập.

- **Yêu cầu ngày 06/12/2026 (màn tạo lộ trình):**
  - Mở màn khi đang có nháp thì hỏi dùng hay xóa; thay cho nút "Bắt đầu lại" của N53. Lưu nháp là nút chỉ có biểu tượng, nằm cạnh nút "Tạo lộ trình".
  - Góc phải là "Nhập": chọn từ mọi lộ trình mình quản lý, không lọc. App gọi `POST /lo-trinh/{id}/sao-chep`; server chép ảnh thành tệp mới vì mỗi tệp chỉ gắn được vào một đối tượng.
  - PT-02 có ô ảnh bìa đứng trước tên lộ trình.

### N75. PT xem lại dữ liệu của lộ trình đã đóng

- **Chốt:** PT xem được (chỉ xem) check-in, cân nặng và ảnh để "Cho PT xem" của học viên trong lộ trình mình phụ trách, kể cả sau khi lộ trình đóng; không mở sang dữ liệu ngoài lộ trình. V1 chưa dùng `pham_vi_chia_se`: tham gia lộ trình là đồng ý cho PT xem dữ liệu của lộ trình đó, trừ ảnh "Chỉ mình tôi".
- **Hệ quả:** gỡ được câu chờ chốt của `TODO(PT)` trong `phan-quyen.md`.

### N76. Thông báo còn mở

- **Chốt:** PT được báo khi học viên chấp nhận và khi từ chối lời mời. PT không được báo khi học viên ghi cân nặng hoặc ảnh. Học viên không được nhắc khi bỏ lỡ nhiệm vụ. Học viên sửa check-in đang chờ thì PT không nhận thông báo mới.
- **Bổ sung ngày 01/12/2026:** học viên gửi lại sau yêu cầu bổ sung cũng không báo PT.

## 1i. Chốt khi làm bộ tính lịch nhiệm vụ (30/11/2026)

Nguồn: review bộ tính lịch nhiệm vụ cho thấy tính theo ngày thì sai ở ngày tham gia và ngày dừng; người dùng đồng ý quy tắc dưới đây ngày 30/11/2026. **Code:** đã làm trong `LichNhiemVuCalculator` (`GymBase.BLBiz/BLLoTrinh`), có test; API gọi: `GET /lo-trinh/{id}/nhiem-vu` (nhiệm vụ theo ngày).

### N77. Nhiệm vụ tính theo giờ tham gia và giờ dừng

- **Chốt:**
  - Nhiệm vụ đã đóng khung trước lúc chấp nhận lời mời thì không tính; nhiệm vụ còn trong khung thì vẫn làm và vẫn tính.
  - Lộ trình đóng, hoặc thành viên thôi tham gia, thì nhiệm vụ chưa đóng khung lúc đó không tính, trừ khi đã gửi check-in hoặc đã ghi.
  - Tiến độ lộ trình giữ ngày kết thúc dự kiến làm mẫu số và ngừng tăng từ ngày đóng.
- **Lý do:** chấp nhận lúc tối mà bữa sáng cùng ngày hiện "bỏ lỡ" là tính lỗi cho phần chưa tham gia. Đóng sớm mà nhiệm vụ vẫn sinh ra thì tuân thủ của lộ trình đã đóng tiếp tục tụt.
- **Hệ quả:** làm rõ "tính từ ngày chấp nhận" ở N68 thành tính từ lúc chấp nhận.

## 2. Quyết định kỹ thuật

Các mục này suy ra từ quyết định nghiệp vụ ở trên, chưa có câu hỏi riêng. Cần người dùng xác nhận trước khi thiết kế schema.

### K1. Sửa ghi chú cũ trong phan-quyen.md (từ N1)

- `phan-quyen.md` mục 7 đang ghi "Bốn bảng lộ trình và điểm giới thiệu không làm ở V1, nên quyền gắn với `ket_noi_pt`, không có lượt tham gia lộ trình".
- Sau N1, câu đó sai: lộ trình làm ở V1. Lượt tham gia thì không có (N2 sau M2, xem K6). Điểm giới thiệu vẫn không làm.
- Việc cần làm: sửa mục 7 và ghi lại cách kiểm quyền mới (K2).
- **Đã làm (27/11/2026, theo N48):** `phan-quyen.md` ghi quyền của PT trên dữ liệu học viên đi qua `lo_trinh_thanh_vien` (`TODO(PT)`, chưa có code).

### K2. Lượt tham gia gắn với kết nối PT và học viên (từ N2, đã bỏ, thay bằng K6; K6 cũng đã bị thay bởi K9 và N48)

Không còn áp dụng sau M2: không có lượt tham gia. Quyền vẫn gắn với `ket_noi_pt` như `phan-quyen.md`: dữ liệu lộ trình, check-in và chỉ số mang `ket_noi_pt_id` nên dùng được `BLKiemTraDocDuLieuHocVienAsync` có sẵn (PT chỉ đọc khi là kết nối của chính PT với học viên đó). Việc PT khác xem được lộ trình của PT khác hay không thuộc chức năng chia sẻ làm sau.

### K3. Chu kỳ theo dõi lưu trong lịch của lộ trình (từ N4, chờ xác nhận)

- Cân nặng và ảnh cơ thể mỗi cái là một mục của lịch với chu kỳ riêng (xem K7).
- Nhiệm vụ trong ngày của học viên do hệ thống tính từ lịch này, không lưu cố định từng ngày.

### K4. Giá trị trạng thái bữa ăn (từ N3)

- Cột trạng thái check-in bữa ăn chỉ có hai giá trị. Nếu dùng danh mục thì tạo mục trong `danh-muc.md`, nếu dùng enum thì ghi rõ nơi định nghĩa.
- Cách lưu cụ thể chốt khi thiết kế schema.

### K5. Check-in cũ không đổi nghĩa khi kế hoạch bị sửa (từ N5, chờ xác nhận)

- Sửa lộ trình thì kế hoạch ăn và lịch tập đổi ngay từ hôm sửa. Check-in đã gửi phải còn hiểu được: PT xem lại phải thấy đúng kế hoạch lúc check-in (món, kcal, bài tập), không phải kế hoạch mới.
- Schema đã có sẵn chỗ cho việc này: `nhat_ky_hoat_dong.chi_tiet` là snapshot khẩu phần hoặc bài tập thực tế, `ke_hoach.phien_ban` tăng khi sửa nội dung đã áp dụng (xem mục 3). Khi viết API, check-in phải ghi snapshot mục kế hoạch lúc gửi.
- Sửa lộ trình chỉ ảnh hưởng nhiệm vụ từ hôm sửa trở đi (K3).

### K6. Lộ trình dùng lại `ke_hoach` và `muc_ke_hoach`, không thêm bảng lượt tham gia (từ N2 sau M2, đã bị thay)

- **Bị thay ngày 22/11/2026 (K9) và 27/11/2026 (N48):** có bảng thành viên `lo_trinh_thanh_vien`; `ke_hoach` đổi thành `lo_trinh`, `muc_ke_hoach` thành `lich_nhiem_vu`, bỏ `ket_noi_pt_id`. Phần còn đúng: một lộ trình chứa cả bữa ăn và buổi tập, và các cột thêm cho mục tiêu, chu kỳ theo dõi, ghi chú. Bảng và cột hiện tại: [12-thay-doi-schema.md](../../../database/diagrams/12-thay-doi-schema.md) phần B.

- Người dùng chọn: mỗi học viên một lộ trình riêng, chia sẻ là sao chép. Vậy giữ `ke_hoach.ket_noi_pt_id` (một học viên, một PT) và không thêm bảng nối.
- **Chỗ còn lệch giữa màn hình và schema, cần sửa migration hoặc chốt cách ánh xạ (M5):**
  - `ke_hoach` chỉ có một `loai_ke_hoach` (`dinh_duong` hoặc `tap_luyen`), nhưng một lộ trình trên màn hình có cả bữa ăn và buổi tập. `muc_ke_hoach.loai_muc` đã có `bua_an` và `buoi_tap`, nên nếu cho một `ke_hoach` chứa cả hai loại mục thì không cần tách hai kế hoạch.
  - `ke_hoach` chưa có mục tiêu (loại mục tiêu, cân nặng đầu và đích), chu kỳ theo dõi cân nặng và ảnh cơ thể (N4), ghi chú cho học viên. Cần thêm cột hoặc một cột JSON có schema.
  - `trang_thai` của `ke_hoach` (`nhap`, `dang_ap_dung`, `tam_dung`, `ket_thuc`) đã đủ cho N12 (kích hoạt ngay) và vòng đời SRS mục 6.1 (bỏ "chờ học viên chấp nhận" và "hủy" nếu không dùng).
  - Cân nặng dùng `chi_so_co_the`; ảnh cơ thể dùng `tep_tin` (cần quy ước loại đối tượng); ghi nhận hoàn thành cân nặng và ảnh theo chu kỳ cần quyết định lưu ở đâu.
- **Sau M5 (N14):** một `ke_hoach` chứa cả mục `bua_an` lẫn `buoi_tap`. Vì vậy `loai_ke_hoach` không còn phân biệt ăn hay tập: bỏ cột, hoặc thêm giá trị kết hợp. Thêm vào `ke_hoach` các cột còn thiếu (mục tiêu, chu kỳ theo dõi, ghi chú cho học viên), chi tiết cột chốt khi viết schema. Không thêm bảng nhóm.
- Chưa sửa migration hay entity; việc đó làm khi bắt đầu viết schema. Các câu M5, M7, M8 đã chốt (N14 đến N17, K7).

### K7. Cân nặng và ảnh cơ thể là hai loại mục của lịch (từ N4 và M7, chờ xác nhận chi tiết)

- Thêm `loai_muc` là `can_nang` và `anh_co_the` vào `muc_ke_hoach`. Mọi nhiệm vụ trong ngày là một mục, đồng nhất với màn "Nhiệm vụ hôm nay".
- **Chu kỳ theo tuần (đã chốt):** thêm cột `chu_ky_tuan` vào `muc_ke_hoach` (số tuần giữa hai lần lặp, mặc định 1, tính từ ngày bắt đầu của kế hoạch, có CHECK lớn hơn 0). "2 lần mỗi tuần" biểu diễn bằng `cac_thu_trong_tuan` do hệ thống sinh theo N17; "mỗi 2 tuần" là `chu_ky_tuan = 2`.
- **Ghi nhận (đã chốt theo N16):** cân nặng và ảnh ghi thẳng vào `chi_so_co_the`, không qua `nhat_ky_hoat_dong`.
  - `chi_so_co_the` đã có `can_nang_kg`; ghi `ket_noi_pt_id` của lộ trình để PT xem được.
  - Ảnh cơ thể cần đích trong `tep_tin.loai_doi_tuong`: thêm giá trị `chi_so_co_the`, `doi_tuong_id` là dòng chỉ số. Ảnh là riêng tư, đọc qua URL ký ngắn hạn sau khi kiểm quyền (thiết kế mục 6).
  - Nhãn "Tuần 1", "Tuần 5" của ảnh theo mốc tính từ `ngay_do` so với ngày bắt đầu lộ trình.
- **Thông báo:** thêm loại `thong_bao` cho nhắc cân nặng và ảnh cơ thể.
- **Sau N48 (27/11/2026):** `muc_ke_hoach` nay là `lich_nhiem_vu`; `chi_so_co_the` gắn thành viên lộ trình thay cho `ket_noi_pt_id`; quyền xem ảnh dùng giá trị `rieng_tu`, `cho_pt` (N57).

### K8. Nháp và ràng buộc `ket_noi_pt_id NOT NULL` của `ke_hoach` (từ N22, chờ xác nhận)

- `ke_hoach.trang_thai` đã có giá trị `nhap`, nhưng `ket_noi_pt_id` bắt buộc. PT chưa chọn học viên thì chưa có kết nối, **nên nháp chưa chọn học viên không lưu được vào `ke_hoach`** như hiện tại.
- Các hướng (chốt khi viết schema, cần người dùng chọn): (a) bắt buộc chọn học viên trước khi "Lưu nháp"; (b) cho `ket_noi_pt_id` NULL khi `trang_thai = nhap`, kèm `nguoi_tao_id` để biết nháp của PT nào; (c) lưu nháp ở thiết bị, không lên server.
- Hướng (b) hợp với "mỗi PT một nháp": ràng buộc duy nhất theo `nguoi_tao_id` với `trang_thai = nhap`.
- Danh sách món và bài tập (N20, N21) nằm trong `muc_ke_hoach.chi_tiet` (JSON); backend phải kiểm tra cấu trúc JSON theo loại mục (thiết kế 21 bảng, mục 4).
- **Bị thay ngày 30/11/2026 (theo N53):** nháp lưu ở bảng riêng `lo_trinh_nhap`, không dùng `trang_thai = nhap` của lộ trình.

### K9. Lộ trình nhóm và lời mời cần bảng lượt tham gia, kéo theo sửa K6 (từ N23, N24, N28, chờ xác nhận)

- Thêm bảng lượt tham gia: `ke_hoach_id`, học viên (qua `ket_noi_pt_id` hoặc `tai_khoan_id` tùy M18), `trang_thai` lời mời
  (`cho_chap_nhan`, `tham_gia`, `tu_choi`), thời điểm mời, trả lời, rời. Lộ trình đơn là lộ trình có đúng một lượt tham gia.
- `ke_hoach.ket_noi_pt_id` (NOT NULL, một học viên) không còn phù hợp cho lộ trình nhóm; chuyển sang gắn PT (người tạo) ở
  `ke_hoach`, còn kết nối PT nằm ở lượt tham gia. `nhat_ky_hoat_dong.ket_noi_pt_id` vẫn giữ để dùng lại kiểm quyền có sẵn.
- `trang_thai` của `ke_hoach` thêm giá trị thất bại, cộng cột lý do đóng, người đóng, thời điểm đóng (N28), ngày bắt đầu,
  ngày kết thúc.
- Đảo K6 phần "không thêm bảng nối" và N5 phần "sửa lộ trình không ảnh hưởng học viên khác": sửa lộ trình nhóm áp dụng cho
  mọi người tham gia từ hôm sửa.
- **Đã làm ở schema (migration `ChuyenSangLoTrinh`):** bảng `lo_trinh_thanh_vien`. Trạng thái thành viên theo N59 (sáu giá trị), không phải ba giá trị ở trên; sửa kế hoạch có hiệu lực từ ngày mai (N52).

### K10. Lịch tập theo từng tuần (từ N29, chờ xác nhận)

- `muc_ke_hoach` lặp theo thứ nên không đủ cho tuần khác nhau. Hướng: thêm số thứ tự tuần vào mục buổi tập (một dòng mỗi
  buổi mỗi tuần, tạo bằng cách sao chép tuần 1 khi lập), hoặc cột tuần cho mục; chốt khi viết schema.
- Video và ảnh bài tập dùng `tep_tin`; ảnh cơ thể có cờ riêng tư (N33) và không dùng chung quy tắc với ảnh bài tập.
- **Đã chốt (N51, N52):** mỗi tuần có dòng buổi tập riêng trong `lich_nhiem_vu`; mỗi dòng có `hieu_luc_tu`, `hieu_luc_den`, sửa thì đóng dòng cũ và tạo dòng mới.

## 3. Đối chiếu với tài liệu và schema đã có

> Mục này ghi theo schema lúc 21/11/2026 (`ke_hoach`, `muc_ke_hoach`, `ket_noi_pt`), giữ lại làm lịch sử. Schema hiện tại: [12-thay-doi-schema.md](../../../database/diagrams/12-thay-doi-schema.md) phần B.

Đọc thêm `GymBase_V1_Dac_Ta_Chuc_Nang_SRS.docx` và `GymBase_V1_Thiet_ke_Database_21_bang.docx` (ngày 21/11/2026):

- **SRS khớp N2.** SRS mục 2.2 liệt kê `Program` (Lộ trình), `ProgramParticipant`, `ProgramAssignment` và mục 1.5 nói lộ trình có "người phụ trách và người tham gia". Chưa kiểm chứng được "bốn bảng lộ trình" trong `phan-quyen.md` chính là bốn đối tượng này (ở SRS dòng đó có cả `CoachingRelationship`). Thiết kế 21 bảng không dùng từ "lộ trình" ở chỗ nào, chỉ có `ke_hoach`.
- **SRS khác N3.** FR-CHK-01 ghi ba trạng thái bữa ăn (Đã ăn, Bỏ bữa, Ăn một phần). N3 chốt hai; cần cập nhật SRS hoặc ghi chú lệch.
- **SRS khớp N5.** FR-PRG-04: sửa kế hoạch thì lưu phiên bản thay đổi, nhiệm vụ tương lai đổi, check-in quá khứ không sai lệch, thông báo học viên.
- **Schema 21 bảng đã có trong code và đã áp dụng trên MySQL local** (migration `AddBizTables`), nhưng mô hình kế hoạch khác N2:
  - `ke_hoach` có `ket_noi_pt_id NOT NULL`, nghĩa là mỗi kế hoạch thuộc đúng một học viên qua kết nối PT, và mỗi kế hoạch chỉ một loại (`dinh_duong` hoặc `tap_luyen`), trong khi một lộ trình trên màn hình gồm cả bữa ăn lẫn buổi tập.
  - `muc_ke_hoach` (bữa ăn, buổi tập; thứ trong tuần, giờ, nhắc) thuộc `ke_hoach`.
  - `nhat_ky_hoat_dong` là check-in (`nhap`, `cho_kiem_tra`, `dat`, `can_dieu_chinh`, `hoan_thanh`), có `ket_noi_pt_id`, `muc_ke_hoach_id`, `chi_tiet` (snapshot), `nhan_xet`.
  - `chi_so_co_the` đã dùng cho cân nặng; `lich_su_chinh_sua` là audit log chung; `tep_tin` giữ ảnh.
  - Không có bảng nào chứa mục tiêu, chu kỳ theo dõi hay lượt tham gia.
- **Kết luận:** N2 không đặt được lên schema hiện tại mà không đổi. Cần chốt mô hình dữ liệu (M2).

Đọc lại toàn bộ file thiết kế 21 bảng (21/11/2026), thêm các điểm ảnh hưởng đến lộ trình:

1. **Phạm vi phụ trách của kết nối.** `ket_noi_pt.pham_vi_phu_trach` là mảng `tap_luyen` và/hoặc `dinh_duong`. Một học viên có nhiều PT, mỗi PT chỉ quản lý phạm vi được giao (mục 5.1 và 10). Nghĩa là một PT chỉ phụ trách tập luyện thì không được tạo mục bữa ăn; và học viên có thể có lộ trình tập từ PT này, lộ trình ăn từ PT khác. Khớp SRS 3.2 ("nhiều lộ trình từ nhiều PT"), và ảnh hưởng trực tiếp đến M5.
2. **Chỉ kết nối đang hoạt động mới được lập và sửa kế hoạch** (mục 5.1). PT-02 chỉ cho chọn học viên có kết nối `dang_hoat_dong`. Kết nối kết thúc thì lộ trình chỉ xem lịch sử.
3. **Cân nặng và ảnh cơ thể chưa có chỗ trong lịch.**
   - `muc_ke_hoach.loai_muc` chỉ có `bua_an` và `buoi_tap`, nên chu kỳ theo dõi (N4) không có nơi lưu trong `muc_ke_hoach`.
   - `nhat_ky_hoat_dong.loai_hoat_dong` chỉ có `an_uong` và `tap_luyen`; `thong_bao.loai_thong_bao` chưa có loại nhắc cân nặng hay ảnh.
   - `chi_so_co_the` lưu cân nặng nhưng không có ảnh. `tep_tin.loai_doi_tuong` (`bai_viet`, `tin_nhan`, `nhat_ky_hoat_dong`, `ho_so_nguoi_dung`) chưa có đích cho ảnh cơ thể.
4. **Trạng thái check-in có sẵn:** `nhat_ky_hoat_dong.trang_thai` là `nhap`, `cho_kiem_tra`, `dat`, `can_dieu_chinh`, `hoan_thanh`. Ánh xạ gợi ý với màn hình: Chờ duyệt là `cho_kiem_tra`, Duyệt là `dat`, Yêu cầu bổ sung là `can_dieu_chinh`; `hoan_thanh` chưa rõ dùng khi nào (SRS không có tương ứng).
5. **Kết quả "Đã ăn / Bỏ bữa" và "Đã tập / Tập một phần / Nghỉ tập" chưa có cột.** Phải lưu trong `nhat_ky_hoat_dong.chi_tiet` (JSON) hoặc thêm cột. Chỉ có một `nhan_xet` mới nhất; lịch sử nhận xét nằm ở `lich_su_chinh_sua`.
6. **Nhắc giờ đã có sẵn:** `muc_ke_hoach.co_nhac` và `nhac_truoc_phut` trả lời câu SRS "thời điểm nhắc trước giờ"; worker sinh `thong_bao` trong cửa sổ 24 giờ và phải hủy hoặc lập lại thông báo chưa gửi khi kế hoạch đổi (mục 5.4).
7. **`ke_hoach.phien_ban`** tăng khi sửa nội dung đã áp dụng, nhưng `muc_ke_hoach` không có phiên bản và sửa tại chỗ; lịch sử được bảo vệ bằng snapshot trong `nhat_ky_hoat_dong.chi_tiet` (xem K5).
8. **Thiết kế viết cho PostgreSQL** (`jsonb`, partial index); dự án dùng MySQL 8.4 và đã chuyển đổi trong migration `AddBizTables`.

## 4. Còn mở

Các câu hỏi chưa hỏi hoặc chưa trả lời:

| # | Câu hỏi | Liên quan |
| --- | --- | --- |
| M6 | Xác nhận K3, K5, K6, K7 và cập nhật SRS: N3 (hai trạng thái bữa ăn) khác FR-CHK-01 (ba trạng thái); N16 (cân nặng, ảnh không qua duyệt) khác SRS FR-PRG-06 nếu SRS coi chúng là check-in. | K3, K5, K6, K7 |
| M9 | Luồng mở rộng phạm vi kết nối PT sang đủ cả hai phạm vi (N15): thuộc module kết nối PT, cần thiết kế riêng. | N15 |
| M12 | Học viên đã có một lộ trình đang chạy với cùng PT thì PT có được tạo lộ trình thứ hai không? Sếp chỉ nói giới hạn 5 lộ trình đang hoạt động ở gói Free (N36); đề xuất V1 không chặn. | N36 |
| M14 | PT-02b còn lại: tên bài lấy từ danh sách có sẵn hay PT tự gõ? (Lặp theo thứ và theo tuần đã trả lời ở N29.) V1 đang cho PT tự gõ (N37), chưa có danh sách bài có sẵn. | N20, N29, N37 |
| M20 | Lộ trình "sắp hết" là còn bao nhiêu ngày? | N27 |
| M22 | Calo bữa ăn nhập tay: còn hiển thị P, C, F (đạm, tinh bột, béo) không, hay chỉ calo? Đang làm chỉ calo (N37), chờ xác nhận. | N30, N37 |
| M25 | "Kế hoạch dinh dưỡng thêm buổi" có đúng là thêm bữa/ca ăn không? Giới hạn 6 bữa có ổn không? | N40 |
| M26 | Hướng dẫn gắn theo từng bài tập (đang làm) hay cho cả buổi? | N41 |
| M27 | Có cần PT tải video lên không, hay link là đủ? | N41 |
| M28 | Có cho duyệt hàng loạt (đang làm, có xác nhận) hay bắt xem từng bản? | N43 |
| M30 | Hạn mức của gói Premium (số lộ trình, độ dài) là bao nhiêu? | N44, N45, N47 |

Đã chốt từ các câu hỏi trước: M16 (N63, N68), M19 (N72), M23 (N64), M24 (N74), M31 (N64), ngày 30/11/2026; M17 (đơn và nhóm dùng chung `lo_trinh_thanh_vien`, theo schema đã rà ở 1g, ngày 30/11/2026), M18 (bỏ kết nối PT theo N48; kết bạn là bảng `ket_ban`), M15 (N53), M21 (N51), M29 (N50, ngày 30/11/2026), M13 (N30, ngày 22/11/2026), M1 (N2 và N8 xác nhận ngày 21/11/2026), M2 (N2 sau sửa), M3 (N12), M4 (N13), M5 (N14), M7 (N16, N17, K7), M8 (N15), M10 (N19), M11 (N18).

Mâu thuẫn thiết kế số 1 đến 9 ở `luong-man-hinh.md` mục 7 đã chốt hết (N2 đến N11, thêm N14 đến N17); số 10 (số liệu mẫu) không cần chốt.
