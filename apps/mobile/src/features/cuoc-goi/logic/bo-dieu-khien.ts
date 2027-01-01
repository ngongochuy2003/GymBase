import type {
  BatDauCuocGoiInput,
  CuocGoi,
  KetQuaCuocGoi,
  LoaiCuocGoi,
  SuKienCuocGoiDen,
  SuKienCuocGoiThayDoi,
} from '../types';

/**
 * Bộ điều khiển cuộc gọi 1-1 phía app: máy trạng thái nối ba nguồn (API, sự kiện server, màn gọi của hệ điều hành) với phòng
 * LiveKit. Không phụ thuộc React hay module native: mọi thứ bên ngoài đi qua `Deps` nên test bằng bản giả
 * (docs/architecture/nhan-tin-goi-dien.md, mục 2.17).
 */
export type PhaCuocGoi =
  /** Không có cuộc gọi. */
  | 'khong'
  /** Mình gọi, đang đổ chuông bên kia. */
  | 'dang_goi_di'
  /** Có người gọi mình, chuông đang đổ (chuông của hệ điều hành; Android đang mở app thì có thêm màn gọi đến của app). */
  | 'do_chuong_den'
  /** Đã bấm nghe, đang lấy token và vào phòng. */
  | 'dang_nghe'
  /** Hai bên đang nói. */
  | 'dang_noi'
  /** Vừa kết thúc: màn gọi hiện kết quả một lúc rồi về `khong`. */
  | 'ket_thuc';

export type LoiCuocGoi = 'thieu_quyen' | 'khong_goi_duoc' | 'day_nguoi';

export type TrangThaiCuocGoiApp = {
  pha: PhaCuocGoi;
  maCuocGoi?: string;
  /** Hội thoại của cuộc gọi (nhóm hay 1-1), để màn gọi lấy tên nhóm và danh sách thành viên. */
  cuocTroChuyenId?: string;
  loai?: LoaiCuocGoi;
  tenDoiPhuong?: string;
  mic: boolean;
  camera: boolean;
  ketQua?: KetQuaCuocGoi;
  loi?: LoiCuocGoi;
  /** Lý do server không nhận cuộc gọi (gọi quá nhiều, chưa được phép gọi...); trống khi lỗi do mạng. */
  lyDoLoi?: string;
  /** Lúc bắt đầu nói (ms), để màn gọi đếm giờ. */
  noiTuLuc?: number;
};

/** Thông tin một cuộc gọi đến, đủ để hệ thống dựng màn gọi đến. `maCuocGoi` là id cuộc gọi trên server. */
export type ThongTinCuocDen = {
  maCuocGoi: string;
  cuocTroChuyenId?: string;
  ten: string;
  coVideo: boolean;
  idNguoiGoi: string;
};

/** Vì sao app báo hệ thống kết thúc: mình bấm, đối phương (hủy, từ chối, hết giờ), hay máy khác của mình đã nghe. */
export type LyDoKetThucHeThong = 'toi' | 'nguoiKhac' | 'daNgheMayKhac';

/** Màn gọi của hệ điều hành (CallKit, Core-Telecom). Hiện thực thật ở `services/he-thong-cuoc-goi.ts`. */
export interface HeThongCuocGoi {
  /** Hiện màn gọi đến. Đã có chuông cho cuộc này (FCM native hiện trước) thì không làm gì. */
  baoDen(thongTin: ThongTinCuocDen): Promise<void>;
  /** Báo hệ thống có cuộc gọi đi (giữ tiến trình sống, định tuyến âm thanh). */
  batDauDi(thongTin: { maCuocGoi: string; ten: string; coVideo: boolean }): Promise<void>;
  /** Nghe từ nút trong app. `false` là hệ thống không có phiên của cuộc này nên sẽ không báo lại lần bấm. */
  nghe(maCuocGoi: string): Promise<boolean>;
  /** Hai bên đã nói chuyện được. */
  daKetNoi(maCuocGoi: string): Promise<void>;
  ketThuc(maCuocGoi: string, lyDo: LyDoKetThucHeThong): Promise<void>;
}

