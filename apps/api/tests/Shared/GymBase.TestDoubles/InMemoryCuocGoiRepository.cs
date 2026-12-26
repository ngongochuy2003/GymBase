using GymBase.Base.Exceptions;
using GymBase.DLBiz.Contract.DLCuocGoi;
using GymBase.Entities.Biz;
using GymBase.Entities.Biz.Enums;

namespace GymBase.TestDoubles;

/// <summary>Bảng thành viên cuộc gọi trong bộ nhớ, dùng chung giữa các repository của test.</summary>
public sealed class InMemoryCuocGoiThanhVienStore
{
    public readonly object Khoa = new();
    private readonly List<cuoc_goi_thanh_vien> _rows = [];

    public void Add(cuoc_goi_thanh_vien tv)
    {
        lock (Khoa)
        {
            if (_rows.Any(r => r.cuoc_goi_id == tv.cuoc_goi_id && r.tai_khoan_id == tv.tai_khoan_id))
            {
                throw new ConflictException();
            }

            _rows.Add(Sao(tv));
        }
    }

    public IReadOnlyList<cuoc_goi_thanh_vien> GetByCuocGoi(Guid cuocGoiId)
    {
        lock (Khoa)
        {
            return _rows.Where(r => r.cuoc_goi_id == cuocGoiId).Select(Sao).ToList();
        }
    }

    public IReadOnlyList<cuoc_goi_thanh_vien> GetByTaiKhoan(Guid taiKhoanId)
    {
        lock (Khoa)
        {
            return _rows.Where(r => r.tai_khoan_id == taiKhoanId).Select(Sao).ToList();
        }
    }

    /// <summary>Giống unique index <c>tai_khoan_dang_noi</c>: một tài khoản chỉ có một dòng da_vao.</summary>
    public bool Vao(Guid cuocGoiId, Guid taiKhoanId, Guid? thietBiId, DateTime now)
    {
        lock (Khoa)
        {
            var dong = _rows.FirstOrDefault(r => r.cuoc_goi_id == cuocGoiId && r.tai_khoan_id == taiKhoanId
                && r.trang_thai == TrangThaiThanhVienCuocGoi.dang_do_chuong);
            if (dong is null)
            {
                return false;
            }

            if (_rows.Any(r => r.tai_khoan_id == taiKhoanId && r.trang_thai == TrangThaiThanhVienCuocGoi.da_vao))
            {
                throw new ConflictException();
            }

            dong.trang_thai = TrangThaiThanhVienCuocGoi.da_vao;
            dong.thiet_bi_id = thietBiId;
            dong.ngay_vao = now;
            return true;
        }
    }

    public void AddNhieu(IEnumerable<cuoc_goi_thanh_vien> thanhViens)
    {
        lock (Khoa)
        {
            var moi = thanhViens.ToList();
            if (moi.Any(tv => _rows.Any(r => r.cuoc_goi_id == tv.cuoc_goi_id && r.tai_khoan_id == tv.tai_khoan_id)))
            {
                throw new ConflictException();
            }

            foreach (var tv in moi)
            {
                _rows.Add(Sao(tv));
            }
        }
    }

    /// <summary>Giống <c>DLThamGiaAsync</c>: đặt da_vao cho dòng có sẵn hoặc thêm dòng mới; unique index tai_khoan_dang_noi.</summary>
    public void ThamGia(Guid cuocGoiId, Guid taiKhoanId, Guid? thietBiId, DateTime now)
    {
        lock (Khoa)
        {
            var dong = _rows.FirstOrDefault(r => r.cuoc_goi_id == cuocGoiId && r.tai_khoan_id == taiKhoanId);
            if (dong is not { trang_thai: TrangThaiThanhVienCuocGoi.da_vao }
                && _rows.Any(r => r.tai_khoan_id == taiKhoanId && r.trang_thai == TrangThaiThanhVienCuocGoi.da_vao))
            {
                throw new ConflictException();
            }

            if (dong is null)
            {
                dong = new cuoc_goi_thanh_vien { cuoc_goi_id = cuocGoiId, tai_khoan_id = taiKhoanId };
                _rows.Add(dong);
            }

            dong.trang_thai = TrangThaiThanhVienCuocGoi.da_vao;
            dong.thiet_bi_id = thietBiId;
            dong.ngay_vao = now;
            dong.ngay_roi = null;
            dong.mat_ket_noi_luc = null;
        }
    }

