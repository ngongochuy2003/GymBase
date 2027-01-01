import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { toApiError } from '@/core/api/api-error';
import { uploadMultipartFile } from '@/shared/file/file-uploader';
import { donThongBaoHoiThoaiAsync } from '@/shared/notifications';
import { dangKyDonPhien } from '@/shared/don-phien';
import { baoToast } from '@/shared/ui-kit';
import { useFocusEffect } from 'expo-router';
import {
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
  type InfiniteData,
  type QueryClient,
} from '@tanstack/react-query';
import { tinNhanApi } from '../api/tin-nhan-api';
import { gopTin, laNhomChat, SO_HOI_THOAI_MOT_TRANG } from '../logic/dong-bo-tin';
import {
  apCamXucThayDoi,
  apDaXem,
  apTatThongBao,
  apTinDaGui,
  boHoiThoaiDangMo,
  datHoiThoaiDangMo,
  SO_TIN_MOT_TRANG,
  taiBuHoiThoai,
  tinNhanKeys,
} from '../logic/dong-bo-cache';
import { taoKhoDangGui } from '../logic/kho-dang-gui';
import { xoaNhapTin } from '../logic/nhap-tin';
import type { CuocTroChuyen, NhomHoiThoai, TepGui, TinDangGui, TinNhan } from '../types';

export { tinNhanKeys };

const baoLoi = (loi: unknown) => baoToast(toApiError(loi).message);

/** Mỗi hội thoại gộp tối đa một lần báo "đã xem" trong khoảng này. */
export const GIAN_CACH_DA_XEM_MS = 2_000;

/** Đọc lại hội thoại và danh sách (nhóm có thể vừa chuyển chỉ đọc, 422 GROUP_CHAT_READ_ONLY). */
function lamMoiHoiThoai(client: QueryClient, id: string) {
  void client.invalidateQueries({ queryKey: tinNhanKeys.hoiThoai(id) });
  void client.invalidateQueries({ queryKey: tinNhanKeys.hoiThoaiAll() });
}

const MUC_DICH_TEP = {
  anh: 'tin_nhan_anh',
  video: 'tin_nhan_video',
  ghi_am: 'tin_nhan_ghi_am',
} as const;

// Hàng đợi gửi sống ngoài màn hình: rời màn chat giữa lúc đang gửi thì tin vẫn đi tiếp.
let clientHienTai: QueryClient | undefined;
const khoDangGui = taoKhoDangGui({
  gui: (input) => tinNhanApi.guiTinNhan(input),
  taiTep: async (tep, onProgress) =>
    (
      await uploadMultipartFile(tep.uri, MUC_DICH_TEP[tep.loai], {
        contentType: tep.mime,
        sizeBytes: tep.sizeBytes,
        onProgress,
      })
    ).file_id,
  khiDaGui: (tin) => {
    if (clientHienTai) apTinDaGui(clientHienTai, tin);
  },
  khiLoi: (id) => {
    if (clientHienTai) lamMoiHoiThoai(clientHienTai, id);
  },
});

/** Xóa tin chưa gửi và chữ đang gõ dở khi đăng xuất, để phiên sau không gửi nhầm. */
export function xoaTinDangGui() {
  khoDangGui.xoaTatCa();
  xoaNhapTin();
}
dangKyDonPhien(xoaTinDangGui);

export function useDanhSachHoiThoai(nhom: NhomHoiThoai) {
  return useInfiniteQuery({
    queryKey: tinNhanKeys.hoiThoais(nhom),
    queryFn: ({ pageParam }) => tinNhanApi.layDanhSachHoiThoai(nhom, pageParam),
    initialPageParam: undefined as CuocTroChuyen | undefined,
    getNextPageParam: (trang) => (trang.length < SO_HOI_THOAI_MOT_TRANG ? undefined : trang[trang.length - 1]),
    select: gopTrang,
  });
}

