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
}
