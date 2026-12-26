namespace GymBase.BLBiz;

/// <summary>
/// Mã lỗi chi tiết của nhóm Biz. Giữ mã HTTP của mã chung tương ứng trong <c>GymBase.Base.Exceptions.ErrorCodes</c>.
/// Thêm mã mới thì thêm cả vào bảng mục 4.2 trong docs/api/quy-uoc-response.md.
/// </summary>
public static class BizErrorCodes
{
    /// <summary>403: PT chưa được xác minh (hoặc tài khoản bị khóa) nên chưa được nhận hay quản lý học viên.</summary>
    public const string PtNotVerified = "PT_NOT_VERIFIED";

    /// <summary>403: chức năng cần hồ sơ (nhóm người dùng) mà tài khoản chưa có; app dẫn người dùng tới bước thiết lập hồ sơ.</summary>
    public const string ProfileRequired = "PROFILE_REQUIRED";

    /// <summary>404: tài khoản chưa thiết lập hồ sơ.</summary>
    public const string ProfileNotFound = "PROFILE_NOT_FOUND";

    /// <summary>400: mã danh mục không tồn tại hoặc đã bị ẩn.</summary>
    public const string CategoryInvalid = "CATEGORY_INVALID";

    /// <summary>422: mời người chưa phải bạn bè đã chấp nhận kết bạn vào lộ trình.</summary>
    public const string RoadmapNotFriend = "ROADMAP_NOT_FRIEND";

    /// <summary>422: gói của tài khoản không cho tạo thêm lộ trình.</summary>
    public const string RoadmapQuotaExceeded = "ROADMAP_QUOTA_EXCEEDED";

    /// <summary>422: lộ trình đã đóng nên không làm được thao tác này nữa.</summary>
    public const string RoadmapClosed = "ROADMAP_CLOSED";

    /// <summary>422: học viên đã đang tham gia một lộ trình khác còn hoạt động nên không tạo hay chấp nhận thêm được.</summary>
    public const string RoadmapAlreadyActive = "ROADMAP_ALREADY_ACTIVE";

    /// <summary>422: sửa lộ trình mà gửi ngày bắt đầu, số tuần, loại hoặc học viên.</summary>
    public const string RoadmapFieldLocked = "ROADMAP_FIELD_LOCKED";

    /// <summary>422: dời buổi tập sang ngày không hợp lệ (hôm nay, quá khứ, ngoài lộ trình, ngày cuối) hoặc buổi đang ở ngày không dời được.</summary>
    public const string ScheduleDateInvalid = "SCHEDULE_DATE_INVALID";

    /// <summary>422: dời buổi tập vào ngày lộ trình đó đã có một buổi tập khác.</summary>
    public const string ScheduleDayTaken = "SCHEDULE_DAY_TAKEN";

    /// <summary>422: gửi check-in lần đầu khi chưa tới hoặc đã qua khung.</summary>
    public const string CheckInOutOfWindow = "CHECK_IN_OUT_OF_WINDOW";

    /// <summary>422: sửa check-in đã được duyệt.</summary>
    public const string CheckInApproved = "CHECK_IN_APPROVED";

    /// <summary>422: đánh giá bản check-in mà học viên vừa sửa (lệch số phiên bản).</summary>
    public const string CheckInChanged = "CHECK_IN_CHANGED";

    /// <summary>422: đánh giá check-in đã được đánh giá rồi.</summary>
    public const string CheckInReviewed = "CHECK_IN_REVIEWED";

    /// <summary>400: vai trò sử dụng không hợp lệ, hoặc gửi thông tin PT khi không phải PT.</summary>
    public const string RoleInvalid = "ROLE_INVALID";

    /// <summary>403: không thể tương tác do một trong hai tài khoản đã chặn bên kia.</summary>
    public const string UserBlocked = "USER_BLOCKED";

    /// <summary>422: người nhận đang tắt nhận lời mời kết bạn hoặc cho phép theo dõi.</summary>
    public const string ConnectionNotAllowed = "CONNECTION_NOT_ALLOWED";

    /// <summary>422: trạng thái lời mời kết bạn không hợp lệ cho thao tác này.</summary>
    public const string InvalidFriendRequestState = "INVALID_FRIEND_REQUEST_STATE";

    /// <summary>409: hai tài khoản đã là bạn bè hoặc đang có lời mời kết bạn chờ phản hồi.</summary>
    public const string FriendRequestConflict = "FRIEND_REQUEST_CONFLICT";

    /// <summary>422: chỉ được gửi một tin nhắn văn bản vào tin nhắn chờ trước khi được chấp nhận.</summary>
    public const string MessageRequestLimitReached = "MESSAGE_REQUEST_LIMIT_REACHED";

    /// <summary>429: gửi tin quá nhanh, vượt giới hạn số tin trong một cửa sổ thời gian theo tài khoản.</summary>
    public const string MessageRateLimited = "MESSAGE_RATE_LIMITED";

    /// <summary>422: không được gửi ảnh, video hoặc tệp đính kèm khi hội thoại chưa được chấp nhận.</summary>
    public const string MessageMediaNotAllowed = "MESSAGE_MEDIA_NOT_ALLOWED";

    /// <summary>422: hội thoại đang ở trạng thái chờ hoặc đã bị từ chối.</summary>
    public const string MessageRequestInvalidState = "MESSAGE_REQUEST_INVALID_STATE";

    /// <summary>422: Nhóm chat của lộ trình đã đóng nên chỉ còn để đọc, không gửi hay thu hồi tin được nữa.</summary>
    public const string GroupChatReadOnly = "GROUP_CHAT_READ_ONLY";

    /// <summary>409: tên người dùng (@username) đã được tài khoản khác sử dụng.</summary>
    public const string UsernameExists = "USERNAME_EXISTS";

    /// <summary>422: học viên không đủ điều kiện tham gia lộ trình (chưa kết bạn hoặc không có vai trò học viên).</summary>
    public const string StudentNotEligible = "STUDENT_NOT_ELIGIBLE";

    /// <summary>422: trạng thái thành viên lộ trình không hợp lệ cho thao tác này.</summary>
    public const string RoadmapMemberInvalidState = "ROADMAP_MEMBER_INVALID_STATE";

    /// <summary>409: người dùng (người nhận hoặc chính mình) đang ở trong cuộc gọi khác.</summary>
    public const string CallBusy = "CALL_BUSY";

    /// <summary>409: cuộc gọi đã được xử lý theo hướng khác (máy khác đã nghe, bên kia đã hủy hoặc đã hết hạn đổ chuông).</summary>
    public const string CallStateConflict = "CALL_STATE_CONFLICT";

    /// <summary>422: chưa gọi được (chưa trò chuyện bình thường, hoặc không phải chat 1-1), hoặc thao tác không dành cho vai trò này.</summary>
    public const string CallNotAllowed = "CALL_NOT_ALLOWED";

    /// <summary>429: bắt đầu gọi quá nhiều lần trong một cửa sổ thời gian theo tài khoản.</summary>
    public const string CallRateLimited = "CALL_RATE_LIMITED";

    /// <summary>409: cuộc gọi nhóm đã đủ số người tối đa (video 8, thoại theo cấu hình).</summary>
    public const string CallFull = "CALL_FULL";

    /// <summary>422: trạng thái xác minh PT không cho thao tác này, hoặc Admin khác vừa xử lý trước.</summary>
    public const string PtVerificationStateChanged = "PT_VERIFICATION_STATE_CHANGED";
}