/** Gộp các trang; bỏ bản trùng khi một hội thoại đổi chỗ giữa hai lần tải. */
function gopTrang(data: { pages: CuocTroChuyen[][] }): CuocTroChuyen[] {
  return [...new Map(data.pages.flat().map((h) => [h.id, h])).values()];
}

/** Hội thoại đã có trong một danh sách bất kỳ ở cache. */
function timTrongDanhSach(
  client: QueryClient,
  dung: (h: CuocTroChuyen) => boolean,
): CuocTroChuyen | undefined {
  return client
    .getQueriesData<InfiniteData<CuocTroChuyen[]>>({ queryKey: tinNhanKeys.hoiThoaiAll() })
    .flatMap(([, data]) => data?.pages.flat() ?? [])
    .find(dung);
}

export function useHoiThoai(id?: string) {
  const client = useQueryClient();
  return useQuery({
    queryKey: tinNhanKeys.hoiThoai(id ?? ''),
    queryFn: () => tinNhanApi.layHoiThoai(id!),
    enabled: Boolean(id),
    // Hiện ngay tên, ảnh từ danh sách (kể cả lúc mất mạng) rồi vẫn đọc lại từ server.
    initialData: () => timTrongDanhSach(client, (h) => h.id === id),
    initialDataUpdatedAt: 0,
  });
}

/**
 * Hội thoại 1-1 đã có với một người, `null` khi chưa từng nhắn. Chỉ tìm chứ không mở: mở trên server sẽ sinh hội thoại
 * rỗng dù người dùng mới bấm "Nhắn tin" mà chưa gửi gì.
 */
export function useHoiThoaiVoiNguoi(taiKhoanId?: string) {
  const client = useQueryClient();
  const dung = (h: CuocTroChuyen) => !laNhomChat(h) && h.doi_phuong_id === taiKhoanId;
  return useQuery({
    queryKey: tinNhanKeys.voiNguoi(taiKhoanId ?? ''),
    queryFn: async () => {
      let sau: CuocTroChuyen | undefined;
      for (;;) {
        // Không lọc nhóm: gồm cả tin nhắn chờ và hội thoại đã bị từ chối.
        const trang = await tinNhanApi.layDanhSachHoiThoai(undefined, sau);
        const thay = trang.find(dung);
        if (thay) {
          client.setQueryData<CuocTroChuyen>(tinNhanKeys.hoiThoai(thay.id), (cu) => cu ?? thay);
          return thay;
        }
        if (trang.length < SO_HOI_THOAI_MOT_TRANG) return null;
        sau = trang[trang.length - 1];
      }
    },
    enabled: Boolean(taiKhoanId),
    initialData: () => (taiKhoanId ? timTrongDanhSach(client, dung) : undefined),
    // Đã có hội thoại thì id không đổi nữa; chưa có thì lần sau hỏi lại.
    staleTime: (query) => (query.state.data ? Infinity : 0),
  });
}

/** Tên và ảnh của người sắp nhắn khi chưa có hội thoại nào với họ. */
export function useNguoiSapNhan(taiKhoanId?: string) {
  return useQuery({
    queryKey: [...tinNhanKeys.all, 'nguoi-sap-nhan', taiKhoanId],
    queryFn: () => tinNhanApi.layNguoiSapNhan(taiKhoanId!),
    enabled: Boolean(taiKhoanId),
  });
}

/** Thành viên và mốc đã xem của Nhóm chat; chỉ tải khi `bat` (hội thoại là nhóm). */
export function useThanhVienNhom(id: string | undefined, bat: boolean) {
  return useQuery({
    queryKey: tinNhanKeys.thanhViens(id ?? ''),
    queryFn: () => tinNhanApi.layThanhVienNhom(id!),
    enabled: Boolean(id) && bat,
  });
}

/** Số ảnh, video xem trước ở màn thông tin. */
export const SO_TEP_XEM_TRUOC = 4;
const SO_TEP_MOT_TRANG = 30;