/** Phòng LiveKit của một cuộc gọi. Hiện thực thật ở `services/phong-livekit.ts`. */
export interface PhongGoi {
  noi(phong: { url: string; token: string }, tuyChon: { mic: boolean; camera: boolean }): Promise<void>;
  ngat(): Promise<void>;
  datMic(bat: boolean): Promise<void>;
  datCamera(bat: boolean): Promise<void>;
  /** Gọi khi mất kết nối ngoài ý muốn mà thư viện không nối lại được. */
  khiNgatBatThuong(xuLy: () => void): void;
}

export type ApiCuocGoi = {
  batDau(input: BatDauCuocGoiInput): Promise<CuocGoi>;
  xem(id: string): Promise<CuocGoi>;
  nghe(id: string, maThietBi?: string): Promise<CuocGoi>;
  tuChoi(id: string): Promise<CuocGoi>;
  ketThuc(id: string): Promise<CuocGoi>;
};

export type Deps = {
  api: ApiCuocGoi;
  heThong: HeThongCuocGoi;
  taoPhong(): PhongGoi;
  /** Xin quyền micro (và camera khi gọi video); `false` là bị từ chối. */
  xinQuyen(yeuCau: { video: boolean }): Promise<boolean>;
  maThietBi(): Promise<string>;
  taoMa(): string;
  henGio?(viec: () => void, ms: number): unknown;
  now?(): number;
};

const MAN_KET_THUC_MS = 2_500;

/** Lỗi API cho biết cuộc gọi nhóm đã đủ người (`409 CALL_FULL`). */
const laDayNguoi = (loi: unknown): boolean =>
  typeof loi === 'object' && loi !== null && (loi as { code?: unknown }).code === 'CALL_FULL';

/** Server có trả lời và không nhận yêu cầu (cuộc đã hết, máy khác đã nghe...), khác với mất mạng hay server hỏng. */
const laBiTuChoi = (loi: unknown): boolean => {
  const status =
    typeof loi === 'object' && loi !== null ? (loi as { status?: unknown }).status : undefined;
  return typeof status === 'number' && status >= 400 && status < 500;
};

/** Câu server viết sẵn cho người dùng khi từ chối yêu cầu; `undefined` khi lỗi do mạng hay server hỏng. */
const lyDoTuChoi = (loi: unknown): string | undefined =>
  laBiTuChoi(loi) ? (loi as { message?: string }).message : undefined;

/** Lỗi API cho biết mình không còn thuộc cuộc trò chuyện (bị loại khỏi nhóm, bị chặn) hoặc cuộc gọi không còn. */
const laMatQuyenXem = (loi: unknown): boolean => {
  const status =
    typeof loi === 'object' && loi !== null ? (loi as { status?: unknown }).status : undefined;
  return status === 403 || status === 404;
};

const TRANG_THAI_RANH: TrangThaiCuocGoiApp = { pha: 'khong', mic: true, camera: false };

