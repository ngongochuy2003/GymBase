import { useEffect, useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { type Href, useRouter } from 'expo-router';
import { Alert, Keyboard, Pressable, View } from 'react-native';
import { moMan } from '@/shared/navigation';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { Text, TextInput } from '@/components/ui/font-text';
import { FlatList } from '@/components/ui/scroll';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  kieuDongCuocGoi,
  layBoDieuKhienCuocGoi,
  layThongTinThamGia,
  useCuocGoi,
  useCuocGoiDangDienRa,
  type LoaiCuocGoi,
} from '@/features/cuoc-goi';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/ui';
import { UserAvatar } from '@/shared/components/user-avatar';
import { baoThieuQuyen } from '@/shared/quyen/bao-thieu-quyen';
import { palette } from '@/shared/theme/palette';
import { useTheme } from '@/shared/theme/theme';
import { DinhKemSheet, type NguonDinhKem } from '../components/dinh-kem-sheet';
import { NhomChatSheet } from '../components/nhom-chat-sheet';
import { TepDinhKem } from '../components/tep-dinh-kem';
import { ThanhGhiAm } from '../components/thanh-ghi-am';
import { ThaoTacTinSheet } from '../components/thao-tac-tin-sheet';
import { XemTruocTep } from '../components/xem-truoc-tep';
import { chonTep } from '../logic/chon-tep';
import { DO_DAI_TIN_TOI_DA } from '../logic/loi-gui';
import { useNhapTin } from '../logic/nhap-tin';
import { dinhDangGio, nhanNgay, viTriDauNgay } from '../logic/thoi-gian';
import {
  khoaMoi,
  useDatChuong,
  useGuiTinNhan,
  useHoiThoai,
  useHoiThoaiVoiNguoi,
  useIdHoiThoaiMoi,
  useNguoiSapNhan,
  useNoiKhoaDangGui,
  useTaiTinCu,
  useThanhVienNhom,
  useTinDangGui,
  useTinNhanActions,
  useTinNhanTrongHoiThoai,
  useTuDongDaDoc,
} from '../hooks/use-tin-nhan';
import {
  laNhomChat,
  nguoiDaXemTin,
  tenNguoiGui,
  thuTuCuoi,
  tinDaXemCuoi,
} from '../logic/dong-bo-tin';
import type { TepGui, TinDangGui, TinNhan } from '../types';

type Props = {
  cuocTroChuyenId?: string;
  nguoiNhanId?: string;
};

function canhBaoDangBan(batDauDuoc: boolean) {
  if (!batDauDuoc)
    Alert.alert('Đang trong cuộc gọi', 'Hãy kết thúc cuộc gọi hiện tại trước khi gọi tiếp.');
}

type DongChat = { loai: 'tin'; tin: TinNhan } | { loai: 'dang_gui'; tin: TinDangGui };

const TIN_THU_HOI = 'Tin nhắn đã được thu hồi';

