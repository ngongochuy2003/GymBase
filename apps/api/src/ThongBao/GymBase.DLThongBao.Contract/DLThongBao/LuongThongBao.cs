namespace GymBase.DLThongBao.Contract;

/// <summary>Luồng xử lý của worker đẩy thông báo; hai luồng chạy độc lập để chat dồn không làm trễ nhắc lịch.</summary>
public enum LuongThongBao
{
    /// <summary>Chỉ loại <c>tin_nhan</c>.</summary>
    Chat,

    /// <summary>Mọi loại còn lại (nhắc lịch...).</summary>
    Khac,
}