export function taoBoDieuKhienCuocGoi(deps: Deps) {
  const { api, heThong, henGio = setTimeout, now = Date.now } = deps;
  let trangThai: TrangThaiCuocGoiApp = TRANG_THAI_RANH;
  let phong: PhongGoi | undefined;
  const nguoiNghe = new Set<() => void>();
  const dangXuLyDen = new Set<string>();
  /** Tăng mỗi lần một cuộc gọi khép lại, để `batDau` đang chờ dở biết cuộc của nó đã bị hủy. */
  let soLanKhep = 0;
  /** Cuộc gọi đã bấm nghe trong app, chặn bấm lặp khi hệ thống chưa kịp báo lại. */
  let maDangBamNghe: string | undefined;
  /** Cuộc mình đã từ chối: chuông tới muộn (FCM) của nó không được đổ lại, dù cuộc nhóm vẫn còn đổ chuông với người khác. */
  const daTuChoi = new Set<string>();

  // Tách ra để TypeScript không thu hẹp kiểu `pha` sau một lần gán trong cùng hàm async.
  const layPha = (): PhaCuocGoi => trangThai.pha;
  const doi = (rieng: Partial<TrangThaiCuocGoiApp>) => {
    trangThai = { ...trangThai, ...rieng };
    nguoiNghe.forEach((xuLy) => xuLy());
  };
  const veRanh = (loi?: LoiCuocGoi, lyDoLoi?: string) => {
    soLanKhep++;
    phong = undefined;
    maDangBamNghe = undefined;
    trangThai = { ...TRANG_THAI_RANH, ...(loi ? { loi, lyDoLoi } : {}) };
    nguoiNghe.forEach((xuLy) => xuLy());
  };

  /** Ngắt phòng, rồi hoặc về rảnh (`hienKetQua` sai) hoặc hiện kết quả một lúc. */
  const ketThucCucBo = async (ketQua: KetQuaCuocGoi, hienKetQua: boolean) => {
    const dong = phong;
    phong = undefined;
    soLanKhep++;
    if (hienKetQua) {
      const ma = trangThai.maCuocGoi;
      doi({ pha: 'ket_thuc', ketQua });
      henGio(() => {
        if (trangThai.pha === 'ket_thuc' && trangThai.maCuocGoi === ma) veRanh();
      }, MAN_KET_THUC_MS);
    } else {
      veRanh();
    }
    await dong?.ngat().catch(() => undefined);
  };

  const vaoPhong = async (cuocGoi: CuocGoi, coVideo: boolean): Promise<PhongGoi> => {
    if (!cuocGoi.phong) throw new Error('Cuộc gọi không kèm thông tin phòng.');
    const moi = deps.taoPhong();
    moi.khiNgatBatThuong(() => {
      if (phong !== moi) return;
      void (async () => {
        const ma = trangThai.maCuocGoi;
        // Bị loại khỏi nhóm hoặc bị chặn thì server đuổi khỏi phòng: hỏi lại để thoát êm thay vì báo lỗi.
        let ketQua: KetQuaCuocGoi = 'loi';
        if (ma) {
          try {
            const cuoc = await api.xem(ma);
            if (cuoc.trang_thai === 'ket_thuc') ketQua = cuoc.ket_qua ?? 'hoan_thanh';
          } catch (e) {
            if (laMatQuyenXem(e)) ketQua = 'hoan_thanh';
          }
          await api.ketThuc(ma).catch(() => undefined);
          await heThong.ketThuc(ma, 'toi').catch(() => undefined);
        }
        await ketThucCucBo(ketQua, true);
      })();
    });
    phong = moi;
    try {
      const mic = trangThai.mic;
      const camera = coVideo && trangThai.camera;
      await moi.noi({ url: cuocGoi.phong.url, token: cuocGoi.phong.token }, { mic, camera });
      // Người dùng bật tắt trong lúc đang nối: phòng vừa vào xong theo lựa chọn cũ.
      if (phong === moi && trangThai.mic !== mic) await moi.datMic(trangThai.mic);
      if (phong === moi && coVideo && trangThai.camera !== camera) await moi.datCamera(trangThai.camera);
    } catch (loi) {
      if (phong === moi) phong = undefined;
      await moi.ngat().catch(() => undefined);
      throw loi;
    }
    return moi;
  };

  /** Rời phòng vừa vào xong thì mới biết cuộc gọi đã bị hủy. */
  const roiPhong = async (vuaVao: PhongGoi) => {
    if (phong === vuaVao) phong = undefined;
    await vuaVao.ngat().catch(() => undefined);
  };

  /** Không vướng cuộc nào. Màn kết quả của cuộc vừa xong không tính là bận. */
  const dangRanh = () => trangThai.pha === 'khong' || trangThai.pha === 'ket_thuc';
  /** Bỏ màn kết quả của cuộc vừa xong để nhận cuộc mới. */
  const donKetQua = () => {
    if (trangThai.pha === 'ket_thuc') veRanh();
  };

  /** Trả hàm cho biết cuộc gọi đang xử lý đã bị khép (mình bấm kết thúc, bên kia hủy) từ lúc này hay chưa. */
  const theoDoiHuy = () => {
    const lucDau = soLanKhep;
    return () => soLanKhep !== lucDau;
  };

  const datCuocDen = (thongTin: ThongTinCuocDen) =>
    doi({
      pha: 'do_chuong_den',
      maCuocGoi: thongTin.maCuocGoi,
      cuocTroChuyenId: thongTin.cuocTroChuyenId,
      loai: thongTin.coVideo ? 'video' : 'thoai',
      tenDoiPhuong: thongTin.ten,
      mic: true,
      camera: thongTin.coVideo,
      ketQua: undefined,
      loi: undefined,
      lyDoLoi: undefined,
    });

  /**
   * Hỏi server cuộc gọi còn đổ chuông thật không, trước khi cho nghe (tránh nghe cuộc đã hủy). `undefined` là không hỏi được
   * (máy vừa thức dậy, mạng chưa kịp nối).
   */
  const conDoChuong = async (ma: string): Promise<boolean | undefined> => {
    try {
      const cuoc = await api.xem(ma);
      return cuoc.trang_thai === 'do_chuong' && !cuoc.la_nguoi_goi;
    } catch (loi) {
      return laBiTuChoi(loi) ? false : undefined;
    }
  };

  const boDieuKhien = {
    layTrangThai: () => trangThai,
    dangKy(xuLy: () => void) {
      nguoiNghe.add(xuLy);
      return () => void nguoiNghe.delete(xuLy);
    },
    /** Phòng đang dùng, để màn gọi hiện hình. */
    layPhong: () => phong,

    /** Bắt đầu gọi. `false` nghĩa là không bắt đầu (đang bận cuộc khác). */
    async batDau(yeuCau: {
      cuocTroChuyenId: string;
      tenDoiPhuong: string;
      loai: LoaiCuocGoi;
    }): Promise<boolean> {
      if (!dangRanh()) return false;
      donKetQua();
      const coVideo = yeuCau.loai === 'video';
      const daHuy = theoDoiHuy();
      doi({
        ...TRANG_THAI_RANH,
        pha: 'dang_goi_di',
        cuocTroChuyenId: yeuCau.cuocTroChuyenId,
        loai: yeuCau.loai,
        tenDoiPhuong: yeuCau.tenDoiPhuong,
        camera: coVideo,
      });
      const coQuyen = await deps.xinQuyen({ video: coVideo });
      if (daHuy()) return true;
      if (!coQuyen) {
        veRanh('thieu_quyen');
        return true;
      }

      let cuoc: CuocGoi;
      try {
        cuoc = await api.batDau({
          cuoc_tro_chuyen_id: yeuCau.cuocTroChuyenId,
          ma_client: deps.taoMa(),
          loai: yeuCau.loai,
        });
      } catch (loi) {
        if (!daHuy()) veRanh(laDayNguoi(loi) ? 'day_nguoi' : 'khong_goi_duoc', lyDoTuChoi(loi));
        return true;
      }
      if (daHuy()) {
        // Người gọi đã hủy rồi gọi lại ngay: server gộp lần gọi mới vào chính cuộc này, đừng kết thúc nó.
        if (!dangRanh() && trangThai.cuocTroChuyenId === yeuCau.cuocTroChuyenId)
          return true;
        // Người gọi đã hủy trước khi server trả mã: giờ mới có mã để tắt chuông bên kia.
        await api.ketThuc(cuoc.id).catch(() => undefined);
        return true;
      }
      doi({ maCuocGoi: cuoc.id });
      if (cuoc.trang_thai === 'ket_thuc') {
        // Người nhận đang bận (hoặc cuộc đã đóng ngay): không có phòng để vào.
        await ketThucCucBo(cuoc.ket_qua ?? 'loi', true);
        return true;
      }

      // Đăng ký cuộc gọi với hệ thống trước khi mở micro, camera: Core-Telecom cần cuộc gọi đang sống để giữ tiến trình và dịch vụ nền.
      await heThong
        .batDauDi({ maCuocGoi: cuoc.id, ten: yeuCau.tenDoiPhuong, coVideo })
        .catch(() => undefined);
      if (daHuy()) {
        // Lệnh kết thúc có thể tới hệ thống trước lệnh đăng ký vừa xong: báo lại để không treo cuộc gọi.
        await heThong.ketThuc(cuoc.id, 'toi').catch(() => undefined);
        return true;
      }
      try {
        const phongMoi = await vaoPhong(cuoc, coVideo);
        if (daHuy()) {
          await roiPhong(phongMoi);
          return true;
        }
      } catch {
        if (daHuy()) return true;
        await api.ketThuc(cuoc.id).catch(() => undefined);
        await heThong.ketThuc(cuoc.id, 'toi').catch(() => undefined);
        veRanh('khong_goi_duoc');
        return true;
      }
      // Người nhận có thể đã nghe trong lúc ta vào phòng (sự kiện đến trước khi có `maCuocGoi`): hỏi lại một lần.
      if (cuoc.trang_thai === 'dang_goi') await chuyenSangDangNoi(cuoc.id);
      return true;
    },

    /** Sự kiện `CuocGoiDen` (SignalR). Chuông thật do hệ điều hành hiện; ở đây chỉ kiểm tra rồi nhờ hệ thống hiện. */
    async xuLyCuocGoiDen(d: SuKienCuocGoiDen): Promise<void> {
      if (trangThai.maCuocGoi === d.cuoc_goi_id || dangXuLyDen.has(d.cuoc_goi_id)) return;
      if (daTuChoi.has(d.cuoc_goi_id)) return;
      if (!dangRanh()) return;
      dangXuLyDen.add(d.cuoc_goi_id);
      try {
        if ((await conDoChuong(d.cuoc_goi_id)) === false) return;
        if (!dangRanh()) return;
        donKetQua();
        const thongTin = {
          maCuocGoi: d.cuoc_goi_id,
          cuocTroChuyenId: d.cuoc_tro_chuyen_id,
          ten: d.ten_nguoi_goi,
          coVideo: d.loai === 'video',
          idNguoiGoi: d.nguoi_goi_id,
        };
        datCuocDen(thongTin);
        await heThong.baoDen(thongTin).catch(() => undefined);
      } finally {
        dangXuLyDen.delete(d.cuoc_goi_id);
      }
    },

    /** Hệ điều hành đã tự hiện chuông (FCM native, kể cả khi app vừa được dựng dậy). Kiểm tra server, hết hiệu lực thì tắt. */
    async heThongDaBaoDen(thongTin: ThongTinCuocDen): Promise<void> {
      if (trangThai.maCuocGoi === thongTin.maCuocGoi) {
        // Đã nghe trước khi hệ thống kịp đăng ký phiên: trả lời luôn để nó thôi đổ chuông.
        if (trangThai.pha === 'dang_nghe' || trangThai.pha === 'dang_noi')
          await heThong.nghe(thongTin.maCuocGoi).catch(() => false);
        else if (trangThai.pha === 'ket_thuc')
          await heThong.ketThuc(thongTin.maCuocGoi, 'nguoiKhac').catch(() => undefined);
        return;
      }
      if (daTuChoi.has(thongTin.maCuocGoi)) {
        await heThong.ketThuc(thongTin.maCuocGoi, 'toi').catch(() => undefined);
        return;
      }
      if (!dangRanh()) {
        // Đang ở cuộc khác: từ chối cuộc mới và tắt chuông hệ thống vừa hiện.
        await api.tuChoi(thongTin.maCuocGoi).catch(() => undefined);
        await heThong.ketThuc(thongTin.maCuocGoi, 'toi').catch(() => undefined);
        return;
      }
      donKetQua();
      datCuocDen(thongTin);
      // Không hỏi được server thì cứ để chuông: bấm nghe server vẫn kiểm tra lại, còn tắt nhầm là lỡ cuộc gọi.
      if ((await conDoChuong(thongTin.maCuocGoi)) === false) {
        const vanLaCuocNay = trangThai.maCuocGoi === thongTin.maCuocGoi;
        // Người dùng bấm nghe trong lúc hỏi: hết đổ chuông vì chính mình đã nghe, luồng nghe tự lo phần còn lại.
        if (vanLaCuocNay && (layPha() === 'dang_nghe' || layPha() === 'dang_noi')) return;
        if (vanLaCuocNay && layPha() === 'do_chuong_den') veRanh();
        await heThong.ketThuc(thongTin.maCuocGoi, 'nguoiKhac').catch(() => undefined);
      }
    },

    /**
     * Người dùng bấm nghe trên màn gọi đến của hệ điều hành. Lỗi thì ném lại để hệ thống báo cuộc gọi không nối được.
     * Chấp nhận trạng thái rảnh: app vừa được dựng dậy từ trạng thái tắt, chưa kịp biết gì về cuộc gọi.
     */
    async nguoiDungBamNghe(thongTin: ThongTinCuocDen): Promise<void> {
      if (trangThai.maCuocGoi !== thongTin.maCuocGoi) donKetQua();
      if (trangThai.pha === 'khong') datCuocDen(thongTin);
      else if (trangThai.maCuocGoi !== thongTin.maCuocGoi) throw new Error('Đang ở cuộc gọi khác.');
      // Hệ thống báo lại lần bấm của cuộc đang vào phòng hoặc đang nói: không vào phòng lần nữa.
      else if (trangThai.pha !== 'do_chuong_den') return;
      const coVideo = thongTin.coVideo;
      const daHuy = theoDoiHuy();
      const dungNeuDaHuy = () => {
        if (daHuy()) throw new Error('Cuộc gọi đã kết thúc trước khi vào phòng.');
      };
      doi({ pha: 'dang_nghe', mic: true, camera: coVideo });
      try {
        const coQuyen = await deps.xinQuyen({ video: coVideo });
        dungNeuDaHuy();
        if (!coQuyen) {
          await api.tuChoi(thongTin.maCuocGoi).catch(() => undefined);
          veRanh('thieu_quyen');
          throw new Error('Thiếu quyền micro hoặc camera.');
        }
        const cuoc = await api.nghe(thongTin.maCuocGoi, await deps.maThietBi());
        if (daHuy()) await api.ketThuc(thongTin.maCuocGoi).catch(() => undefined);
        dungNeuDaHuy();
        doi({ cuocTroChuyenId: cuoc.cuoc_tro_chuyen_id });
        const phongMoi = await vaoPhong(cuoc, coVideo);
        if (daHuy()) await roiPhong(phongMoi);
        dungNeuDaHuy();
      } catch (loi) {
        // Đã bấm nghe mà không vào được thì phải nói; bị server từ chối (máy khác đã nghe, người gọi đã hủy) thì chỉ đóng.
        if (!daHuy()) {
          if (laDayNguoi(loi)) veRanh('day_nguoi');
          else veRanh(laBiTuChoi(loi) ? undefined : 'khong_goi_duoc');
        }
        await heThong.ketThuc(thongTin.maCuocGoi, 'nguoiKhac').catch(() => undefined);
        throw loi;
      }
      doi({ pha: 'dang_noi', noiTuLuc: now() });
    },

    /**
     * "Tham gia" cuộc gọi nhóm đang diễn ra mà mình chưa vào (lỡ chuông, tắt chuông, đã rời). Không có màn gọi đến của hệ
     * điều hành, nên đăng ký như cuộc gọi đi để hệ thống giữ tiến trình và âm thanh. `false` là đang bận cuộc khác.
     */
    async thamGia(yeuCau: {
      maCuocGoi: string;
      cuocTroChuyenId: string;
      ten: string;
      loai: LoaiCuocGoi;
    }): Promise<boolean> {
      if (!dangRanh()) return false;
      donKetQua();
      const coVideo = yeuCau.loai === 'video';
      const daHuy = theoDoiHuy();
      doi({
        ...TRANG_THAI_RANH,
        pha: 'dang_nghe',
        maCuocGoi: yeuCau.maCuocGoi,
        cuocTroChuyenId: yeuCau.cuocTroChuyenId,
        loai: yeuCau.loai,
        tenDoiPhuong: yeuCau.ten,
        camera: coVideo,
      });
      const coQuyen = await deps.xinQuyen({ video: coVideo });
      if (daHuy()) return true;
      if (!coQuyen) {
        veRanh('thieu_quyen');
        return true;
      }
      let cuoc: CuocGoi;
      try {
        cuoc = await api.nghe(yeuCau.maCuocGoi, await deps.maThietBi());
      } catch (loi) {
        if (!daHuy()) veRanh(laDayNguoi(loi) ? 'day_nguoi' : 'khong_goi_duoc', lyDoTuChoi(loi));
        return true;
      }
      if (daHuy()) {
        // Rời cuộc tới server trước lúc vào: rời lại lần nữa để không treo tên mình trong nhóm.
        await api.ketThuc(cuoc.id).catch(() => undefined);
        return true;
      }
      await heThong
        .batDauDi({ maCuocGoi: cuoc.id, ten: yeuCau.ten, coVideo })
        .catch(() => undefined);
      if (daHuy()) {
        await heThong.ketThuc(cuoc.id, 'toi').catch(() => undefined);
        return true;
      }
      try {
        const phongMoi = await vaoPhong(cuoc, coVideo);
        if (daHuy()) {
          await roiPhong(phongMoi);
          return true;
        }
      } catch {
        if (daHuy()) return true;
        await api.ketThuc(cuoc.id).catch(() => undefined);
        await heThong.ketThuc(cuoc.id, 'toi').catch(() => undefined);
        veRanh('khong_goi_duoc');
        return true;
      }
      doi({ pha: 'dang_noi', noiTuLuc: now() });
      await heThong.daKetNoi(cuoc.id).catch(() => undefined);
      return true;
    },

    /** Nghe khi còn đổ chuông (nút trong app): đi qua hệ thống để nó tắt chuông và giữ cuộc gọi, rồi vào `nguoiDungBamNghe`. */
    async nghe(): Promise<void> {
      const { maCuocGoi: ma, cuocTroChuyenId, tenDoiPhuong, loai } = trangThai;
      if (trangThai.pha !== 'do_chuong_den' || !ma || maDangBamNghe === ma) return;
      maDangBamNghe = ma;
      if (await heThong.nghe(ma).catch(() => false)) return;
      await boDieuKhien
        .nguoiDungBamNghe({
          maCuocGoi: ma,
          cuocTroChuyenId,
          ten: tenDoiPhuong ?? '',
          coVideo: loai === 'video',
          idNguoiGoi: '',
        })
        .catch(() => undefined);
    },

    /** Từ chối khi còn đổ chuông (nút trong app). */
    async tuChoi(): Promise<void> {
      const ma = trangThai.maCuocGoi;
      if (trangThai.pha !== 'do_chuong_den' || !ma) return;
      daTuChoi.add(ma);
      // Đóng màn gọi đến ngay, không chờ mạng.
      veRanh();
      await heThong.ketThuc(ma, 'toi').catch(() => undefined);
      await api.tuChoi(ma).catch(() => undefined);
    },

    /** Người dùng bấm từ chối hoặc kết thúc trên màn hệ thống: hệ thống đã tự đóng cuộc gọi của nó. */
    async nguoiDungBamKetThucTrenHeThong(ma: string): Promise<void> {
      if (trangThai.maCuocGoi !== ma) return;
      await ketThucTheoPha(false);
    },

    /** Nút kết thúc (hoặc hủy khi còn đổ chuông) trong màn gọi. */
    async ketThuc(): Promise<void> {
      if (trangThai.maCuocGoi) await ketThucTheoPha(true);
      // Chưa có mã (đang hỏi quyền hoặc chờ server): đóng ở máy này, `batDau` sẽ hủy trên server khi có mã.
      else if (trangThai.pha === 'dang_goi_di') veRanh();
    },

    /** Sự kiện `CuocGoiThayDoi` (SignalR hoặc FCM) cho cuộc gọi hiện tại; cuộc khác thì bỏ qua. */
    xuLyCuocGoiThayDoi(d: SuKienCuocGoiThayDoi): void {
      if (trangThai.maCuocGoi !== d.cuoc_goi_id) return;
      const pha = trangThai.pha;
      if (d.trang_thai === 'dang_goi') {
        if (pha === 'dang_goi_di') void chuyenSangDangNoi(d.cuoc_goi_id);
        else if (pha === 'do_chuong_den') {
          // Máy khác của mình đã nghe: máy này thôi đổ chuông.
          void heThong.ketThuc(d.cuoc_goi_id, 'daNgheMayKhac').catch(() => undefined);
          veRanh();
        }
        return;
      }
      if (d.trang_thai !== 'ket_thuc' || pha === 'ket_thuc' || pha === 'khong') return;
      void heThong.ketThuc(d.cuoc_goi_id, 'nguoiKhac').catch(() => undefined);
      void ketThucCucBo(d.ket_qua ?? 'hoan_thanh', pha !== 'do_chuong_den');
    },

    /**
     * Hỏi lại server về cuộc gọi hiện tại và áp kết quả như một sự kiện `CuocGoiThayDoi`. Gọi khi app quay lại foreground, nối
     * lại realtime, hoặc chuông hệ thống biến mất mà không ai báo (sự kiện chỉ là cái chuông, có thể rớt).
     */
    async doiChieu(): Promise<void> {
      const ma = trangThai.maCuocGoi;
      if (!ma || trangThai.pha === 'khong' || trangThai.pha === 'ket_thuc') return;
      try {
        const cuoc = await api.xem(ma);
        boDieuKhien.xuLyCuocGoiThayDoi({
          cuoc_goi_id: cuoc.id,
          trang_thai: cuoc.trang_thai,
          ket_qua: cuoc.ket_qua,
        });
      } catch {
        // Mất mạng: giữ nguyên, lần đối chiếu sau sẽ sửa.
      }
    },

    /** Chuông của hệ thống tự tắt (hết giờ, push `callEnded`): cập nhật theo server, không hỏi được thì cũng thôi đổ chuông. */
    async chuongHeThongDaTat(ma: string): Promise<void> {
      await boDieuKhien.doiChieu();
      if (trangThai.maCuocGoi === ma && trangThai.pha === 'do_chuong_den') veRanh();
    },

    async datMic(bat: boolean): Promise<void> {
      if (trangThai.pha === 'khong') return;
      doi({ mic: bat });
      await phong?.datMic(bat).catch(() => undefined);
    },

    async datCamera(bat: boolean): Promise<void> {
      if (trangThai.pha === 'khong' || trangThai.loai !== 'video') return;
      doi({ camera: bat });
      await phong?.datCamera(bat).catch(() => undefined);
    },
  };
  return boDieuKhien;

  async function chuyenSangDangNoi(ma: string) {
    if (trangThai.maCuocGoi !== ma || trangThai.pha === 'dang_noi') return;
    doi({ pha: 'dang_noi', noiTuLuc: now() });
    await heThong.daKetNoi(ma).catch(() => undefined);
  }

  /** Kết thúc phía mình: gọi API, ngắt phòng; `baoHeThong` sai khi chính hệ thống là bên vừa kết thúc. */
  async function ketThucTheoPha(baoHeThong: boolean) {
    const ma = trangThai.maCuocGoi;
    const pha = trangThai.pha;
    if (!ma) return;
    const goiDi = pha === 'dang_goi_di';
    const dangRing = pha === 'do_chuong_den';
    if (dangRing) daTuChoi.add(ma);
    // Rời phòng (tắt mic, camera) ngay lúc bấm rồi mới báo server: mạng kém thì lời gọi API chờ rất lâu.
    await ketThucCucBo(pha === 'dang_noi' ? 'hoan_thanh' : goiDi ? 'huy' : 'tu_choi', !dangRing);
    if (baoHeThong) await heThong.ketThuc(ma, 'toi').catch(() => undefined);
    try {
      const dto = dangRing ? await api.tuChoi(ma) : await api.ketThuc(ma);
      if (dto.ket_qua && layPha() === 'ket_thuc' && trangThai.maCuocGoi === ma)
        doi({ ketQua: dto.ket_qua });
    } catch {
      // Mạng lỗi: đã rời cuộc gọi ở máy này; server tự đóng khi mất kết nối quá hạn.
    }
  }
}

export type BoDieuKhienCuocGoi = ReturnType<typeof taoBoDieuKhienCuocGoi>;
