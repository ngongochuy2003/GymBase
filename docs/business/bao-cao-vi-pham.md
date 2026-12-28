# Báo cáo vi phạm, chặn và khóa tài khoản

> **Ngày viết:** 26/12/2026 · **Trạng thái:** đã triển khai một phần (báo cáo bài viết, bình luận và người dùng, xem mục 10) · **Đối chiếu code:** cea25a2 · **Cập nhật:** 28/12/2026

Nguồn cam kết với người dùng: [Quy tắc cộng đồng và Điều khoản V1.0](https://ngongochuy2003.github.io/gymbase-legal/), hiệu lực
từ 01/01/2027. Tài liệu này ghi nghiệp vụ; mục 10 ghi những gì code hiện chưa đáp ứng.

## Luồng tổng quan

```mermaid
flowchart TD
    A(["Người dùng thấy bài viết hoặc tài khoản vi phạm"]) --> B["Bấm ⋯ rồi chọn Báo cáo"]
    B --> C["Chọn lý do, mô tả<br/>(báo cáo người dùng bắt buộc mô tả)"]
    C --> D{"Đã có báo cáo đang mở<br/>cho đối tượng này?"}
    D -- "Có" --> E(["Báo là đang được xử lý"])
    D -- "Chưa" --> F["Tạo báo cáo, lưu bản chụp,<br/>hiện mã báo cáo"]
    F --> G["Ẩn nội dung với người báo cáo,<br/>gợi ý chặn"]
    G --> H{"Lý do nghiêm trọng?"}
    H -- "Có" --> I["Xếp đầu hàng chờ"]
    H -- "Không" --> J["Vào hàng chờ"]
    I --> K["Admin xem xét<br/>trong 3 ngày lịch"]
    J --> K
    K --> L{"Có vi phạm?"}
    L -- "Không" --> M["Bỏ qua"]
    L -- "Có" --> N["Áp biện pháp: yêu cầu sửa, ẩn, xóa,<br/>cảnh cáo, hạn chế tính năng, khóa"]
    M --> O["Báo người báo cáo: đã xử lý"]
    N --> O
    N --> P["Báo lý do cho người bị xử lý<br/>khi phù hợp"]
    P --> Q{"Khiếu nại qua email?"}
    Q -- "Không" --> R(["Kết thúc"])
    Q -- "Có" --> S{"Xem lại: quyết định sai?"}
    S -- "Đúng là sai" --> T(["Khôi phục nội dung hoặc mở khóa"])
    S -- "Không sai" --> U(["Giữ quyết định"])
```

Chặn không nằm trong luồng này: người dùng chặn được bất cứ lúc nào và có hiệu lực ngay (mục 2, mục 6).

## 1. Vai trò

- **Người báo cáo:** mọi người dùng đã đăng nhập.
- **Người bị báo cáo:** tác giả nội dung hoặc chủ tài khoản. PT, Admin, người nổi tiếng và người mua gói không có ngoại lệ.
- **Người xử lý:** chỉ Admin. PT không được xử lý, kể cả báo cáo về học viên của mình.

## 2. Chặn và báo cáo

| | Chặn | Báo cáo |
| --- | --- | --- |
| Mục đích | Người dùng tự bảo vệ | Đề nghị Admin xử lý vi phạm |
| Hiệu lực | Ngay | Sau khi Admin quyết định |

Hai thao tác độc lập. Sau khi báo cáo xong, app gợi ý chặn.

## 3. Đối tượng và lý do

| | Báo cáo bài viết | Báo cáo người dùng |
| --- | --- | --- |
| Xét cái gì | Một nội dung cụ thể | Hành vi: quấy rối, giả mạo, lừa đảo, PT giả chứng chỉ |
| Mô tả | Không bắt buộc | Bắt buộc |
| Biện pháp | Ẩn, yêu cầu sửa, xóa | Cảnh cáo, hạn chế tính năng, khóa tạm, khóa hẳn |

Vi phạm nặng hoặc lặp lại ở nội dung thì Admin xử lý cả tài khoản.

### Cây trường hợp báo cáo

Người dùng chọn **nhóm** rồi chọn **trường hợp** (bỏ qua được). "Bài" là chỉ dùng khi báo cáo bài viết, "Người" là chỉ
dùng khi báo cáo người dùng, không ghi gì là cả hai. ★ là đánh dấu nghiêm trọng, xếp đầu hàng chờ.

| Nhóm | Mã `ly_do` | Trường hợp |
| --- | --- | --- |
| An toàn trẻ em ★ | `an_toan_tre_em` | Xâm hại, bóc lột tình dục trẻ em (kể cả AI tạo); dụ dỗ, tống tiền tình dục; lôi kéo gặp riêng, xin ảnh hoặc thông tin; đăng thông tin, ảnh riêng tư của trẻ em; người dùng dưới 13 tuổi (Người) |
| Tình dục, khỏa thân ★ | `tinh_duc` | Khiêu dâm, phô bày bộ phận sinh dục; ảnh thân mật bị phát tán; ảnh cắt ghép, deepfake; mại dâm, chào mời |
| Quấy rối, thù ghét | `quay_roi` | Xúc phạm, bắt nạt, chê bai ngoại hình; theo dõi, đeo bám (Người); đe dọa bạo lực; quấy rối tình dục; kỳ thị |
| Bạo lực, nguy hiểm ★ | `nguy_hiem` | Cổ súy bạo lực; máu me (Bài); thử thách nguy hiểm; tự hại, rối loạn ăn uống; nguy cơ tự tử |
| Sức khỏe sai lệch, chất cấm ★ | `suc_khoe_sai_lech` | Tuyên bố chữa bệnh, kết quả phi thực tế; bán chất cấm, thuốc kê đơn; hướng dẫn nguy hiểm; hàng bị kiểm soát khác |
| Lừa đảo, giả mạo, spam | `lua_dao` | Mạo danh; giả PT, giả chứng chỉ (Người); gian lận giao dịch, xin mật khẩu hoặc OTP; spam; tương tác ảo, bot |
| Quyền riêng tư | `rieng_tu` | Công khai số điện thoại, địa chỉ; đăng ảnh, tin nhắn, hồ sơ sức khỏe người khác; quay lén |
| Bản quyền, thương hiệu (Bài) | `ban_quyen` | Sao chép bài, ảnh, video, nhạc; sao chép giáo án, lộ trình; dùng trái phép nhãn hiệu |
| Quan hệ PT – học viên (Người) | `quan_he_pt` | PT khai sai năng lực; lạm dụng dữ liệu học viên; ép buộc, lợi dụng; lịch giả, xác nhận buổi chưa diễn ra; ép tập nguy hiểm, kê đơn |
| Lý do khác | `khac` | |

Nhóm "Quan hệ PT – học viên" chỉ hiện khi hai người có quan hệ đó. Vi phạm hệ thống và lách luật (mã độc, né khóa, trả đũa
người báo cáo) do Admin tự xử lý, người dùng muốn báo thì chọn "Lý do khác". Trường hợp con lưu ở dòng đầu của `mo_ta`
("Trường hợp: …"). Các mã cũ `spam`, `gia_mao`, `noi_dung_xau` chỉ còn cho dữ liệu đã lưu và app bản cũ.

## 4. Luồng xử lý

1. Người dùng bấm ⋯ → **Báo cáo**, chọn lý do, mô tả rồi gửi.
2. Báo cáo vào hàng chờ, loại nghiêm trọng lên đầu. Người gửi thấy **mã báo cáo** để dùng khi hỏi hoặc khiếu nại.
3. Admin xem và quyết định trong **3 ngày lịch** kể từ khi tiếp nhận; trường hợp khẩn cấp làm trước.
4. Có vi phạm thì áp biện pháp, không thì bỏ qua. Trong lúc xét, nội dung bị nghi ngờ có thể bị giữ lại, ẩn hoặc hạn chế
   phân phối.
5. Người báo cáo nhận thông báo ngắn "đã xử lý", không nêu biện pháp.
6. Người bị xử lý được biết lý do khi phù hợp, miễn không ảnh hưởng điều tra hay an toàn.

Trạng thái: `moi` → `dang_xu_ly` → `da_giai_quyet` hoặc `bo_qua`.

## 5. Quy tắc

- Nội dung bị báo cáo chỉ ẩn với **người báo cáo**; người khác vẫn thấy cho tới khi Admin quyết định.
- Một người không tạo được hai báo cáo đang mở cho cùng một đối tượng.
- Không tự báo cáo tài khoản, bài viết hay bình luận của chính mình.
- Không tự khóa tài khoản chỉ vì số lượng báo cáo.
- Không tiết lộ người báo cáo.
- Cố ý báo cáo sai, hoặc dùng báo cáo để quấy rối, cũng là vi phạm.
- Trường hợp nghiêm trọng được xử lý ngay, không cần cảnh cáo trước.
- Liên quan an toàn trẻ em: gỡ nội dung, hạn chế hoặc cấm tài khoản, lưu thông tin tối thiểu theo luật và báo cơ quan chức năng khi
  luật yêu cầu.
- Khiếu nại quyết định gửi qua email studiogymbase@gmail.com, kèm mã báo cáo hoặc nội dung liên quan và giải thích.
- Người bị quấy rối được yêu cầu quản trị viên hỗ trợ hạn chế liên hệ.
- Ngoài nút báo cáo, người dùng gửi được email; an toàn trẻ em ghi tiêu đề "GymBase Child Safety Report". Không yêu cầu gửi lại
  hình ảnh bất hợp pháp, chỉ cần đường dẫn hoặc mã nội dung.
- Người xử lý chỉ xem nội dung riêng tư (tin nhắn) khi cần thiết và có căn cứ.

## 6. Chặn ảnh hưởng gì

Chặn hủy kết bạn, xóa theo dõi hai chiều, chấm dứt các lộ trình đang chạy giữa hai bên, rời nhóm chat của lộ trình và đóng cuộc
gọi đang có.

## 7. Khóa tài khoản ảnh hưởng gì

| Trường hợp | Lộ trình |
| --- | --- |
| Khóa tạm PT | Tạm dừng; học viên được báo "PT tạm thời không hoạt động" và được tự rời |
| Khóa hẳn PT | Chấm dứt; báo học viên; giữ lại lịch sử tập |
| Khóa học viên | Báo PT; học viên không tính là đang hoạt động trong lộ trình |

Thông báo cho bên còn lại **không nêu lý do khóa**, để bảo vệ người báo cáo.

## 8. Tình huống xử lý

| Tình huống | Quy tắc |
| --- | --- |
| Tác giả sửa hoặc xóa nội dung trước khi Admin xem | Lưu **bản chụp** nội dung tại lúc bị báo cáo; Admin xét trên bản chụp |
| Nhiều người báo cáo cùng một đối tượng | Gom thành một mục, xử lý một lần, báo cho mọi người gửi |
| Khiếu nại được chấp nhận | Khôi phục nội dung hoặc mở khóa; người xem lại khác người đã quyết định, nếu đủ người |
| Hạn xử lý khiếu nại | Mục tiêu nội bộ 7 ngày lịch; chính sách không hứa với người dùng |
| Báo cáo về một Admin | Admin khác xử lý; không ai tự xử báo cáo về mình |
| Lịch sử xử lý | Ghi người quyết định, thời điểm, lý do và biện pháp |
| Vi phạm lặp lại | Admin xem được lịch sử vi phạm của tài khoản; chưa đặt ngưỡng tự động |

"Hạn chế tính năng" gồm ba mức áp riêng: cấm đăng bài, cấm bình luận, cấm nhắn tin.

Đợt làm đầu tiên bắt buộc có việc lưu bản chụp nội dung; các dòng còn lại làm sau được.

## 9. Cam kết liên quan trong điều khoản

- Phải chấp nhận Điều khoản và Tiêu chuẩn cộng đồng **trước khi đăng nội dung** hoặc dùng chức năng tương tác.
- Người dùng từ đủ 13 tuổi. Chính sách nói rõ chưa có công cụ xác minh tuổi.
- Báo cáo PT, học viên và khiếu nại buổi tập đi qua "chức năng hỗ trợ" trong app (Điều khoản §3).
- Thanh toán huấn luyện diễn ra ngoài GymBase, GymBase không thu hộ. Khóa PT không kéo theo nghĩa vụ hoàn phí trong app.
- Khóa hoặc vô hiệu hóa không thay cho xóa tài khoản.

## 10. Khoảng cách với code (28/12/2026)

Đã làm: báo cáo bài viết (bảng tin, trình xem ảnh ở màn chi tiết), bình luận (nút ⋯ ở bình luận của người khác) và người dùng (hồ sơ) theo cây trên, hiện mã báo cáo, gợi ý
chặn; Admin ẩn được bài viết, bình luận và có nhật ký xử lý. Mỗi báo cáo lưu bản chụp nội dung lúc gửi (`ban_chup`) và
biện pháp đã áp (`bien_phap`); màn Admin hiện bản chụp khi nội dung đã đổi.

Còn thiếu:

- Chưa có nút báo cáo tin nhắn; chưa có chức năng hỗ trợ.
- Bản chụp mới giữ chữ và mã tệp: tệp bị xóa khỏi kho thì không xem lại được; báo cáo tài khoản chỉ chụp phần giới thiệu,
  chưa chụp tên và ảnh đại diện.
- Backend đã từ chối đối tượng không tồn tại và tự báo cáo, nhưng chưa kiểm người báo cáo có xem được tin nhắn hay tệp đó.
- Bài và bình luận đã báo cáo ẩn với người báo cáo ở server (bảng tin, hồ sơ, bình luận); mở thẳng một bài theo id vẫn xem được.
- Quan hệ PT – học viên đang suy từ quan hệ bạn bè (`TODO(BAO_CAO)`).
- Chưa thông báo cho người báo cáo, chưa đánh dấu báo cáo quá hạn, chưa gom báo cáo cùng đối tượng.
- Chưa có biện pháp theo tính năng; khóa tài khoản chưa phân biệt tạm với hẳn, chưa đụng tới lộ trình.
- `tai_khoan.ngay_dong_y_dieu_khoan` ghi lúc đăng ký và lúc tạo tài khoản bằng Google. Tài khoản cũ và tài khoản Admin tạo vẫn để trống, chưa hỏi đồng ý lại.
- Link pháp lý mặc định trong app còn là trang giữ chỗ, cần đặt biến môi trường `EXPO_PUBLIC_*_URL`.

## 11. Chưa chốt

- Khóa tạm kéo dài bao lâu, hết hạn có tự mở không.
- Báo cáo được lưu bao lâu. Chính sách chỉ nói "yêu cầu hỗ trợ" lưu không thời hạn, không rõ có gồm báo cáo không.
- Điều khoản còn nhắc xác nhận và khiếu nại buổi tập, trong khi [phạm vi nghiệp vụ](README.md) ghi đã bỏ buổi PT từ
  27/11/2026. Cần đối lại hai bên.
- Báo cáo tin nhắn làm cùng đợt đầu hay sau.

## Phụ lục: chức năng đã code (26/12 đến 28/12/2026)

Trên nhánh `quantv_bao-cao-and-more`. Bấm vào từng dòng để mở.

<details>
<summary><b>A. Báo cáo trên app mobile</b></summary>

- Báo cáo **bài viết**: từ bảng tin và trình xem ảnh ở màn chi tiết.
- Báo cáo **bình luận**: nút ⋯ ở bình luận của người khác.
- Báo cáo **người dùng**: từ màn hồ sơ, bắt buộc mô tả.
- Lý do chọn theo hai cấp (nhóm rồi trường hợp, xem mục 3); gửi xong hiện mã báo cáo và gợi ý chặn.
- Sheet báo cáo theo giao diện sáng và tối, có nút quay lại, vùng bấm lớn hơn.

</details>

<details>
<summary><b>B. Xử lý báo cáo ở backend</b></summary>

- Nhận các mã lý do mới, đánh dấu báo cáo nghiêm trọng.
- Lưu bản chụp nội dung lúc bị báo cáo (`ban_chup`) và biện pháp đã áp (`bien_phap`).
- Từ chối báo cáo nội dung không tồn tại hoặc của chính mình.
- Ẩn bài và bình luận đã báo cáo với người báo cáo (bảng tin, hồ sơ, bình luận).
- Hai migration: `ThemLyDoBaoCao`, `ThemBanChupVaBienPhap`.

</details>

<details>
<summary><b>C. Màn Admin</b></summary>

- Hiện bản chụp khi nội dung đã đổi, và biện pháp đã áp.
- Báo cáo bình luận có đường dẫn sang các bình luận cùng bài.
- Báo cáo người dùng ghi rõ đoạn chữ hiện ra là phần giới thiệu trên hồ sơ.
- Ẩn nội dung, khóa người vi phạm, giải quyết và bỏ qua là chức năng đã có từ trước, dùng chung cho các loại báo cáo mới.

</details>

<details>
<summary><b>D. Đồng ý điều khoản</b></summary>

- Ghi `ngay_dong_y_dieu_khoan` khi đăng ký bằng mật khẩu và khi tạo tài khoản bằng Google.
- Thêm dòng đồng ý điều khoản ở màn đăng nhập, cạnh nút Google.

</details>

<details>
<summary><b>E. Dọn giao diện mobile (không thuộc nghiệp vụ báo cáo)</b></summary>

- Chuyển giao diện từ `StyleSheet` sang `className` của NativeWind.
- Gom màu của mobile về `apps/mobile/src/shared/theme/palette.json`, bỏ `tokens.ts`.
- Sửa các chỗ sai màu ở chế độ tối.

</details>

<details>
<summary><b>F. Kiểm tra</b></summary>

- Test tự động của backend, web và mobile đã qua.
- **Chưa thử** trên MySQL thật và trên điện thoại; cần áp hai migration và khởi động lại API.

</details>
