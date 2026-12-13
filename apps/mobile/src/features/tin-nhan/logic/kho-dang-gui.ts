import type { GuiTinNhanInput, TepGui, TinDangGui, TinNhan } from '../types';

type Deps = {
  /** Gửi một tin lên server (REST). Cùng `ma_tin_nhan_client` gửi lại thì server trả tin cũ, không tạo thêm. */
  gui(input: GuiTinNhanInput): Promise<TinNhan>;
  /** Tải tệp đính kèm lên kho, trả id để gắn vào tin. */
  taiTep(tep: TepGui, baoTienDo: (phanTram: number) => void): Promise<string>;
  /** Server đã nhận tin: đưa vào danh sách tin của hội thoại. */
  khiDaGui(tin: TinNhan): void;
  /** Gửi lỗi trong hội thoại `cuocTroChuyenId` (nếu đã có): để đọc lại trạng thái, vd nhóm vừa chuyển chỉ đọc. */
  khiLoi?(cuocTroChuyenId: string): void;
  now?(): Date;
};

export type DauVaoDangGui = {
  ma_tin_nhan_client: string;
  noi_dung: string;
  cuoc_tro_chuyen_id?: string;
  nguoi_nhan_id?: string;
  tep?: TepGui;
};

/**
 * Hàng đợi gửi tin theo từng hội thoại (`khoa`): gửi lần lượt để tin không đảo chỗ. Tin lỗi dừng cả hàng đợi của
 * hội thoại đó (các tin sau đánh dấu lỗi luôn, giữ nguyên thứ tự); `guiLai` đẩy cả nhóm đi lại bằng chính mã client
 * cũ nên không gửi đúp. Trạng thái nằm trong bộ nhớ, mất khi app bị tắt hẳn.
 */