/** Vài ảnh, video mới nhất của hội thoại, cho phần xem trước ở màn thông tin. */
export function useTepXemTruoc(id?: string) {
  return useQuery({
    queryKey: [...tinNhanKeys.tepTins(id ?? ''), 'xem-truoc'],
    queryFn: () => tinNhanApi.layTepTin(id!, SO_TEP_XEM_TRUOC),
    enabled: Boolean(id),
    staleTime: 0,
  });
}

/** Toàn bộ ảnh, video của hội thoại, mới nhất trước, tải thêm khi cuộn xuống. */
export function useTatCaTep(id?: string) {
  return useInfiniteQuery({
    queryKey: [...tinNhanKeys.tepTins(id ?? ''), 'tat-ca'],
    queryFn: ({ pageParam }) => tinNhanApi.layTepTin(id!, SO_TEP_MOT_TRANG, pageParam),
    initialPageParam: undefined as number | undefined,
    getNextPageParam: (trang) =>
      trang.length < SO_TEP_MOT_TRANG ? undefined : trang[trang.length - 1]?.thu_tu,
    enabled: Boolean(id),
    staleTime: 0,
  });
}

/** Bật hoặc tắt chuông của một hội thoại; áp ngay, lỗi thì trả về như cũ. */
export function useDatChuong() {
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ id, tat }: { id: string; tat: boolean }) => tinNhanApi.datTatThongBao(id, tat),
    onMutate: ({ id, tat }) => apTatThongBao(client, id, tat),
    onError: (loi, { id, tat }) => {
      apTatThongBao(client, id, !tat);
      baoLoi(loi);
    },
    onSettled: (_d, _e, { id }) => lamMoiHoiThoai(client, id),
  });
}

/**
 * Tin của hội thoại, tăng dần theo `thu_tu`. Mỗi lần mở màn lấy lại bằng tải bù (chỉ phần đổi sau mốc đang có), còn
 * lúc đang mở thì sự kiện realtime cập nhật thẳng vào cache.
 */
export function useTinNhanTrongHoiThoai(cuocTroChuyenId?: string) {
  const client = useQueryClient();
  return useQuery({
    queryKey: tinNhanKeys.tinNhans(cuocTroChuyenId ?? ''),
    queryFn: () => taiBuHoiThoai(client, cuocTroChuyenId!),
    enabled: Boolean(cuocTroChuyenId),
    staleTime: 0,
    refetchOnMount: 'always',
  });
}

/** Tải thêm tin cũ khi cuộn lên đầu; `conTinCu` hết khi trang trả về ít hơn một trang. */
export function useTaiTinCu(cuocTroChuyenId?: string) {
  const client = useQueryClient();
  const [dangTai, setDangTai] = useState(false);
  const [conTinCu, setConTinCu] = useState(true);
  const taiTinCu = useCallback(async () => {
    if (!cuocTroChuyenId || dangTai || !conTinCu) return;
    const key = tinNhanKeys.tinNhans(cuocTroChuyenId);
    const hienCo = client.getQueryData<TinNhan[]>(key) ?? [];
    const cuNhat = hienCo[0]?.thu_tu;
    if (!cuNhat) return;
    setDangTai(true);
    try {
      const trang = await tinNhanApi.layTinNhan(cuocTroChuyenId, SO_TIN_MOT_TRANG, cuNhat);
      client.setQueryData(key, gopTin(client.getQueryData<TinNhan[]>(key) ?? hienCo, trang));
      if (trang.length < SO_TIN_MOT_TRANG) setConTinCu(false);
    } catch (loi) {
      baoLoi(loi);
    } finally {
      setDangTai(false);
    }
  }, [client, cuocTroChuyenId, dangTai, conTinCu]);
  return { taiTinCu, dangTai, conTinCu };
}

/**
 * Tin của tôi chưa được server xác nhận trong `khoa` (id hội thoại, hoặc `moi:<người nhận>` khi chưa có hội thoại). Tin đã có
 * trong `daCo` (danh sách tải từ server) thì bỏ khỏi hàng đợi: phản hồi của lệnh gửi về chậm hoặc mất, nhưng server đã nhận.
 */