    public bool Chuyen(
        Guid cuocGoiId,
        Guid taiKhoanId,
        Func<TrangThaiThanhVienCuocGoi, bool> tu,
        TrangThaiThanhVienCuocGoi den,
        DateTime now)
    {
        lock (Khoa)
        {
            var dong = _rows.FirstOrDefault(r => r.cuoc_goi_id == cuocGoiId && r.tai_khoan_id == taiKhoanId && tu(r.trang_thai));
            if (dong is null)
            {
                return false;
            }

            dong.trang_thai = den;
            dong.ngay_roi = now;
            return true;
        }
    }

    public void DungChuong(Guid cuocGoiId)
    {
        lock (Khoa)
        {
            foreach (var r in _rows.Where(r => r.cuoc_goi_id == cuocGoiId && r.trang_thai == TrangThaiThanhVienCuocGoi.dang_do_chuong))
            {
                r.trang_thai = TrangThaiThanhVienCuocGoi.nho;
            }
        }
    }

    public IReadOnlyList<cuoc_goi_thanh_vien> GetDaVao()
    {
        lock (Khoa)
        {
            return _rows.Where(r => r.trang_thai == TrangThaiThanhVienCuocGoi.da_vao).Select(Sao).ToList();
        }
    }

    public void KetThuc(Guid cuocGoiId, TrangThaiThanhVienCuocGoi trangThaiNguoiChuaVao, DateTime now)
    {
        lock (Khoa)
        {
            foreach (var r in _rows.Where(r => r.cuoc_goi_id == cuocGoiId))
            {
                if (r.trang_thai == TrangThaiThanhVienCuocGoi.da_vao)
                {
                    r.trang_thai = TrangThaiThanhVienCuocGoi.da_roi;
                    r.ngay_roi = now;
                }
                else if (r.trang_thai == TrangThaiThanhVienCuocGoi.dang_do_chuong)
                {
                    r.trang_thai = trangThaiNguoiChuaVao;
                    r.ngay_roi = now;
                }
            }
        }
    }

    public bool DatMatKetNoi(Guid cuocGoiId, Guid taiKhoanId, DateTime luc)
    {
        lock (Khoa)
        {
            var dong = _rows.FirstOrDefault(r => r.cuoc_goi_id == cuocGoiId && r.tai_khoan_id == taiKhoanId
                && r.trang_thai == TrangThaiThanhVienCuocGoi.da_vao && r.mat_ket_noi_luc is null);
            if (dong is null)
            {
                return false;
            }

            dong.mat_ket_noi_luc = luc;
            return true;
        }
    }

    public bool XoaMatKetNoi(Guid cuocGoiId, Guid taiKhoanId)
    {
        lock (Khoa)
        {
            var dong = _rows.FirstOrDefault(r => r.cuoc_goi_id == cuocGoiId && r.tai_khoan_id == taiKhoanId
                && r.mat_ket_noi_luc is not null);
            if (dong is null)
            {
                return false;
            }

            dong.mat_ket_noi_luc = null;
            return true;
        }
    }

    public IReadOnlyList<cuoc_goi_thanh_vien> GetDaVaoMatKetNoi()
    {
        lock (Khoa)
        {
            return _rows
                .Where(r => r.trang_thai == TrangThaiThanhVienCuocGoi.da_vao && r.mat_ket_noi_luc is not null)
                .OrderBy(r => r.mat_ket_noi_luc)
                .Select(Sao)
                .ToList();
        }
    }

    private static cuoc_goi_thanh_vien Sao(cuoc_goi_thanh_vien r) => new()
    {
        cuoc_goi_id = r.cuoc_goi_id,
        tai_khoan_id = r.tai_khoan_id,
        trang_thai = r.trang_thai,
        thiet_bi_id = r.thiet_bi_id,
        ngay_vao = r.ngay_vao,
        ngay_roi = r.ngay_roi,
        mat_ket_noi_luc = r.mat_ket_noi_luc,
    };
}

