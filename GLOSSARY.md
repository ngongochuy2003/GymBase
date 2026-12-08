# GymBase

Ứng dụng kết nối huấn luyện viên (PT) với học viên: lộ trình tập luyện và dinh dưỡng, check-in, trao đổi.

## Language

### Người dùng

**Tài khoản**:
Danh tính đăng nhập của một người trong hệ thống. Mỗi người có một tài khoản và một hồ sơ chung.
_Avoid_: User, người dùng (khi nói về danh tính đăng nhập)

**Vai trò hệ thống**:
Quyền ở mức hệ thống của một tài khoản, chỉ là `Admin` hoặc `User`. Không cho biết người đó là PT hay học viên.
_Avoid_: Vai trò (nói trơn), role

**Nhóm người dùng**:
Việc một người dùng GymBase với tư cách Học viên, PT hay Cả hai, chọn sau khi đăng ký.
_Avoid_: Vai trò, vai trò sử dụng, vai trò PT

**Hồ sơ**:
Thông tin cá nhân và nhóm người dùng của một tài khoản; tài khoản mới chưa có hồ sơ cho đến khi chọn nhóm.
_Avoid_: Profile

**PT**:
Huấn luyện viên. Chỉ được nhận học viên sau khi được Admin xác minh.
_Avoid_: Trainer, huấn luyện viên (trong giao diện dùng "PT")

**Học viên**:
Người tập luyện, được PT đồng hành theo lộ trình.
_Avoid_: Trainee, khách hàng

**Bạn bè**:
Hai tài khoản đã đồng ý kết bạn với nhau. PT chỉ mời được bạn bè vào lộ trình.
_Avoid_: Kết nối PT, người theo dõi

### Lộ trình

**Lộ trình**:
Chương trình tập luyện và dinh dưỡng có thời hạn tính bằng tuần, gồm lịch bữa ăn, buổi tập và lịch theo dõi cân nặng, ảnh cơ thể.
_Avoid_: Kế hoạch, chương trình, plan

**Lộ trình đơn**:
Lộ trình PT lập cho đúng một học viên.

**Lộ trình nhóm**:
Một lộ trình PT lập chung cho nhiều học viên; mỗi người vẫn có check-in và tiến độ riêng.

**Lộ trình tự tạo**:
Lộ trình một người lập cho chính mình, không có PT; ai cũng tạo được.
_Avoid_: Lộ trình cá nhân

**Thành viên**:
Một học viên trong một lộ trình, kể cả khi còn đang chờ trả lời lời mời.
_Avoid_: Người tham gia, lượt tham gia

**Lời mời**:
Đề nghị PT gửi cho bạn bè vào lộ trình; chỉ gửi lúc tạo lộ trình, học viên chấp nhận mới thành người tham gia.

**Tuần (của lộ trình)**:
Mỗi khoảng 7 ngày tính từ ngày bắt đầu của lộ trình, không theo tuần lịch.

**Nhiệm vụ**:
Một việc học viên phải làm vào một ngày của lộ trình: một bữa ăn, một buổi tập, một lần cân hoặc một lần chụp ảnh cơ thể.
_Avoid_: Task, mục kế hoạch

**Check-in**:
Bản học viên báo đã ăn một bữa hoặc tập một buổi, gửi PT duyệt. Cân nặng và ảnh cơ thể không phải check-in.
_Avoid_: Nhật ký, báo cáo

**Khung check-in**:
Khoảng thời gian học viên được gửi check-in lần đầu cho một nhiệm vụ: từ 15 phút trước giờ dự kiến đến giờ của bữa ăn hoặc buổi tập kế tiếp trong ngày, hoặc hết ngày nếu là nhiệm vụ cuối. Qua khung mà chưa gửi thì nhiệm vụ là bỏ lỡ.

**Ghi nhận**:
Việc học viên ghi cân nặng hoặc ảnh cơ thể vào tiến độ, không qua PT duyệt.

**Tiến độ lộ trình**:
Phần thời gian của lộ trình đã trôi qua.
_Avoid_: % hoàn thành

**Tuân thủ kế hoạch**:
Mức học viên đã check-in các bữa ăn, buổi tập đến hạn kể từ ngày tham gia.

### Trao đổi

**Hội thoại**:
Nơi nhắn tin và gọi giữa hai **Tài khoản** hoặc của một **Nhóm chat**.
_Avoid_: Cuộc trò chuyện (trong tài liệu), room, phòng chat

**Tin nhắn chờ**:
**Hội thoại** do người chưa là **Bạn bè** mở, chưa được chấp nhận.

**Nhóm chat**:
**Hội thoại** chung của PT và các **Thành viên** một **Lộ trình nhóm**.
_Avoid_: Nhóm (nói trơn, dễ lẫn với **Nhóm người dùng**)

**Thu hồi**:
Người gửi rút lại tin của mình với mọi người trong **Hội thoại**.
_Avoid_: Xóa tin

**Cuộc gọi**:
Một lần gọi thoại hoặc video trong một **Hội thoại**, có thể 1-1 hoặc cả **Nhóm chat**.

**Cuộc gọi nhỡ**:
**Cuộc gọi** không được trả lời trong thời gian đổ chuông.