export function useTinDangGui(khoa: string, daCo: readonly TinNhan[]): readonly TinDangGui[] {
  const ds = useSyncExternalStore(
    khoDangGui.nghe,
    () => khoDangGui.lay(khoa),
    () => khoDangGui.lay(khoa),
  );
  const daNhan = useMemo(() => {
    if (ds.length === 0) return [];
    const maDaCo = new Set(daCo.map((t) => t.ma_tin_nhan_client));
    return ds.map((t) => t.ma_tin_nhan_client).filter((ma) => maDaCo.has(ma));
  }, [ds, daCo]);
  useEffect(() => {
    daNhan.forEach((ma) => khoDangGui.bo(khoa, ma));
  }, [khoa, daNhan]);
  return useMemo(
    () => (daNhan.length ? ds.filter((t) => !daNhan.includes(t.ma_tin_nhan_client)) : ds),
    [ds, daNhan],
  );
}

/** Hội thoại do tin đầu của `khoa` tạo ra. */
export function useIdHoiThoaiMoi(khoa: string): string | undefined {
  return useSyncExternalStore(
    khoDangGui.nghe,
    () => khoDangGui.idCuaKhoa(khoa),
    () => khoDangGui.idCuaKhoa(khoa),
  );
}

/** Nối hàng đợi của "người nhận" và của id hội thoại khi đã biết cả hai, để tin gửi lỗi không khuất ở khóa kia. */
export function useNoiKhoaDangGui(id?: string, doiPhuongId?: string | null) {
  useEffect(() => {
    if (id && doiPhuongId) khoDangGui.noiKhoa(khoaMoi(doiPhuongId), id);
  }, [id, doiPhuongId]);
}

export const khoaMoi = (nguoiNhanId: string) => `moi:${nguoiNhanId}`;

export function taoMaTinNhanClient(): string {
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    const v = c === 'x' ? r : (r & 0x3) | 0x8;
    return v.toString(16);
  });
}

export function useGuiTinNhan(khoa: string) {
  const client = useQueryClient();
  useEffect(() => {
    clientHienTai = client;
  }, [client]);
  return {
    gui(dich: { cuoc_tro_chuyen_id?: string; nguoi_nhan_id?: string }, noiDung: string) {
      clientHienTai = client;
      khoDangGui.dua(khoa, {
        ma_tin_nhan_client: taoMaTinNhanClient(),
        noi_dung: noiDung,
        ...dich,
      });
    },
    guiTep(dich: { cuoc_tro_chuyen_id?: string; nguoi_nhan_id?: string }, tep: TepGui) {
      clientHienTai = client;
      khoDangGui.dua(khoa, {
        ma_tin_nhan_client: taoMaTinNhanClient(),
        noi_dung: '',
        tep,
        ...dich,
      });
    },
    guiLai: () => khoDangGui.guiLai(khoa),
    bo: (ma: string) => khoDangGui.bo(khoa, ma),
  };
}

/**
 * Báo "đã xem" khi người dùng đang thấy tin đến: gộp tối đa một lần mỗi 2 giây, chỉ khi app ở foreground. Cũng đánh
 * dấu hội thoại đang mở để tin đến không cộng "chưa đọc".
 */