public sealed class InMemoryCuocGoiRepository(
    InMemoryStore<cuoc_goi> store,
    InMemoryCuocGoiThanhVienStore thanhVienStore)
    : InMemoryBaseRepository<cuoc_goi>(store), ICuocGoiRepository
{
    private static readonly object CapNhat = new();

    /// <summary>Giống unique index của MySQL: một cuộc gọi sống mỗi hội thoại; trùng (người gọi, mã client).</summary>
    public override Task DLInsertAsync(cuoc_goi entity, CancellationToken cancellationToken)
    {
        lock (CapNhat)
        {
            if (Store.All().Any(c =>
                    (c.nguoi_goi_id == entity.nguoi_goi_id && c.ma_client == entity.ma_client)
                    || (entity.trang_thai != TrangThaiCuocGoi.ket_thuc
                        && c.cuoc_tro_chuyen_id == entity.cuoc_tro_chuyen_id
                        && c.trang_thai != TrangThaiCuocGoi.ket_thuc)))
            {
                throw new ConflictException();
            }

            return base.DLInsertAsync(entity, cancellationToken);
        }
    }

    public Task<cuoc_goi?> DLFindSongAsync(Guid cuocTroChuyenId, CancellationToken cancellationToken) =>
        Task.FromResult(Store.All().FirstOrDefault(
            c => c.cuoc_tro_chuyen_id == cuocTroChuyenId && c.trang_thai != TrangThaiCuocGoi.ket_thuc));

    public Task<cuoc_goi?> DLFindByClientKeyAsync(Guid nguoiGoiId, Guid maClient, CancellationToken cancellationToken) =>
        Task.FromResult(Store.All().FirstOrDefault(c => c.nguoi_goi_id == nguoiGoiId && c.ma_client == maClient));

    public Task<bool> DLExistsDangBanAsync(Guid taiKhoanId, CancellationToken cancellationToken)
    {
        var song = Store.All()
            .Where(c => c.trang_thai != TrangThaiCuocGoi.ket_thuc)
            .Select(c => c.Id)
            .ToHashSet();
        var ban = thanhVienStore.GetByTaiKhoan(taiKhoanId).Any(tv =>
            song.Contains(tv.cuoc_goi_id)
            && tv.trang_thai is TrangThaiThanhVienCuocGoi.da_vao or TrangThaiThanhVienCuocGoi.dang_do_chuong);
        return Task.FromResult(ban);
    }

    public Task<int> DLCountBatDauTuAsync(Guid nguoiGoiId, DateTime tuNgay, CancellationToken cancellationToken) =>
        Task.FromResult(Store.All().Count(c => c.nguoi_goi_id == nguoiGoiId && c.ngay_tao >= tuNgay));

    public Task<IReadOnlyList<cuoc_goi>> DLGetQuaHanAsync(DateTime now, int limit, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<cuoc_goi>>(Store.All()
            .Where(c => c.trang_thai == TrangThaiCuocGoi.do_chuong && c.ngay_het_han <= now)
            .OrderBy(c => c.ngay_het_han)
            .Take(limit)
            .ToList());

    public Task<bool> DLChuyenDangGoiAsync(Guid id, DateTime now, CancellationToken cancellationToken)
    {
        lock (CapNhat)
        {
            var cg = Store.Find(id);
            if (cg is not { trang_thai: TrangThaiCuocGoi.do_chuong } || cg.ngay_het_han <= now)
            {
                return Task.FromResult(false);
            }

            cg.trang_thai = TrangThaiCuocGoi.dang_goi;
            cg.ngay_bat_dau = now;
            return Task.FromResult(Store.TryReplace(cg));
        }
    }

    public Task<bool> DLKetThucAsync(
        Guid id,
        TrangThaiCuocGoi tu,
        KetQuaCuocGoi ketQua,
        DateTime now,
        CancellationToken cancellationToken)
    {
        lock (CapNhat)
        {
            var cg = Store.Find(id);
            if (cg is null || cg.trang_thai != tu)
            {
                return Task.FromResult(false);
            }

            cg.trang_thai = TrangThaiCuocGoi.ket_thuc;
            cg.ket_qua = ketQua;
            cg.ngay_ket_thuc = now;
            return Task.FromResult(Store.TryReplace(cg));
        }
    }

    public Task DLThemThanhVienAsync(cuoc_goi_thanh_vien thanhVien, CancellationToken cancellationToken)
    {
        thanhVienStore.Add(thanhVien);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<cuoc_goi_thanh_vien>> DLGetThanhVienAsync(Guid cuocGoiId, CancellationToken cancellationToken) =>
        Task.FromResult(thanhVienStore.GetByCuocGoi(cuocGoiId));

    public Task<bool> DLVaoAsync(Guid cuocGoiId, Guid taiKhoanId, Guid? thietBiId, DateTime now, CancellationToken cancellationToken) =>
        Task.FromResult(thanhVienStore.Vao(cuocGoiId, taiKhoanId, thietBiId, now));

    public Task DLKetThucThanhVienAsync(
        Guid cuocGoiId,
        TrangThaiThanhVienCuocGoi trangThaiNguoiChuaVao,
        DateTime now,
        CancellationToken cancellationToken)
    {
        thanhVienStore.KetThuc(cuocGoiId, trangThaiNguoiChuaVao, now);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyList<cuoc_goi>> DLGetDangGoiAsync(int limit, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<cuoc_goi>>(Store.All()
            .Where(c => c.trang_thai == TrangThaiCuocGoi.dang_goi)
            .OrderBy(c => c.ngay_bat_dau)
            .Take(limit)
            .ToList());

    public Task<IReadOnlyList<cuoc_goi>> DLGetSongGiuaAsync(Guid taiKhoanA, Guid taiKhoanB, CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<cuoc_goi>>(Store.All().Where(c =>
            c.trang_thai != TrangThaiCuocGoi.ket_thuc
            && thanhVienStore.GetByCuocGoi(c.Id).Any(tv => tv.tai_khoan_id == taiKhoanA)
            && thanhVienStore.GetByCuocGoi(c.Id).Any(tv => tv.tai_khoan_id == taiKhoanB)).ToList());

    public Task DLThemNhieuThanhVienAsync(IReadOnlyCollection<cuoc_goi_thanh_vien> thanhViens, CancellationToken cancellationToken)
    {
        thanhVienStore.AddNhieu(thanhViens);
        return Task.CompletedTask;
    }

    public Task DLThamGiaAsync(Guid cuocGoiId, Guid taiKhoanId, Guid? thietBiId, DateTime now, CancellationToken cancellationToken)
    {
        thanhVienStore.ThamGia(cuocGoiId, taiKhoanId, thietBiId, now);
        return Task.CompletedTask;
    }

    public Task<bool> DLRoiAsync(Guid cuocGoiId, Guid taiKhoanId, DateTime now, CancellationToken cancellationToken) =>
        Task.FromResult(thanhVienStore.Chuyen(
            cuocGoiId,
            taiKhoanId,
            t => t is TrangThaiThanhVienCuocGoi.da_vao or TrangThaiThanhVienCuocGoi.dang_do_chuong,
            TrangThaiThanhVienCuocGoi.da_roi,
            now));

    public Task<bool> DLChuyenThanhVienAsync(
        Guid cuocGoiId,
        Guid taiKhoanId,
        TrangThaiThanhVienCuocGoi tu,
        TrangThaiThanhVienCuocGoi den,
        DateTime now,
        CancellationToken cancellationToken) =>
        Task.FromResult(thanhVienStore.Chuyen(cuocGoiId, taiKhoanId, t => t == tu, den, now));

    public Task DLDungChuongAsync(Guid cuocGoiId, CancellationToken cancellationToken)
    {
        thanhVienStore.DungChuong(cuocGoiId);
        return Task.CompletedTask;
    }

    public Task<IReadOnlyCollection<Guid>> DLGetDangNoiAsync(IReadOnlyCollection<Guid> taiKhoanIds, CancellationToken cancellationToken)
    {
        var song = Store.All().Where(c => c.trang_thai != TrangThaiCuocGoi.ket_thuc).Select(c => c.Id).ToHashSet();
        return Task.FromResult<IReadOnlyCollection<Guid>>(thanhVienStore.GetDaVao()
            .Where(tv => song.Contains(tv.cuoc_goi_id) && taiKhoanIds.Contains(tv.tai_khoan_id))
            .Select(tv => tv.tai_khoan_id)
            .Distinct()
            .ToList());
    }

    public Task<bool> DLSetMatKetNoiAsync(Guid cuocGoiId, Guid taiKhoanId, DateTime luc, CancellationToken cancellationToken) =>
        Task.FromResult(Store.Find(cuocGoiId) is { trang_thai: TrangThaiCuocGoi.dang_goi }
            && thanhVienStore.DatMatKetNoi(cuocGoiId, taiKhoanId, luc));

    public Task<bool> DLClearMatKetNoiAsync(Guid cuocGoiId, Guid taiKhoanId, CancellationToken cancellationToken) =>
        Task.FromResult(thanhVienStore.XoaMatKetNoi(cuocGoiId, taiKhoanId));

    public Task<IReadOnlyList<cuoc_goi_thanh_vien>> DLGetMatKetNoiQuaHanAsync(
        DateTime truocLuc,
        int limit,
        CancellationToken cancellationToken) =>
        Task.FromResult<IReadOnlyList<cuoc_goi_thanh_vien>>(thanhVienStore.GetDaVaoMatKetNoi()
            .Where(tv => tv.mat_ket_noi_luc <= truocLuc && Store.Find(tv.cuoc_goi_id) is { trang_thai: TrangThaiCuocGoi.dang_goi })
            .Take(limit)
            .ToList());
}
