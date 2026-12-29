import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { uploadMultipartFile } from '@/shared/file/file-uploader';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient, type QueryClient } from '@tanstack/react-query';
import { tinNhanApi } from '../api/tin-nhan-api';
import { gopTin, SO_HOI_THOAI_MOT_TRANG } from '../logic/dong-bo-tin';
import {
  apCamXucThayDoi,
  apDaXem,
  apTatThongBao,
  apTinDaGui,
  datHoiThoaiDangMo,
  SO_TIN_MOT_TRANG,
  taiBuHoiThoai,
  tinNhanKeys,
} from '../logic/dong-bo-cache';
import { taoKhoDangGui } from '../logic/kho-dang-gui';
import type { CuocTroChuyen, NhomHoiThoai, TepGui, TinDangGui, TinNhan } from '../types';

export { tinNhanKeys };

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

/** Xóa tin chưa gửi khi đăng xuất, để phiên sau không gửi nhầm. */
export function xoaTinDangGui() {
  khoDangGui.xoaTatCa();
}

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

export function useHoiThoai(id?: string) {
  return useQuery({
    queryKey: tinNhanKeys.hoiThoai(id ?? ''),
    queryFn: () => tinNhanApi.layHoiThoai(id!),
    enabled: Boolean(id),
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
    onError: (_loi, { id, tat }) => apTatThongBao(client, id, !tat),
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
    } finally {
      setDangTai(false);
    }
  }, [client, cuocTroChuyenId, dangTai, conTinCu]);
  return { taiTinCu, dangTai, conTinCu };
}

/** Tin của tôi chưa được server xác nhận trong `khoa` (id hội thoại, hoặc `moi:<người nhận>` khi chưa có hội thoại). */
export function useTinDangGui(khoa: string): readonly TinDangGui[] {
  return useSyncExternalStore(
    khoDangGui.nghe,
    () => khoDangGui.lay(khoa),
    () => khoDangGui.lay(khoa),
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
  const { mutate } = useMutation({
    mutationFn: (id: string) => tinNhanApi.danhDauDaDoc(id),
  });

  useEffect(() => {
    if (!cuocTroChuyenId) return;
    datHoiThoaiDangMo(cuocTroChuyenId);
    return () => datHoiThoaiDangMo(null);
  }, [cuocTroChuyenId]);

  useEffect(() => {
    if (!cuocTroChuyenId || !thuTuTinDenCuoi) return;
    const cho = Math.max(0, GIAN_CACH_DA_XEM_MS - (Date.now() - lanCuoi.current));
    const hen = setTimeout(() => {
      if (AppState.currentState !== 'active') return;
      lanCuoi.current = Date.now();
      apDaXem(client, cuocTroChuyenId);
      mutate(cuocTroChuyenId);
    }, cho);
    return () => clearTimeout(hen);
  }, [client, cuocTroChuyenId, thuTuTinDenCuoi, mutate]);
}

export function useTinNhanActions() {
  const queryClient = useQueryClient();
  const lamMoiDanhSach = () =>
    queryClient.invalidateQueries({ queryKey: tinNhanKeys.all });

  return {
    chapNhan: useMutation({
      mutationFn: (id: string) => tinNhanApi.chapNhanHoiThoai(id),
      onSuccess: lamMoiDanhSach,
    }),
    tuChoi: useMutation({
      mutationFn: (id: string) => tinNhanApi.tuChoiHoiThoai(id),
      onSuccess: lamMoiDanhSach,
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