export function useTuDongDaDoc(cuocTroChuyenId: string | undefined, thuTuTinDenCuoi: number) {
  const client = useQueryClient();
  const lanCuoi = useRef(0);
  const [dangThay, setDangThay] = useState(false);
  // Tới lượt báo mà app đang ở nền: nhớ lại để báo khi người dùng quay lại.
  const boLo = useRef(false);
  const [lanQuayLai, setLanQuayLai] = useState(0);
  const { mutate } = useMutation({
    mutationFn: (id: string) => tinNhanApi.danhDauDaDoc(id),
  });

  // Theo lúc màn được nhìn thấy: màn khác mở đè lên thì hội thoại không còn là "đang mở".
  useFocusEffect(
    useCallback(() => {
      if (!cuocTroChuyenId) return;
      datHoiThoaiDangMo(cuocTroChuyenId);
      setDangThay(true);
      return () => {
        boHoiThoaiDangMo(cuocTroChuyenId);
        setDangThay(false);
      };
    }, [cuocTroChuyenId]),
  );

  useEffect(() => {
    const dangKy = AppState.addEventListener('change', (state) => {
      if (state !== 'active' || !boLo.current) return;
      setLanQuayLai((lan) => lan + 1);
    });
    return () => dangKy.remove();
  }, []);

  useEffect(() => {
    boLo.current = false;
    if (!cuocTroChuyenId || !thuTuTinDenCuoi || !dangThay) return;
    const cho = Math.max(0, GIAN_CACH_DA_XEM_MS - (Date.now() - lanCuoi.current));
    const hen = setTimeout(() => {
      if (AppState.currentState !== 'active') {
        boLo.current = true;
        return;
      }
      lanCuoi.current = Date.now();
      apDaXem(client, cuocTroChuyenId);
      mutate(cuocTroChuyenId);
      void donThongBaoHoiThoaiAsync(cuocTroChuyenId);
    }, cho);
    return () => clearTimeout(hen);
  }, [client, cuocTroChuyenId, thuTuTinDenCuoi, dangThay, lanQuayLai, mutate]);
}

export function useTinNhanActions() {
  const queryClient = useQueryClient();
  const lamMoiDanhSach = () =>
    queryClient.invalidateQueries({ queryKey: tinNhanKeys.all });

  return {
    chapNhan: useMutation({
      mutationFn: (id: string) => tinNhanApi.chapNhanHoiThoai(id),
      onSuccess: lamMoiDanhSach,
      onError: baoLoi,
    }),
    tuChoi: useMutation({
      mutationFn: (id: string) => tinNhanApi.tuChoiHoiThoai(id),
      onSuccess: lamMoiDanhSach,
      onError: baoLoi,
    }),
    thaCamXuc: useMutation({
      mutationFn: ({ tinNhanId, camXuc }: { tinNhanId: string; camXuc: string | null }) =>
        tinNhanApi.thaCamXuc(tinNhanId, camXuc),
      onSuccess: (tin) => apCamXucThayDoi(queryClient, { ...tin, cam_xuc: tin.cam_xuc ?? [] }),
    }),
    thuHoi: useMutation({
      mutationFn: (tinNhanId: string) => tinNhanApi.thuHoi(tinNhanId),
      onSuccess: (tin) => {
        apTinDaGui(queryClient, tin);
        void queryClient.invalidateQueries({ queryKey: tinNhanKeys.hoiThoaiAll() });
      },
      onError: (_loi, tinNhanId) => {
        const tin = queryClient
          .getQueriesData<TinNhan[]>({ queryKey: [...tinNhanKeys.all, 'tin-nhan'] })
          .flatMap(([, ds]) => ds ?? [])
          .find((t) => t.id === tinNhanId);
        if (tin) lamMoiHoiThoai(queryClient, tin.cuoc_tro_chuyen_id);
      },
    }),
  };
}

/** Tổng tin chưa đọc cho chấm trên tab Tin nhắn: hội thoại chính, cộng tin nhắn chờ mình là người nhận. */
export function useTongChuaDoc(): number {
  const chinh = useDanhSachHoiThoai('chinh').data;
  const cho = useDanhSachHoiThoai('cho').data;
  const soChinh = (chinh ?? []).reduce((tong, h) => tong + h.so_chua_doc, 0);
  const soCho = (cho ?? []).filter((h) => !h.la_nguoi_khoi_tao).reduce((tong, h) => tong + h.so_chua_doc, 0);
  return soChinh + soCho;
}
