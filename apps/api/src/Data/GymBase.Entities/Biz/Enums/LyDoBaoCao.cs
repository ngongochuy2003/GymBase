namespace GymBase.Entities.Biz.Enums;

/// <summary>Lý do báo cáo vi phạm.</summary>
/// <remarks>Tên thành viên trùng giá trị lưu trong DB (snake_case), lưu dạng chuỗi bằng <c>HasConversion&lt;string&gt;()</c>.</remarks>
public enum LyDoBaoCao
{
    // spam, gia_mao, noi_dung_xau: app cũ và báo cáo đã lưu còn dùng; app mới gửi các nhóm bên dưới.
    spam,
    gia_mao,
    quay_roi,
    noi_dung_xau,
    khac,
    an_toan_tre_em,
    tinh_duc,
    nguy_hiem,
    suc_khoe_sai_lech,
    lua_dao,
    rieng_tu,
    ban_quyen,
    quan_he_pt,
}