export function taoKhoDangGui({ gui, taiTep, khiDaGui, khiLoi, now = () => new Date() }: Deps) {
  const theoKhoa = new Map<string, TinDangGui[]>();
  const dangChay = new Set<string>();
  const idTheoKhoa = new Map<string, string>();
  const nguoiNghe = new Set<() => void>();

  const phat = () => nguoiNghe.forEach((n) => n());
  const capNhat = (khoa: string, ds: TinDangGui[]) => {
    if (ds.length) theoKhoa.set(khoa, ds);
    else theoKhoa.delete(khoa);
    phat();
  };

  /** Sửa tin đang gửi có mã `ma`; tin đã bị bỏ thì không làm gì. */
  const sua = (khoa: string, ma: string, thayDoi: Partial<TinDangGui>) => {
    const ds = theoKhoa.get(khoa);
    if (!ds?.some((t) => t.ma_tin_nhan_client === ma)) return;
    capNhat(khoa, ds.map((t) => (t.ma_tin_nhan_client === ma ? { ...t, ...thayDoi } : t)));
  };

  async function chay(khoa: string) {
    if (dangChay.has(khoa)) return;
    dangChay.add(khoa);
    try {
      for (;;) {
        const ds = theoKhoa.get(khoa) ?? [];
        const tin = ds.find((t) => t.trang_thai === 'dang_gui');
        if (!tin) return;
        try {
          let tepTinId = tin.tep_tin_id;
          if (tin.tep && !tepTinId) {
            tepTinId = await taiTep(tin.tep, (phan_tram) =>
              sua(khoa, tin.ma_tin_nhan_client, { phan_tram }),
            );
            sua(khoa, tin.ma_tin_nhan_client, { tep_tin_id: tepTinId });
          }
          // Người dùng bỏ tin (hoặc đăng xuất) trong lúc đang tải tệp lên thì không gửi nữa.
          if (!(theoKhoa.get(khoa) ?? []).some((t) => t.ma_tin_nhan_client === tin.ma_tin_nhan_client))
            continue;
          const daGui = await gui({
            cuoc_tro_chuyen_id: tin.cuoc_tro_chuyen_id,
            nguoi_nhan_id: tin.cuoc_tro_chuyen_id ? undefined : tin.nguoi_nhan_id,
            ma_tin_nhan_client: tin.ma_tin_nhan_client,
            noi_dung: tin.noi_dung,
            tep_tin_id: tepTinId,
          });
          // Đưa tin thật vào danh sách trước rồi mới gỡ bong bóng "đang gửi", để không có nhịp tin biến mất.
          khiDaGui(daGui);
          idTheoKhoa.set(khoa, daGui.cuoc_tro_chuyen_id);
          // Tin đầu của hội thoại mới tạo ra hội thoại: các tin sau gửi vào hội thoại đó.
          capNhat(
            khoa,
            (theoKhoa.get(khoa) ?? [])
              .filter((t) => t.ma_tin_nhan_client !== tin.ma_tin_nhan_client)
              .map((t) =>
                t.cuoc_tro_chuyen_id
                  ? t
                  : { ...t, cuoc_tro_chuyen_id: daGui.cuoc_tro_chuyen_id, nguoi_nhan_id: undefined },
              ),
          );
        } catch (loi) {
          // Lỗi tải tệp có câu đọc được (quá lớn, hết hạn mức, sai định dạng): gửi lại cũng không qua nên phải nói rõ.
          if (loi instanceof Error && loi.name === 'UploadError')
            sua(khoa, tin.ma_tin_nhan_client, { ly_do: loi.message });
          if (tin.cuoc_tro_chuyen_id) khiLoi?.(tin.cuoc_tro_chuyen_id);
          capNhat(
            khoa,
            (theoKhoa.get(khoa) ?? []).map((t) =>
              t.trang_thai === 'dang_gui' ? { ...t, trang_thai: 'loi' as const } : t,
            ),
          );
          return;
        }
      }
    } finally {
      dangChay.delete(khoa);
    }
  }

  return {
    /** Xếp tin vào hàng đợi; đang có tin lỗi thì tin mới cũng chờ gửi lại để giữ thứ tự. */
    dua(khoa: string, dauVao: DauVaoDangGui) {
      const ds = theoKhoa.get(khoa) ?? [];
      const coLoi = ds.some((t) => t.trang_thai === 'loi');
      capNhat(khoa, [
        ...ds,
        { ...dauVao, ngay_gui: now().toISOString(), trang_thai: coLoi ? 'loi' : 'dang_gui' },
      ]);
      void chay(khoa);
    },
    /** Gửi lại mọi tin lỗi của hội thoại, theo thứ tự cũ. */
    guiLai(khoa: string) {
      const ds = theoKhoa.get(khoa);
      if (!ds?.some((t) => t.trang_thai === 'loi')) return;
      capNhat(
        khoa,
        ds.map((t) => (t.trang_thai === 'loi' ? { ...t, trang_thai: 'dang_gui' as const } : t)),
      );
      void chay(khoa);
    },
    /** Bỏ tin lỗi không muốn gửi nữa. */
    bo(khoa: string, maTinNhanClient: string) {
      capNhat(
        khoa,
        (theoKhoa.get(khoa) ?? []).filter((t) => t.ma_tin_nhan_client !== maTinNhanClient),
      );
    },
    /** Hội thoại do tin đầu của `khoa` tạo ra (màn chat mở bằng người nhận, chưa có id). */
    idCuaKhoa(khoa: string): string | undefined {
      return idTheoKhoa.get(khoa);
    },
    lay(khoa: string): readonly TinDangGui[] {
      return theoKhoa.get(khoa) ?? EMPTY;
    },
    xoaTatCa() {
      theoKhoa.clear();
      idTheoKhoa.clear();
      phat();
    },
    nghe(callback: () => void) {
      nguoiNghe.add(callback);
      return () => {
        nguoiNghe.delete(callback);
      };
    },
  };
}

const EMPTY: readonly TinDangGui[] = [];
