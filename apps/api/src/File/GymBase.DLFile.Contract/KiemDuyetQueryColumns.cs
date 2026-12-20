using GymBase.Base.Paging;
using GymBase.Entities.Biz;

namespace GymBase.DLFile.Contract;

public static class KiemDuyetQueryColumns
{
    public static QueryColumns<kiem_duyet_job> JobAllowed { get; } = new QueryColumns<kiem_duyet_job>()
        .Add(e => e.trang_thai)
        .Add(e => e.ngay_tao)
        .Add(e => e.thoi_diem_chay_tiep);

    public static QueryColumns<ket_qua_kiem_duyet> KetQuaAllowed { get; } = new QueryColumns<ket_qua_kiem_duyet>()
        .Add(e => e.quyet_dinh)
        .Add(e => e.diem_toi_da)
        .Add(e => e.ngay_duyet);

    public static QueryColumns<khieu_nai_kiem_duyet> KhieuNaiAllowed { get; } = new QueryColumns<khieu_nai_kiem_duyet>()
        .Add(e => e.trang_thai)
        .Add(e => e.ngay_tao);
}