/** Các cảm xúc dưới một tin; bấm để thả cùng loại hoặc bỏ của mình. */
function DongCamXuc({ tin, onTha }: { tin: TinNhan; onTha?: (tin: TinNhan, camXuc: string | null) => void }) {
  if (!tin.cam_xuc?.length || tin.da_xoa) return null;
  return (
    <View className="flex-row flex-wrap gap-1">
      {tin.cam_xuc.map((c) => (
        <Pressable
          key={c.cam_xuc}
          disabled={!onTha}
          accessibilityRole="button"
          onPress={() => onTha?.(tin, c.cua_toi ? null : c.cam_xuc)}
          className={`rounded-full border px-2 py-0.5 ${
            c.cua_toi ? 'border-primary bg-secondary' : 'border-border bg-card'
          }`}
        >
          <Text className="text-xs text-foreground">{`${c.cam_xuc} ${c.so_luong}`}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Dòng cuộc gọi (loại `cuoc_goi`): căn giữa, ghi lại kết quả như "Cuộc gọi video 5 phút" hoặc "Cuộc gọi nhỡ". */
function DongCuocGoi({ tin }: { tin: TinNhan }) {
  const { icon, loi } = kieuDongCuocGoi(tin.noi_dung);
  const mau = palette[useColorScheme().colorScheme === 'dark' ? 'dark' : 'light'];
  return (
    <View className="flex-row items-center gap-2 self-center rounded-full border border-border bg-card px-3.5 py-1.5">
      <Ionicons name={icon} size={14} color={loi ? mau.error : mau.muted} />
      <Text className={`text-xs ${loi ? 'text-destructive' : 'text-muted-foreground'}`}>
        {tin.noi_dung}
      </Text>
      <Text className="text-[11px] text-muted-foreground">{dinhDangGio(tin.ngay_gui)}</Text>
    </View>
  );
}

function GioGui({ tin }: { tin: TinNhan }) {
  return <Text className="px-1 text-[11px] text-muted-foreground">{dinhDangGio(tin.ngay_gui)}</Text>;
}

function BongBongTinNhan({
  dong,
  doiPhuongTen,
  doiPhuongAnhId,
  trangThaiCuoi,
  tenNguoiGui,
  chiDoc,
  onMoDaXem,
  onGiu,
  onTha,
  onGuiLai,
  onBo,
}: {
  dong: DongChat;
  doiPhuongTen?: string | null;
  doiPhuongAnhId?: string | null;
  /** Dòng trạng thái dưới tin cuối của tôi, hoặc tin đã xem cuối. */
  trangThaiCuoi?: string;
  /** Có trong Nhóm chat: tên hiện trên tin của người khác. */
  tenNguoiGui?: string;
  /** Nhóm chỉ đọc: không giữ tin để thao tác được. */
  chiDoc?: boolean;
  /** Bấm dòng trạng thái của tôi để xem ai đã xem (chỉ trong nhóm). */
  onMoDaXem?: (tin: TinNhan) => void;
  /** Giữ một tin để thả cảm xúc hoặc thu hồi. */
  onGiu: (tin: TinNhan) => void;
  /** Không có khi hội thoại chưa cho thả cảm xúc. */
  onTha?: (tin: TinNhan, camXuc: string | null) => void;
  onGuiLai: () => void;
  onBo: (maTinNhanClient: string) => void;
}) {
  if (dong.loai === 'dang_gui') {
    const loi = dong.tin.trang_thai === 'loi';
    return (
      <View className="max-w-[78%] items-end gap-1 self-end">
        {dong.tin.tep ? (
          <View className={loi ? 'opacity-60' : 'opacity-80'}>
            <TepDinhKem loai={dong.tin.tep.loai} tep={dong.tin.tep} />
          </View>
        ) : (
          <View
            className={`rounded-2xl bg-primary px-3.5 py-2.5 ${loi ? 'opacity-60' : 'opacity-80'}`}
          >
            <Text className="text-sm leading-5 text-primary-foreground">{dong.tin.noi_dung}</Text>
          </View>
        )}
        {loi ? (
          <Pressable accessibilityRole="button" accessibilityLabel="Gửi lại" onPress={onGuiLai}>
            <Text className="px-1 text-[11px] text-destructive">
              {dong.tin.ly_do
                ? `${dong.tin.ly_do} Bấm để gửi lại`
                : 'Gửi lỗi. Bấm để gửi lại'}
            </Text>
          </Pressable>
        ) : (
          <Text className="px-1 text-[11px] text-muted-foreground">
            {dong.tin.phan_tram && !dong.tin.tep_tin_id
              ? `Đang gửi... ${dong.tin.phan_tram}%`
              : 'Đang gửi...'}
          </Text>
        )}
        {loi ? (
          // Tin có thể lỗi mãi (quá dài, quá hạn mức, sai định dạng): cho bỏ.
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={dong.tin.tep ? 'Bỏ tệp này' : 'Bỏ tin này'}
            onPress={() => onBo(dong.tin.ma_tin_nhan_client)}
          >
            <Text className="px-1 text-[11px] text-muted-foreground">
              {dong.tin.tep ? 'Bỏ tệp này' : 'Bỏ tin này'}
            </Text>
          </Pressable>
        ) : null}
      </View>
    );
  }

  const item = dong.tin;
  if (item.loai_tin_nhan === 'cuoc_goi') return <DongCuocGoi tin={item} />;
  if (item.la_cua_toi) {
    return (
      <View className="max-w-[78%] items-end gap-1 self-end">
        {item.tep_tin_id && item.loai_tep ? (
          <TepDinhKem
            loai={item.loai_tep}
            fileId={item.tep_tin_id}
            onGiu={chiDoc ? undefined : () => onGiu(item)}
          />
        ) : null}
        {item.noi_dung || item.da_xoa ? (
          <Pressable
            disabled={item.da_xoa || chiDoc}
            onLongPress={() => onGiu(item)}
            accessibilityHint={item.da_xoa ? undefined : 'Giữ để thả cảm xúc hoặc thu hồi'}
            className={
              item.da_xoa
                ? 'rounded-2xl border border-border bg-card px-3.5 py-2.5'
                : 'rounded-2xl bg-primary px-3.5 py-2.5'
            }
          >
            <Text
              className={
                item.da_xoa
                  ? 'text-sm italic leading-5 text-muted-foreground'
                  : 'text-sm leading-5 text-primary-foreground'
              }
            >
              {item.da_xoa ? TIN_THU_HOI : item.noi_dung}
            </Text>
          </Pressable>
        ) : null}
        <DongCamXuc tin={item} onTha={onTha} />
        <View className="flex-row items-center">
          <GioGui tin={item} />
          {trangThaiCuoi && onMoDaXem ? (
            <Pressable
              hitSlop={6}
              accessibilityRole="button"
              accessibilityLabel="Xem ai đã xem"
              onPress={() => onMoDaXem(item)}
            >
              <Text className="px-1 text-[11px] text-muted-foreground">{trangThaiCuoi}</Text>
            </Pressable>
          ) : trangThaiCuoi ? (
            <Text className="px-1 text-[11px] text-muted-foreground">{trangThaiCuoi}</Text>
          ) : null}
        </View>
      </View>
    );
  }

  return (
    <View className="max-w-[82%] flex-row items-end gap-2 self-start">
      <UserAvatar
        fileId={doiPhuongAnhId}
        ten={doiPhuongTen}
        sizeClassName="h-7 w-7"
        textClassName="text-xs font-bold text-secondary-foreground"
      />
      <View className="shrink gap-1">
        {tenNguoiGui ? (
          <Text className="px-1 text-[11px] font-semibold text-muted-foreground" numberOfLines={1}>
            {tenNguoiGui}
          </Text>
        ) : null}
        {item.tep_tin_id && item.loai_tep ? (
          <TepDinhKem
            loai={item.loai_tep}
            fileId={item.tep_tin_id}
            onGiu={onTha ? () => onGiu(item) : undefined}
          />
        ) : null}
        {item.noi_dung || item.da_xoa ? (
          <Pressable
            disabled={item.da_xoa || !onTha}
            onLongPress={() => onGiu(item)}
            className="rounded-2xl border border-border bg-card px-3.5 py-2.5"
          >
            <Text
              className={
                item.da_xoa
                  ? 'text-sm italic leading-5 text-muted-foreground'
                  : 'text-sm leading-5 text-card-foreground'
              }
            >
              {item.da_xoa ? TIN_THU_HOI : item.noi_dung}
            </Text>
          </Pressable>
        ) : null}
        <DongCamXuc tin={item} onTha={onTha} />
        <GioGui tin={item} />
      </View>
    </View>
  );
}

export function ChiTietChatScreen({ cuocTroChuyenId, nguoiNhanId }: Props) {
  const router = useRouter();
  const { colors } = useTheme();
  const [moDinhKem, setMoDinhKem] = useState(false);
  const [tepChoGui, setTepChoGui] = useState<TepGui[]>([]);
  const [dangGhiAm, setDangGhiAm] = useState(false);
  const [sheet, setSheet] = useState<
    { loai: 'thanh_vien' } | { loai: 'da_xem'; tin: TinNhan } | null
  >(null);
  // Khóa hàng đợi gửi giữ nguyên suốt vòng đời màn, kể cả khi tin đầu tạo ra hội thoại.
  const khoa = cuocTroChuyenId ?? khoaMoi(nguoiNhanId ?? '');
  const idMoiTao = useIdHoiThoaiMoi(khoa);
  const daCoId = cuocTroChuyenId ?? idMoiTao;
  const voiNguoi = useHoiThoaiVoiNguoi(daCoId ? undefined : nguoiNhanId);
  const activeId = daCoId ?? voiNguoi.data?.id;

  const truyVanHoiThoai = useHoiThoai(activeId);
  const hoiThoai = truyVanHoiThoai.data;
  // Chat 1-1 giữ nháp theo người kia, để mở từ danh sách hay từ hồ sơ vẫn là một nháp.
  const doiPhuongId = nguoiNhanId ?? hoiThoai?.doi_phuong_id;
  const [noiDung, setNoiDung] = useNhapTin(doiPhuongId ? khoaMoi(doiPhuongId) : khoa);
  const truyVanTin = useTinNhanTrongHoiThoai(activeId);
  const tinNhans = truyVanTin.data;
  const nguoiSapNhan = useNguoiSapNhan(activeId || voiNguoi.isLoading ? undefined : nguoiNhanId).data;
  useNoiKhoaDangGui(activeId, hoiThoai?.doi_phuong_id);
  const truyVanLoi = (activeId ? [truyVanTin, truyVanHoiThoai] : [voiNguoi]).filter(
    (q) => q.isError && q.data === undefined,
  );
  const { taiTinCu } = useTaiTinCu(activeId);
  const danhSachTin = useMemo(() => tinNhans ?? [], [tinNhans]);
  const dangGui = useTinDangGui(khoa, danhSachTin);
  const guiTin = useGuiTinNhan(khoa);
  const danhSach = useRef<FlatList<DongChat>>(null);
  const maTinVuaGui = dangGui[dangGui.length - 1]?.ma_tin_nhan_client;
  // Đang xem tin cũ mà gửi tin mới: về đáy để thấy tin vừa gửi.
  useEffect(() => {
    if (maTinVuaGui) danhSach.current?.scrollToOffset({ offset: 0, animated: true });
  }, [maTinVuaGui]);
  const actions = useTinNhanActions();
  const laNhom = laNhomChat(hoiThoai);
  const chiDoc = laNhom && (hoiThoai?.chi_doc ?? false);
  const thanhViens = useThanhVienNhom(activeId, laNhom);
  const datChuong = useDatChuong();
  const trangThaiGoi = useCuocGoi();

  useTuDongDaDoc(activeId, thuTuCuoi(danhSachTin.filter((t) => !t.la_cua_toi && !t.da_xoa)));

  // Nhóm chat không có tin nhắn chờ, chặn hay từ chối: chỉ có "chỉ đọc" khi lộ trình đã đóng.
  const dangCho = !laNhom && hoiThoai?.trang_thai_hoi_thoai === 'dang_cho';
  const biTuChoi = !laNhom && hoiThoai?.trang_thai_hoi_thoai === 'tu_choi';
  const biChan = !laNhom && (hoiThoai?.bi_chan ?? false);
  const laNguoiKhoiTao = hoiThoai?.la_nguoi_khoi_tao ?? true;
  const daGuiTinCho = dangCho && laNguoiKhoiTao && danhSachTin.length + dangGui.length >= 1;
  const khoaNhap = chiDoc || biChan || biTuChoi || (dangCho && !laNguoiKhoiTao) || daGuiTinCho;
  const choPhepMedia =
    !chiDoc &&
    !dangCho &&
    !biChan &&
    !biTuChoi &&
    hoiThoai?.trang_thai_hoi_thoai === 'da_chap_nhan';
  const tenDoiPhuong = hoiThoai?.doi_phuong_ten ?? nguoiSapNhan?.ten_hien_thi;
  const tenHoiThoai = laNhom ? hoiThoai?.ten_nhom : tenDoiPhuong;
  const tatChuong = hoiThoai?.tat_thong_bao ?? false;
  const doiChuong = () => {
    if (activeId) datChuong.mutate({ id: activeId, tat: !tatChuong });
  };

  const doDaiTin = noiDung.trim().length;
  const quaDai = doDaiTin > DO_DAI_TIN_TOI_DA;
  const khongGuiDuoc = khoaNhap || doDaiTin === 0 || quaDai;
  // Đã gửi câu trong ô; gõ tiếp thì gửi được lại. Bấm đôi thì lần hai vẫn thấy câu cũ, vì ô chưa kịp vẽ lại.
  const daGuiCauNay = useRef(false);
  const doiNoiDung = (text: string) => {
    daGuiCauNay.current = false;
    setNoiDung(text);
  };
  const handleGui = () => {
    const text = noiDung.trim();
    if (khongGuiDuoc || daGuiCauNay.current) return;
    daGuiCauNay.current = true;
    setNoiDung('');
    guiTin.gui(dich(), text);
  };

  const [tinDangGiu, setTinDangGiu] = useState<TinNhan | null>(null);
  const tha = (tin: TinNhan, camXuc: string | null) =>
    actions.thaCamXuc.mutate(
      { tinNhanId: tin.id, camXuc },
      { onError: () => Alert.alert('Không thả được cảm xúc', 'Vui lòng thử lại sau.') },
    );

  const dich = () =>
    activeId ? { cuoc_tro_chuyen_id: activeId } : { nguoi_nhan_id: nguoiNhanId };

  const handleDinhKem = async (nguon: NguonDinhKem) => {
    if (nguon === 'ghi_am') {
      if (trangThaiGoi.pha !== 'khong') {
        Alert.alert('Đang trong cuộc gọi', 'Hãy kết thúc cuộc gọi trước khi ghi âm.');
        return;
      }
      setDangGhiAm(true);
      return;
    }
    const { teps, loi, thieuQuyen } = await chonTep(nguon);
    if (loi && thieuQuyen) baoThieuQuyen('Không gửi được', loi);
    else if (loi) Alert.alert('Không gửi được', loi);
    setTepChoGui(teps);
  };
  // Lượt tệp đã gửi: bấm đôi thì lần hai vẫn thấy danh sách cũ, vì ô xem trước chưa kịp vẽ lại.
  const tepVuaGui = useRef<TepGui[] | null>(null);
  const guiTepDaChon = () => {
    if (tepVuaGui.current === tepChoGui) return;
    tepVuaGui.current = tepChoGui;
    setTepChoGui([]);
    tepChoGui.forEach((tep) => guiTin.guiTep(dich(), tep));
  };

  const handleThuHoi = (tin: TinNhan) => {
    Alert.alert(
      'Thu hồi tin nhắn',
      'Mọi người trong cuộc trò chuyện sẽ thấy tin này đã được thu hồi.',
      [
        { text: 'Hủy', style: 'cancel' },
        {
          text: 'Thu hồi',
          style: 'destructive',
          onPress: () =>
            actions.thuHoi.mutate(tin.id, {
              onError: () => Alert.alert('Không thể thu hồi', 'Vui lòng thử lại sau.'),
            }),
        },
      ],
    );
  };

  const choPhepGoi = choPhepMedia && Boolean(activeId && hoiThoai);
  const goi = (loai: LoaiCuocGoi) => {
    if (!activeId || !choPhepGoi) return;
    void layBoDieuKhienCuocGoi()
      .batDau({
        cuocTroChuyenId: activeId,
        tenDoiPhuong: (laNhom ? hoiThoai?.ten_nhom : hoiThoai?.doi_phuong_ten) ?? 'Cuộc gọi',
        loai,
      })
      .then(canhBaoDangBan);
  };

  // Nhóm đang có cuộc gọi: người lỡ chuông, tắt chuông hoặc đã rời bấm Tham gia.
  const cuocNhom = useCuocGoiDangDienRa(activeId, laNhom && !chiDoc).data;
  const thamGia = laNhom ? layThongTinThamGia(cuocNhom, trangThaiGoi) : null;
  const bamThamGia = () => {
    if (!activeId || !thamGia) return;
    void layBoDieuKhienCuocGoi()
      .thamGia({
        maCuocGoi: thamGia.maCuocGoi,
        cuocTroChuyenId: activeId,
        ten: hoiThoai?.ten_nhom ?? 'Cuộc gọi nhóm',
        loai: thamGia.loai,
      })
      .then(canhBaoDangBan);
  };

  const moThongTin = () => {
    if (!activeId) return;
    moMan(router, { pathname: '/thong-tin-chat', params: { id: activeId } } as unknown as Href);
  };

  // Danh sách đảo ngược (mới nhất ở đáy): tin đang gửi nằm dưới cùng, rồi tới tin mới nhất.
  const dongChat = useMemo<DongChat[]>(
    () => [
      ...[...dangGui].reverse().map((tin) => ({ loai: 'dang_gui' as const, tin })),
      ...[...danhSachTin].reverse().map((tin) => ({ loai: 'tin' as const, tin })),
    ],
    [dangGui, danhSachTin],
  );
  const dauNgay = useMemo(() => viTriDauNgay(dongChat.map((d) => d.tin.ngay_gui)), [dongChat]);
  const tinMoiNhatCuaToi = [...danhSachTin].reverse().find((t) => t.la_cua_toi && !t.da_xoa);
  const tinDaXem = laNhom ? undefined : tinDaXemCuoi(danhSachTin, hoiThoai?.doi_phuong_doc_den);
  // "Đã xem" ở tin cuối mà đối phương đã xem; tin mới hơn chưa xem thì dưới nó là "Đã gửi".
  // Trong nhóm, dưới tin cuối của tôi là "Đã xem bởi N" (N là số người đã xem tin đó).
  const trangThaiCuaTin = (id: string): string | undefined => {
    if (dangGui.length > 0) return undefined;
    if (laNhom) {
      if (id !== tinMoiNhatCuaToi?.id) return undefined;
      const soNguoi = nguoiDaXemTin(thanhViens.data ?? [], tinMoiNhatCuaToi).length;
      return soNguoi > 0 ? `Đã xem bởi ${soNguoi}` : 'Đã gửi';
    }
    if (id === tinDaXem?.id) return `Đã xem ${dinhDangGio(hoiThoai?.doi_phuong_doc_den ?? '')}`;
    if (id === tinMoiNhatCuaToi?.id) return 'Đã gửi';
    return undefined;
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom', 'left', 'right']}>
      {/* Header giống Figma */}
      <View className="flex-row items-center gap-2.5 border-b border-border bg-card px-3 py-2.5">
        <Pressable
          hitSlop={8}
          accessibilityLabel="Quay lại"
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center rounded-full"
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>

        <Pressable onPress={moThongTin} className="flex-1 flex-row items-center gap-2.5">
          {laNhom ? (
            <View className="h-10 w-10 items-center justify-center rounded-full bg-secondary">
              <Ionicons name="people" size={20} color={colors.primary} />
            </View>
          ) : (
            <UserAvatar
              fileId={hoiThoai?.doi_phuong_anh_id ?? nguoiSapNhan?.anh_dai_dien_tep_tin_id}
              ten={tenDoiPhuong}
              sizeClassName="h-10 w-10"
            />
          )}
          <View className="flex-1">
            <Text className="text-base font-bold leading-5 text-card-foreground" numberOfLines={2}>
              {tenHoiThoai ?? 'Cuộc trò chuyện'}
            </Text>
            {laNhom ? (
              <Text className="text-xs text-muted-foreground">
                {hoiThoai?.so_thanh_vien ?? 0} thành viên{chiDoc ? ' · Chỉ đọc' : ''}
              </Text>
            ) : (
              <View className="flex-row items-center gap-1">
                <View className="h-2 w-2 rounded-full bg-primary" />
                <Text className="text-xs text-muted-foreground">
                  {dangCho ? 'Tin nhắn chờ' : 'Đang hoạt động'}
                </Text>
              </View>
            )}
          </View>
        </Pressable>

        <View className="flex-row items-center gap-1">
          {laNhom ? (
            <Pressable
              hitSlop={8}
              accessibilityRole="button"
              accessibilityLabel={tatChuong ? 'Bật chuông nhóm' : 'Tắt chuông nhóm'}
              disabled={datChuong.isPending}
              onPress={doiChuong}
              className="h-9 w-9 items-center justify-center rounded-full"
            >
              <Ionicons
                name={tatChuong ? 'notifications-off-outline' : 'notifications-outline'}
                size={21}
                color={colors.text}
              />
            </Pressable>
          ) : null}
          <Pressable
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Gọi thoại"
            disabled={!choPhepGoi}
            onPress={() => goi('thoai')}
            className={`h-9 w-9 items-center justify-center rounded-full ${choPhepGoi ? '' : 'opacity-40'}`}
          >
            <Ionicons name="call-outline" size={20} color={colors.text} />
          </Pressable>
          <Pressable
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Gọi video"
            disabled={!choPhepGoi}
            onPress={() => goi('video')}
            className={`h-9 w-9 items-center justify-center rounded-full ${choPhepGoi ? '' : 'opacity-40'}`}
          >
            <Ionicons name="videocam-outline" size={21} color={colors.text} />
          </Pressable>
          <Pressable
            hitSlop={8}
            accessibilityLabel="Thông tin cuộc trò chuyện"
            onPress={moThongTin}
            className="h-9 w-9 items-center justify-center rounded-full"
          >
            <Ionicons name="information-circle-outline" size={21} color={colors.text} />
          </Pressable>
        </View>
      </View>

      {thamGia ? (
        <View className="flex-row items-center gap-3 border-b border-border bg-card px-4 py-2.5">
          <Ionicons
            name={thamGia.loai === 'video' ? 'videocam' : 'call'}
            size={18}
            color={colors.primary}
          />
          <Text className="flex-1 text-sm text-card-foreground">{thamGia.nhan}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tham gia cuộc gọi nhóm"
            onPress={bamThamGia}
            className="rounded-full bg-primary px-4 py-1.5"
          >
            <Text className="text-xs font-semibold text-primary-foreground">Tham gia</Text>
          </Pressable>
        </View>
      ) : null}

      {dangCho && !laNguoiKhoiTao && activeId ? (
        <View className="gap-2 border-b border-border bg-card px-4 py-3">
          <Text className="text-xs text-muted-foreground">
            Người này chưa là bạn bè. Chấp nhận để trò chuyện trực tiếp và gửi ảnh/video.
          </Text>
          <View className="flex-row gap-2">
            <Pressable
              disabled={actions.chapNhan.isPending}
              onPress={() => actions.chapNhan.mutate(activeId)}
              className="flex-1 items-center rounded-xl bg-primary py-2"
            >
              <Text className="text-xs font-semibold text-primary-foreground">Chấp nhận</Text>
            </Pressable>
            <Pressable
              disabled={actions.tuChoi.isPending}
              onPress={() => actions.tuChoi.mutate(activeId)}
              className="flex-1 items-center rounded-xl border border-border bg-secondary py-2"
            >
              <Text className="text-xs font-semibold text-secondary-foreground">Từ chối</Text>
            </Pressable>
          </View>
        </View>
      ) : null}

      {daGuiTinCho ? (
        <View className="border-b border-border bg-secondary px-4 py-2.5">
          <Text className="text-xs text-secondary-foreground">
            Bạn đã gửi tin nhắn chờ. Chờ đối phương chấp nhận để tiếp tục nhắn tin hoặc gửi
            ảnh/video.
          </Text>
        </View>
      ) : null}

      {biTuChoi && !biChan ? (
        <View className="border-b border-border bg-secondary px-4 py-2.5">
          <Text className="text-xs text-secondary-foreground">
            {laNguoiKhoiTao
              ? 'Cuộc trò chuyện này chưa được chấp nhận nên bạn chưa thể nhắn tiếp.'
              : 'Bạn đã từ chối tin nhắn chờ này.'}
          </Text>
        </View>
      ) : null}

      {biChan ? (
        <View className="border-b border-border bg-secondary px-4 py-2.5">
          <Text className="text-xs text-destructive">
            Không thể liên hệ do có tài khoản đã chặn.
          </Text>
        </View>
      ) : null}

      <KeyboardAvoider className="flex-1">
        <View className="flex-1">
          {voiNguoi.isLoading || truyVanHoiThoai.isLoading || truyVanTin.isLoading ? (
            <View className="flex-1 px-4 pt-4">
              <LoadingState />
            </View>
          ) : (
            <FlatList
              ref={danhSach}
              data={dongChat}
              inverted
              keyboardShouldPersistTaps="handled"
              keyExtractor={(dong) =>
                dong.loai === 'tin' ? dong.tin.id : `dang-gui-${dong.tin.ma_tin_nhan_client}`
              }
              contentContainerClassName="gap-2.5 p-4"
              onEndReached={() => void taiTinCu()}
              onEndReachedThreshold={0.5}
              renderItem={({ item, index }) => (
                <View className="gap-2.5">
                  {dauNgay.has(index) ? (
                    <Text className="self-center text-[11px] text-muted-foreground">
                      {nhanNgay(item.tin.ngay_gui)}
                    </Text>
                  ) : null}
                  <BongBongTinNhan
                    dong={item}
                    doiPhuongTen={
                      laNhom && item.loai === 'tin'
                        ? tenNguoiGui(thanhViens.data, item.tin.nguoi_gui_id)
                        : hoiThoai?.doi_phuong_ten
                    }
                    doiPhuongAnhId={
                      laNhom && item.loai === 'tin'
                        ? (thanhViens.data?.find((tv) => tv.tai_khoan_id === item.tin.nguoi_gui_id)
                            ?.anh_dai_dien_tep_tin_id ?? null)
                        : hoiThoai?.doi_phuong_anh_id
                    }
                    tenNguoiGui={
                      laNhom && item.loai === 'tin'
                        ? tenNguoiGui(thanhViens.data, item.tin.nguoi_gui_id)
                        : undefined
                    }
                    chiDoc={chiDoc}
                    onMoDaXem={laNhom ? (tin) => setSheet({ loai: 'da_xem', tin }) : undefined}
                    trangThaiCuoi={item.loai === 'tin' ? trangThaiCuaTin(item.tin.id) : undefined}
                    onGiu={setTinDangGiu}
                    onTha={choPhepMedia ? tha : undefined}
                    onGuiLai={guiTin.guiLai}
                    onBo={guiTin.bo}
                  />
                </View>
              )}
              ListFooterComponent={
                truyVanLoi.length > 0 ? (
                  <ErrorState
                    message="Không tải được tin nhắn. Kiểm tra mạng rồi thử lại."
                    onRetry={() => truyVanLoi.forEach((q) => void q.refetch())}
                  />
                ) : undefined
              }
              ListEmptyComponent={
                truyVanLoi.length > 0 ? undefined : (
                  // Danh sách đảo ngược nên lật lại phần trống cho đúng chiều.
                  <View className="-scale-y-100">
                    <EmptyState message="Hãy gửi tin nhắn đầu tiên để bắt đầu trò chuyện." />
                  </View>
                )
              }
            />
          )}
        </View>

        {chiDoc ? (
          <View className="border-t border-border bg-secondary px-4 py-3">
            <Text className="text-center text-xs text-secondary-foreground">
              Lộ trình đã kết thúc, nhóm chỉ còn để đọc lại.
            </Text>
          </View>
        ) : dangGhiAm && trangThaiGoi.pha === 'khong' ? (
          <ThanhGhiAm
            onGui={(tep) => guiTin.guiTep(dich(), tep)}
            onDong={() => setDangGhiAm(false)}
          />
        ) : (
          <>
            {quaDai ? (
              <Text accessibilityRole="alert" className="px-4 pt-2 text-xs text-destructive">
                {`Tin nhắn tối đa ${DO_DAI_TIN_TOI_DA} ký tự (đang ${doDaiTin}).`}
              </Text>
            ) : null}
            {/* Thanh nhập tin nhắn giống Figma */}
            <View className="flex-row items-center gap-1.5 border-t border-border bg-card px-2.5 py-2.5">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Đính kèm"
                disabled={!choPhepMedia}
                onPress={() => {
                  Keyboard.dismiss();
                  setMoDinhKem(true);
                }}
                className={`h-9 w-9 items-center justify-center rounded-full ${
                  choPhepMedia ? '' : 'opacity-40'
                }`}
              >
                <Ionicons name="add-circle" size={24} color={colors.primary} />
              </Pressable>

              <View className="flex-1 flex-row items-center rounded-3xl border border-border bg-background px-3 py-1.5">
                <TextInput
                  editable={!khoaNhap}
                  value={noiDung}
                  onChangeText={doiNoiDung}
                  placeholder={
                    biChan || biTuChoi ? 'Không thể nhắn tin' : daGuiTinCho ? 'Đang chờ chấp nhận...' : 'Nhắn tin'
                  }
                  placeholderTextColor={colors.muted}
                  // Cao dần theo số dòng, quá khoảng năm dòng thì cuộn trong ô.
                  className="max-h-32 flex-1 text-sm text-foreground"
                  multiline
                />
              </View>

              <Pressable
                accessibilityLabel="Gửi"
                disabled={khongGuiDuoc}
                onPress={handleGui}
                className="h-9 w-9 items-center justify-center rounded-full"
              >
                <Ionicons
                  name="send"
                  size={19}
                  color={khongGuiDuoc ? colors.muted : colors.primary}
                />
              </Pressable>
            </View>
          </>
        )}
      </KeyboardAvoider>

      <ThaoTacTinSheet
        visible={tinDangGiu !== null}
        daTha={tinDangGiu?.cam_xuc?.find((c) => c.cua_toi)?.cam_xuc}
        onTha={choPhepMedia && tinDangGiu ? (camXuc) => tha(tinDangGiu, camXuc) : undefined}
        onThuHoi={tinDangGiu?.la_cua_toi ? () => handleThuHoi(tinDangGiu) : undefined}
        onClose={() => setTinDangGiu(null)}
      />

      <DinhKemSheet
        visible={moDinhKem}
        onClose={() => setMoDinhKem(false)}
        onChon={(nguon) => void handleDinhKem(nguon)}
      />

      <XemTruocTep
        teps={tepChoGui}
        onBo={(viTri) => setTepChoGui((ds) => ds.filter((_, i) => i !== viTri))}
        onGui={guiTepDaChon}
        onDong={() => setTepChoGui([])}
      />

      {laNhom ? (
        <NhomChatSheet
          visible={sheet !== null}
          onClose={() => setSheet(null)}
          tieuDe={
            sheet?.loai === 'da_xem'
              ? 'Đã xem bởi'
              : `Thành viên (${thanhViens.data?.length ?? hoiThoai?.so_thanh_vien ?? 0})`
          }
          thanhViens={
            sheet?.loai === 'da_xem'
              ? nguoiDaXemTin(thanhViens.data ?? [], sheet.tin)
              : thanhViens.data
          }
          dangTai={thanhViens.isLoading}
          loi={thanhViens.isError}
          onThuLai={() => void thanhViens.refetch()}
          khiRong="Chưa có ai xem tin này."
          chuong={
            sheet?.loai === 'thanh_vien'
              ? { tat: tatChuong, onDoi: doiChuong, dangDoi: datChuong.isPending }
              : undefined
          }
        />
      ) : null}
    </SafeAreaView>
  );
}
