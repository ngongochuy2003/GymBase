import { useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import * as ImagePicker from 'expo-image-picker';
import { type Href, Redirect, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Alert, Image, Keyboard, Modal, Pressable, View } from 'react-native';
import { moMan } from '@/shared/navigation';
import { CongTac } from '@/shared/components/cong-tac';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { Text, TextInput } from '@/components/ui/font-text';
import { ScrollView } from '@/components/ui/scroll';
import { SafeAreaView } from 'react-native-safe-area-context';
import { toApiError } from '@/core/api/api-error';
import { SelectField, type SelectOption } from '@/shared/components/select-field';
import { Button, ErrorState, LoadingState } from '@/shared/components/ui';
import { UploadError, uploadMultipartFile } from '@/shared/file/file-uploader';
import type { FilePurpose } from '@/shared/file/file.types';
import { useFileUrl } from '@/shared/components/user-avatar';
import { useDanhMuc } from '@/shared/hooks/use-danh-muc';
import { useHoiBoThayDoi } from '@/shared/hooks/use-hoi-bo-thay-doi';
import { useTheme } from '@/shared/theme/theme';
import { baoToast } from '@/shared/ui-kit';
import {
  type ChungChiThanhTichItem,
  type HoSo,
  type HoSoLuuInput,
  laChuaCoHoSo,
  profileApi,
} from '../api/profile-api';
import { useCuonToiO } from '../hooks/use-cuon-toi-o';
import {
  formatNgaySinhInput,
  parseNgaySinh,
  tinhTuoi,
  toIsoNgaySinh,
  TUOI_LON_NHAT,
  TUOI_NHO_NHAT,
} from '../schemas/personal-info-schema';
import { LUAT_CAN_NANG, LUAT_CHIEU_CAO, loiSo, parseSo } from '../schemas/profile-detail-schema';
import {
  chuanHoaWebsite,
  loiNamCap,
  MUC_CHUNG_CHI,
  parseLienKet,
  serializeLienKet,
  TEN_CHUYEN_MON_MAC_DINH,
  useTepXem,
} from '../utils/ho-so-helpers';

/** Các ô có thể báo lỗi, theo thứ tự từ trên xuống; tên trùng trường của API để gắn được lỗi server trả về. */
const O_CO_LOI = [
  'ten_hien_thi',
  'ten_nguoi_dung',
  'gioi_thieu',
  'chuyen_mon',
  'muc_tieu_tap_luyen',
  'trinh_do_tap',
  'ngay_sinh',
  'chieu_cao_cm',
  'can_nang_kg',
  'lien_ket',
] as const;
type OCoLoi = (typeof O_CO_LOI)[number];
type LoiForm = Partial<Record<OCoLoi, string>>;

const KHOI_CHUNG_CHI = 'khoi_chung_chi';
const DAU_CHU = { start: 0, end: 0 };

// TODO(HO_SO): thêm lại "Bạn bè" (`ban_be`) khi server nhận chế độ này; hiện server trả 400 nên cả hồ sơ không lưu được.
const CHE_DO_OPTIONS: { key: 'cong_khai' | 'ban_be' | 'rieng_tu'; label: string }[] = [
  { key: 'cong_khai', label: 'Công khai' },
  { key: 'rieng_tu', label: 'Riêng tư' },
];

const KINH_NGHIEM_SO_OPTIONS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 15, 20];

/** Số từ API sang chữ trong ô nhập, dùng dấu phẩy thập phân và giữ đủ chữ số. */
const soSangO = (so: number | null | undefined) => (so == null ? '' : String(so).replace('.', ','));

function LoiO({ chu, className = '' }: { chu?: string; className?: string }) {
  return chu ? (
    <Text accessibilityRole="alert" className={`text-xs text-destructive ${className}`}>
      {chu}
    </Text>
  ) : null;
}

function isoSangDdMmYyyy(iso?: string | null): string {
  if (!iso) return '';
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(iso.trim());
  if (!match) return '';
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function kiemTraNgaySinhText(text: string): string | null {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const date = parseNgaySinh(trimmed);
  if (!date) return 'Ngày sinh chưa đúng, ví dụ 20/05/1998.';
  const now = new Date();
  if (date > now) return 'Ngày sinh không được ở tương lai.';
  const tuoi = tinhTuoi(date, now);
  if (tuoi < TUOI_NHO_NHAT || tuoi > TUOI_LON_NHAT) {
    return `Tuổi phải từ ${TUOI_NHO_NHAT} đến ${TUOI_LON_NHAT}.`;
  }
  return null;
}

type ChungChiFormState = {
  id: string;
  ten: string;
  noi_cap: string;
  nam: string;
  tep_tin_id?: string | null;
  localUri?: string;
};

async function chonVaTaiAnh(
  purpose: FilePurpose,
  pickerOptions?: { allowsEditing?: boolean; aspect?: [number, number] },
): Promise<{ file_id: string; uri: string } | null> {
  const quyen = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!quyen.granted) {
    Alert.alert('Thiếu quyền', 'GymBase cần quyền truy cập thư viện ảnh để chọn ảnh.');
    return null;
  }

  const allowsEditing = pickerOptions?.allowsEditing ?? true;
  const ketQua = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    allowsEditing,
    ...(allowsEditing && pickerOptions?.aspect ? { aspect: pickerOptions.aspect } : {}),
    quality: 0.9,
  });
  const asset = ketQua.canceled ? undefined : ketQua.assets[0];
  if (!asset?.uri) return null;

  const options =
    asset.mimeType || asset.fileName
      ? { contentType: asset.mimeType ?? undefined, fileName: asset.fileName ?? undefined }
      : undefined;

  const uploaded = options
    ? await uploadMultipartFile(asset.uri, purpose, options)
    : await uploadMultipartFile(asset.uri, purpose);

  return { file_id: uploaded.file_id, uri: asset.uri };
}

function TheChungChiSua({
  item,
  localUri,
  onOptions,
}: {
  item: ChungChiThanhTichItem;
  localUri?: string;
  onOptions: () => void;
}) {
  const { colors } = useTheme();
  const { url: remoteUrl, laAnh } = useTepXem(localUri ? undefined : item.tep_tin_id);
  const previewUri = localUri ?? (laAnh ? remoteUrl : undefined);

  return (
    <View className="flex-row items-center gap-3 rounded-2xl border border-border bg-background p-3">
      {previewUri ? (
        <Image
          source={{ uri: previewUri }}
          resizeMode="cover"
          className="h-14 w-20 rounded-xl bg-secondary"
        />
      ) : (
        <View className="h-14 w-20 items-center justify-center rounded-xl bg-secondary">
          <Ionicons
            name={laAnh ? 'ribbon-outline' : 'document-text-outline'}
            size={24}
            color={colors.primary}
          />
        </View>
      )}
      <View className="flex-1 gap-0.5">
        <Text className="text-sm font-bold text-foreground" numberOfLines={1}>
          {item.ten}
        </Text>
        {item.noi_cap ? (
          <Text className="text-xs text-muted-foreground" numberOfLines={1}>
            Cấp bởi: {item.noi_cap}
          </Text>
        ) : null}
        {item.nam ? <Text className="text-xs text-muted-foreground">{item.nam}</Text> : null}
      </View>
      <Pressable
        hitSlop={8}
        accessibilityLabel="Tùy chọn chứng chỉ"
        onPress={onOptions}
        className="h-8 w-8 items-center justify-center rounded-full"
      >
        <Ionicons name="ellipsis-horizontal" size={18} color={colors.muted} />
      </Pressable>
    </View>
  );
}

function AnhChungChiModalPreview({
  localUri,
  tepTinId,
  uploading,
  onPick,
  onRemove,
}: {
  localUri?: string;
  tepTinId?: string | null;
  uploading: boolean;
  onPick: () => void;
  onRemove: () => void;
}) {
  const { colors } = useTheme();
  const { url: remoteUrl, laAnh } = useTepXem(localUri ? undefined : tepTinId);
  const previewUri = localUri ?? remoteUrl;

  if (!tepTinId && !localUri) {
    return (
      <Pressable
        disabled={uploading}
        onPress={onPick}
        className="flex-row items-center justify-center gap-2 rounded-xl border border-dashed border-primary bg-secondary py-3"
      >
        {uploading ? (
          <ActivityIndicator size="small" color={colors.primary} />
        ) : (
          <Ionicons name="image-outline" size={18} color={colors.primary} />
        )}
        <Text className="text-xs font-semibold text-primary">Tải lên ảnh chứng chỉ</Text>
      </Pressable>
    );
  }

  return (
    <View className="gap-2">
      <View className="relative h-40 w-full items-center justify-center overflow-hidden rounded-xl border border-border bg-secondary">
        {!laAnh ? (
          <Ionicons name="document-text-outline" size={40} color={colors.primary} />
        ) : previewUri ? (
          <Image source={{ uri: previewUri }} resizeMode="contain" className="h-full w-full" />
        ) : (
          <ActivityIndicator size="small" color={colors.primary} />
        )}
        <Pressable
          accessibilityLabel="Xóa ảnh chứng chỉ"
          onPress={onRemove}
          className="absolute right-2 top-2 h-7 w-7 items-center justify-center rounded-full bg-black/65"
        >
          <Ionicons name="close" size={16} color="white" />
        </Pressable>
      </View>

      <View className="flex-row gap-2">
        <Pressable
          disabled={uploading}
          onPress={onPick}
          className="flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-border bg-card py-2"
        >
          {uploading ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Ionicons name="image-outline" size={16} color={colors.primary} />
          )}
          <Text className="text-xs font-semibold text-primary">Đổi ảnh khác</Text>
        </Pressable>
        <Pressable
          disabled={uploading}
          onPress={onRemove}
          className="flex-row items-center justify-center gap-1.5 rounded-xl border border-destructive/40 bg-card px-3.5 py-2"
        >
          <Ionicons name="trash-outline" size={16} color={colors.error} />
          <Text className="text-xs font-semibold text-destructive">Xóa ảnh</Text>
        </Pressable>
      </View>
    </View>
  );
}

function ChinhSuaHoSoForm({ hoSo }: { hoSo: HoSo }) {
  const router = useRouter();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const { muc } = useLocalSearchParams<{ muc?: string }>();
  const { cuonRef, ghiViTri, cuonToi } = useCuonToiO();
  const daToiMuc = useRef(false);

  const [avatarFileId, setAvatarFileId] = useState<string | null>(
    hoSo.anh_dai_dien_tep_tin_id ?? null,
  );
  const [avatarLocalUri, setAvatarLocalUri] = useState<string | undefined>();
  const [coverFileId, setCoverFileId] = useState<string | null>(hoSo.anh_bia_tep_tin_id ?? null);
  const [coverLocalUri, setCoverLocalUri] = useState<string | undefined>();
  const [uploadingMedia, setUploadingMedia] = useState<'avatar' | 'cover' | null>(null);

  const remoteAvatarUrl = useFileUrl(avatarLocalUri ? undefined : avatarFileId);
  const remoteCoverUrl = useFileUrl(coverLocalUri ? undefined : coverFileId);

  const [tenHienThi, setTenHienThi] = useState(hoSo.ten_hien_thi);
  const [tenNguoiDung, setTenNguoiDung] = useState(hoSo.ten_nguoi_dung ?? '');
  const [gioiThieu, setGioiThieu] = useState(hoSo.gioi_thieu ?? '');

  const [loaiNguoiDung, setLoaiNguoiDung] = useState<string>(hoSo.loai_nguoi_dung);
  const [chuyenMon, setChuyenMon] = useState<string[]>(hoSo.chuyen_mon ?? []);
  const [moChonChuyenMon, setMoChonChuyenMon] = useState(false);

  const [kinhNghiem, setKinhNghiem] = useState<number>(hoSo.so_nam_kinh_nghiem ?? 0);
  const [moChonKinhNghiem, setMoChonKinhNghiem] = useState(false);
  const [dayOnline, setDayOnline] = useState(
    hoSo.hinh_thuc_huan_luyen === 'online' ||
      hoSo.hinh_thuc_huan_luyen === 'ca_hai' ||
      !hoSo.hinh_thuc_huan_luyen,
  );
  const [dayOffline, setDayOffline] = useState(
    hoSo.hinh_thuc_huan_luyen === 'offline' ||
      hoSo.hinh_thuc_huan_luyen === 'ca_hai' ||
      !hoSo.hinh_thuc_huan_luyen,
  );

  const [maTinh, setMaTinh] = useState<string | null>(
    hoSo.khu_vuc_cap_tren ?? hoSo.khu_vuc_hoat_dong ?? null,
  );
  const [maPhuong, setMaPhuong] = useState<string | null>(
    hoSo.khu_vuc_cap_tren ? (hoSo.khu_vuc_hoat_dong ?? null) : null,
  );

  const [mucTieuTapLuyen, setMucTieuTapLuyen] = useState(hoSo.muc_tieu_tap_luyen ?? '');
  const [trinhDoTap, setTrinhDoTap] = useState(hoSo.trinh_do_tap ?? '');

  const [ngaySinh, setNgaySinh] = useState(() => isoSangDdMmYyyy(hoSo.ngay_sinh));
  const [moChonNgaySinh, setMoChonNgaySinh] = useState(false);
  const namHienTai = new Date().getFullYear();
  const [pickerNgay, setPickerNgay] = useState(15);
  const [pickerThang, setPickerThang] = useState(6);
  const [pickerNam, setPickerNam] = useState(namHienTai - 25);
  const [chieuCao, setChieuCao] = useState(() => soSangO(hoSo.chi_so_co_the?.chieu_cao_cm));
  const [canNang, setCanNang] = useState(() => soSangO(hoSo.chi_so_co_the?.can_nang_kg));

  const lienKetBanDau = useMemo(() => parseLienKet(hoSo.lien_ket), [hoSo.lien_ket]);
  const [instagram, setInstagram] = useState(lienKetBanDau.instagram);
  const [tiktok, setTiktok] = useState(lienKetBanDau.tiktok);
  const [website, setWebsite] = useState(lienKetBanDau.website);
  const [dangGoWebsite, setDangGoWebsite] = useState(false);

  const [chungChiList, setChungChiList] = useState<ChungChiThanhTichItem[]>(
    hoSo.chung_chi_thanh_tich ?? [],
  );
  const [localChungChiUris, setLocalChungChiUris] = useState<Record<string, string>>({});
  const [chungChiModal, setChungChiModal] = useState<ChungChiFormState | null>(null);
  const [chungChiActionItem, setChungChiActionItem] = useState<ChungChiThanhTichItem | null>(null);
  const [uploadingChungChi, setUploadingChungChi] = useState(false);

  const [cheDoHienThi, setCheDoHienThi] = useState<'cong_khai' | 'ban_be' | 'rieng_tu'>(
    hoSo.che_do_hien_thi ?? 'cong_khai',
  );
  const [moChonCheDo, setMoChonCheDo] = useState(false);
  const [choPhepKetBan, setChoPhepKetBan] = useState(hoSo.cho_phep_ket_ban ?? true);
  const [choPhepTheoDoi, setChoPhepTheoDoi] = useState(hoSo.cho_phep_theo_doi ?? true);
  const [congKhaiChiSo, setCongKhaiChiSo] = useState(hoSo.cong_khai_chi_so ?? false);

  const [dirty, setDirty] = useState(false);
  const { thoat, thoatSauKhiLuu } = useHoiBoThayDoi(dirty);
  const [loi, setLoi] = useState<LoiForm>({});
  const [loiLuu, setLoiLuu] = useState<string | null>(null);

  const datLoi = (o: OCoLoi, chu: string | null) =>
    setLoi((cu) => ({ ...cu, [o]: chu ?? undefined }));
  /** Đánh dấu form đã đổi; sửa ô nào thì bỏ câu lỗi của ô đó. */
  const daSua = (o?: OCoLoi) => {
    setDirty(true);
    if (o) datLoi(o, null);
  };
  /** Hiện lỗi dưới từng ô rồi cuộn tới ô lỗi đầu tiên; đóng bàn phím để không che dòng lỗi. */
  const baoLoi = (moi: LoiForm) => {
    setLoi(moi);
    const dau = O_CO_LOI.find((o) => moi[o]);
    if (!dau) return;
    Keyboard.dismiss();
    cuonToi(dau);
  };

  const danhMucCha = useDanhMuc(['khu_vuc', 'chuyen_mon_pt', 'muc_tieu_tap_luyen', 'trinh_do_tap']);
  const danhMucPhuong = useDanhMuc(['khu_vuc'], {
    maCapTren: maTinh ?? undefined,
    enabled: Boolean(maTinh),
  });

  const mucTieuOptions = useMemo<SelectOption[]>(
    () => danhMucCha.items('muc_tieu_tap_luyen').map((x) => ({ ma: x.ma, ten: x.ten })),
    [danhMucCha],
  );
  const trinhDoOptions = useMemo<SelectOption[]>(
    () => danhMucCha.items('trinh_do_tap').map((x) => ({ ma: x.ma, ten: x.ten })),
    [danhMucCha],
  );

  const tinhOptions = useMemo<SelectOption[]>(
    () => danhMucCha.items('khu_vuc').map((x) => ({ ma: x.ma, ten: x.ten })),
    [danhMucCha],
  );
  const phuongOptions = useMemo<SelectOption[]>(
    () => danhMucPhuong.items('khu_vuc').map((x) => ({ ma: x.ma, ten: x.ten })),
    [danhMucPhuong],
  );

  const chuyenMonOptions = useMemo(() => {
    const items = danhMucCha.items('chuyen_mon_pt');
    if (items.length > 0) return items.map((x) => ({ ma: x.ma, ten: x.ten }));
    return Object.entries(TEN_CHUYEN_MON_MAC_DINH).map(([ma, ten]) => ({ ma, ten }));
  }, [danhMucCha]);

  const chuyenMonTenMap = useMemo(() => {
    const map: Record<string, string> = { ...TEN_CHUYEN_MON_MAC_DINH };
    for (const item of danhMucCha.items('chuyen_mon_pt')) {
      map[item.ma] = item.ten;
    }
    return map;
  }, [danhMucCha]);

  const laPt = loaiNguoiDung === 'pt' || loaiNguoiDung === 'ca_hai';
  const laHocVien = loaiNguoiDung === 'hoc_vien' || loaiNguoiDung === 'ca_hai';

  /** Mở thẳng màn này thì không có màn trước để quay về. */
  const roiMan = (quayVe: () => void) => {
    if (router.canGoBack()) quayVe();
    else router.replace('/profile');
  };

  const luuMutation = useMutation({
    mutationFn: (input: HoSoLuuInput) => profileApi.save(input),
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['ho-so-chinh-chu'] });
      await queryClient.invalidateQueries({ queryKey: ['ho-so-cong-khai'] });
      baoToast('Đã lưu hồ sơ.');
      roiMan(thoatSauKhiLuu);
    },
    onError: (err) => {
      const { message, fieldErrors } = toApiError(err);
      const loiO: LoiForm = {};
      for (const o of O_CO_LOI) if (fieldErrors[o]?.[0]) loiO[o] = fieldErrors[o][0];
      baoLoi(loiO);
      // Lỗi ở trường không có ô để hiện thì nói ngay trên nút Lưu.
      const loiKhac = Object.entries(fieldErrors).find(([o]) => !(o in loiO))?.[1][0];
      if (loiKhac || Object.keys(loiO).length === 0) setLoiLuu(loiKhac ?? message);
    },
  });

  const handleChonAnh = async (loai: 'avatar' | 'cover') => {
    setUploadingMedia(loai);
    try {
      const result =
        loai === 'avatar'
          ? await chonVaTaiAnh('avatar', { allowsEditing: true, aspect: [1, 1] })
          : await chonVaTaiAnh('post', { allowsEditing: false });
      if (!result) return;
      if (loai === 'avatar') {
        setAvatarFileId(result.file_id);
        setAvatarLocalUri(result.uri);
      } else {
        setCoverFileId(result.file_id);
        setCoverLocalUri(result.uri);
      }
      setDirty(true);
    } catch (err) {
      Alert.alert(
        'Tải ảnh thất bại',
        err instanceof UploadError ? err.message : 'Không tải được ảnh lên. Vui lòng thử lại.',
      );
    } finally {
      setUploadingMedia(null);
    }
  };

  const handleChonAnhChungChi = async (id: string) => {
    setUploadingChungChi(true);
    try {
      const uploaded = await chonVaTaiAnh('post', { allowsEditing: false });
      if (!uploaded) return;
      // Trong lúc tải người dùng có thể đã gõ thêm, đóng hộp hoặc mở chứng chỉ khác.
      setChungChiModal((cu) =>
        cu?.id === id ? { ...cu, tep_tin_id: uploaded.file_id, localUri: uploaded.uri } : cu,
      );
    } catch (err) {
      Alert.alert(
        'Tải ảnh thất bại',
        err instanceof UploadError ? err.message : 'Vui lòng thử lại.',
      );
    } finally {
      setUploadingChungChi(false);
    }
  };

  const toggleChuyenMon = (ma: string) => {
    daSua('chuyen_mon');
    if (chuyenMon.includes(ma)) {
      setChuyenMon(chuyenMon.filter((x) => x !== ma));
      return;
    }
    if (chuyenMon.length >= 3) {
      Alert.alert('Giới hạn chuyên môn', 'Bạn chỉ có thể chọn tối đa 3 chuyên môn.');
      return;
    }
    setChuyenMon([...chuyenMon, ma]);
  };

  const toggleHinhThuc = (loai: 'online' | 'offline') => {
    setDirty(true);
    if (loai === 'online') {
      if (dayOnline && !dayOffline) return;
      setDayOnline(!dayOnline);
    } else {
      if (dayOffline && !dayOnline) return;
      setDayOffline(!dayOffline);
    }
  };

  const handleLuuChungChiModal = () => {
    if (!chungChiModal) return;
    if (!chungChiModal.ten.trim() || !chungChiModal.noi_cap.trim()) {
      Alert.alert('Thiếu thông tin', 'Vui lòng nhập tên chứng chỉ và đơn vị cấp.');
      return;
    }
    if (!chungChiModal.tep_tin_id) {
      Alert.alert('Thiếu ảnh chứng chỉ', 'Vui lòng tải lên ảnh chứng chỉ trước khi xác nhận.');
      return;
    }

    const loiNam = loiNamCap(chungChiModal.nam, namHienTai);
    if (loiNam) {
      Alert.alert('Năm cấp chưa đúng', loiNam);
      return;
    }

    const item: ChungChiThanhTichItem = {
      id: chungChiModal.id,
      ten: chungChiModal.ten.trim(),
      noi_cap: chungChiModal.noi_cap.trim(),
      nam: chungChiModal.nam.trim() || null,
      tep_tin_id: chungChiModal.tep_tin_id ?? null,
    };

    setChungChiList((prev) => {
      const exists = prev.some((x) => x.id === item.id);
      return exists ? prev.map((x) => (x.id === item.id ? item : x)) : [...prev, item];
    });
    if (chungChiModal.localUri) {
      const uri = chungChiModal.localUri;
      setLocalChungChiUris((prev) => ({ ...prev, [item.id]: uri }));
    }
    setDirty(true);
    setChungChiModal(null);
  };

  const handleLuu = () => {
    setLoiLuu(null);
    // Server bắt buộc số đo với học viên; PT để trống được nhưng đã nhập thì phải đủ cả hai.
    const coSoDo = laHocVien || chieuCao.trim() !== '' || canNang.trim() !== '';
    const websiteGui = chuanHoaWebsite(website);
    const loiMoi: LoiForm = {
      ten_hien_thi: tenHienThi.trim() ? undefined : 'Vui lòng nhập họ và tên hiển thị.',
      // Để trống thì server giữ tên cũ, nên không báo "Đã lưu" như thể đã xóa.
      ten_nguoi_dung:
        hoSo.ten_nguoi_dung && !tenNguoiDung.trim() ? 'Vui lòng nhập tên người dùng.' : undefined,
      chuyen_mon:
        laPt && chuyenMon.length === 0 ? 'Vui lòng chọn ít nhất 1 chuyên môn PT.' : undefined,
      muc_tieu_tap_luyen:
        laHocVien && !mucTieuTapLuyen ? 'Vui lòng chọn mục tiêu tập luyện.' : undefined,
      trinh_do_tap: laHocVien && !trinhDoTap ? 'Vui lòng chọn trình độ tập.' : undefined,
      ngay_sinh: kiemTraNgaySinhText(ngaySinh) ?? undefined,
      chieu_cao_cm: coSoDo ? loiSo(chieuCao, LUAT_CHIEU_CAO) : undefined,
      can_nang_kg: coSoDo ? loiSo(canNang, LUAT_CAN_NANG) : undefined,
      lien_ket: websiteGui === null ? 'Website chưa đúng, ví dụ https://gymbase.vn.' : undefined,
    };
    baoLoi(loiMoi);
    if (websiteGui === null || O_CO_LOI.some((o) => loiMoi[o])) return;

    const hinhThucHuanLuyen: 'online' | 'offline' | 'ca_hai' =
      dayOnline && dayOffline ? 'ca_hai' : dayOnline ? 'online' : 'offline';

    const khuVucMoi = maPhuong || maTinh || hoSo.khu_vuc_hoat_dong || undefined;
    const lienKetJson = serializeLienKet({ instagram, tiktok, website: websiteGui });
    const ngaySinhIso = ngaySinh.trim() ? toIsoNgaySinh(ngaySinh.trim()) : undefined;

    const payload: HoSoLuuInput = {
      loai_nguoi_dung: loaiNguoiDung,
      ten_hien_thi: tenHienThi.trim(),
      ten_nguoi_dung: tenNguoiDung.trim().replace(/^@+/, '') || undefined,
      gioi_thieu: gioiThieu.trim() || undefined,
      khu_vuc_hoat_dong: khuVucMoi,
      ngay_sinh: ngaySinhIso,
      gioi_tinh: hoSo.gioi_tinh ?? undefined,
      anh_dai_dien_tep_tin_id: avatarFileId ?? undefined,
      anh_bia_tep_tin_id: coverFileId ?? undefined,
      lien_ket: lienKetJson ?? '',
      cong_khai_chi_so: congKhaiChiSo,
      cho_phep_ket_ban: choPhepKetBan,
      cho_phep_theo_doi: choPhepTheoDoi,
      che_do_hien_thi: cheDoHienThi,
      chieu_cao_cm: coSoDo ? parseSo(chieuCao) : undefined,
      can_nang_kg: coSoDo ? parseSo(canNang) : undefined,
      ...(laHocVien
        ? {
            muc_tieu_tap_luyen: mucTieuTapLuyen,
            trinh_do_tap: trinhDoTap,
          }
        : {}),
      ...(laPt
        ? {
            chuyen_mon: chuyenMon,
            so_nam_kinh_nghiem: kinhNghiem,
            hinh_thuc_huan_luyen: hinhThucHuanLuyen,
            chung_chi_tep_tin_id: hoSo.chung_chi?.file_id,
            chung_chi_thanh_tich: chungChiList,
          }
        : {}),
    };

    luuMutation.mutate(payload);
  };

  const coverDisplayUri = coverLocalUri ?? remoteCoverUrl;
  const avatarDisplayUri = avatarLocalUri ?? remoteAvatarUrl;
  const chuCaiDau = tenHienThi.trim().charAt(0).toUpperCase() || '?';
  const cheDoLabel = CHE_DO_OPTIONS.find((x) => x.key === cheDoHienThi)?.label ?? 'Công khai';

  return (
    <>
      {/* Header giống Figma */}
      <View className="flex-row items-center justify-between px-4 py-3">
        <Pressable
          hitSlop={8}
          accessibilityLabel="Quay lại"
          onPress={() => roiMan(thoat)}
          className="h-9 w-9 items-center justify-center rounded-full"
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text className="text-lg font-bold text-foreground">Chỉnh sửa trang cá nhân</Text>
        <View className="h-9 w-9" />
      </View>

      <KeyboardAvoider className="flex-1">
        <ScrollView
          ref={cuonRef}
          keyboardShouldPersistTaps="handled"
          contentContainerClassName="gap-4 px-4 pb-10"
        >
          {/* Ảnh bìa + Avatar */}
          <View>
            <View className="relative h-32 w-full items-center justify-center overflow-hidden rounded-2xl bg-secondary">
              {coverDisplayUri ? (
                <Image
                  source={{ uri: coverDisplayUri }}
                  resizeMode="cover"
                  className="absolute inset-0 h-full w-full"
                />
              ) : (
                <Ionicons name="barbell-outline" size={40} color={colors.muted} />
              )}
              <Pressable
                disabled={uploadingMedia !== null}
                onPress={() => void handleChonAnh('cover')}
                className="absolute bottom-2.5 right-2.5 z-20 flex-row items-center gap-1.5 rounded-full bg-black/60 px-3 py-1.5"
              >
                {uploadingMedia === 'cover' ? (
                  <ActivityIndicator size="small" color="white" />
                ) : (
                  <Ionicons name="camera-outline" size={14} color="white" />
                )}
                <Text className="text-xs font-semibold text-white">Đổi ảnh bìa</Text>
              </Pressable>
            </View>

            <View pointerEvents="box-none" className="-mt-10 self-start px-2">
              <Pressable
                disabled={uploadingMedia !== null}
                onPress={() => void handleChonAnh('avatar')}
                className="relative h-20 w-20"
              >
                {/* Biểu tượng máy ảnh nằm ngoài khung cắt tròn, không thì mất góc. */}
                <View className="h-20 w-20 items-center justify-center overflow-hidden rounded-full border-4 border-background bg-card">
                  {uploadingMedia === 'avatar' ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : avatarDisplayUri ? (
                    <Image
                      source={{ uri: avatarDisplayUri }}
                      resizeMode="cover"
                      className="h-full w-full"
                    />
                  ) : (
                    <Text className="text-2xl font-bold text-card-foreground">{chuCaiDau}</Text>
                  )}
                </View>
                <View className="absolute bottom-0 right-0 h-6 w-6 items-center justify-center rounded-full border border-border bg-card">
                  <Ionicons name="camera-outline" size={13} color={colors.text} />
                </View>
              </Pressable>
            </View>
          </View>

          {/* Thông tin cơ bản */}
          <View
            onLayout={ghiViTri('khoi_co_ban')}
            className="gap-3 rounded-2xl border border-border bg-card p-4"
          >
            <Text className="text-base font-bold text-card-foreground">Thông tin cơ bản</Text>

            <View onLayout={ghiViTri('ten_hien_thi', 'khoi_co_ban')} className="gap-1">
              <Text className="text-xs font-semibold text-foreground">
                Họ và tên <Text className="text-destructive">*</Text>
              </Text>
              <TextInput
                value={tenHienThi}
                onChangeText={(v) => {
                  setTenHienThi(v);
                  daSua('ten_hien_thi');
                }}
                placeholder="Nhập họ và tên"
                placeholderTextColor={colors.muted}
                className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
              />
              <LoiO chu={loi.ten_hien_thi} />
            </View>

            <View onLayout={ghiViTri('ten_nguoi_dung', 'khoi_co_ban')} className="gap-1">
              <Text className="text-xs font-semibold text-foreground">
                Tên người dùng <Text className="text-destructive">*</Text>
              </Text>
              <View className="flex-row items-center rounded-xl border border-border bg-background px-3">
                <Text className="text-sm text-muted-foreground">@</Text>
                <TextInput
                  value={tenNguoiDung}
                  onChangeText={(v) => {
                    setTenNguoiDung(v.replace(/^@+/, ''));
                    daSua('ten_nguoi_dung');
                  }}
                  autoCapitalize="none"
                  autoCorrect={false}
                  placeholder="minhkhoi.fit"
                  placeholderTextColor={colors.muted}
                  className="flex-1 py-2.5 pl-1 text-sm text-foreground"
                />
              </View>
              <LoiO chu={loi.ten_nguoi_dung} />
            </View>

            <View onLayout={ghiViTri('gioi_thieu', 'khoi_co_ban')} className="gap-1">
              <Text className="text-xs font-semibold text-foreground">
                Giới thiệu <Text className="text-destructive">*</Text>
              </Text>
              <TextInput
                value={gioiThieu}
                onChangeText={(v) => {
                  setGioiThieu(v.slice(0, 160));
                  daSua('gioi_thieu');
                }}
                multiline
                maxLength={160}
                placeholder="Giới thiệu ngắn về bản thân..."
                placeholderTextColor={colors.muted}
                className="min-h-[84px] rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
              />
              <Text className="text-right text-[11px] text-muted-foreground">
                {gioiThieu.length}/160
              </Text>
              <LoiO chu={loi.gioi_thieu} />
            </View>
          </View>

          {/* Vai trò & chuyên môn */}
          <View
            onLayout={ghiViTri('khoi_vai_tro')}
            className="gap-3 rounded-2xl border border-border bg-card p-4"
          >
            <Text className="text-base font-bold text-card-foreground">Vai trò & chuyên môn</Text>

            <View className="gap-1.5">
              <Text className="text-xs font-medium text-muted-foreground">Vai trò</Text>
              <View className="flex-row gap-2">
                <Pressable
                  onPress={() => {
                    if (!laPt) {
                      setLoaiNguoiDung('pt');
                      setDirty(true);
                    }
                  }}
                  className={`flex-auto flex-row items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 ${
                    laPt ? 'bg-primary' : 'border border-border bg-background'
                  }`}
                >
                  <Ionicons
                    name={laPt ? 'checkmark-circle' : 'ellipse-outline'}
                    size={16}
                    color={laPt ? colors.onPrimary : colors.muted}
                  />
                  <Text
                    className={`shrink text-center text-xs font-semibold ${
                      laPt ? 'text-primary-foreground' : 'text-foreground'
                    }`}
                  >
                    PT (Huấn luyện viên)
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() => {
                    if (laPt) {
                      setLoaiNguoiDung('hoc_vien');
                      setDirty(true);
                    }
                  }}
                  className={`flex-auto flex-row items-center justify-center gap-1.5 rounded-xl px-2 py-2.5 ${
                    !laPt ? 'bg-primary' : 'border border-border bg-background'
                  }`}
                >
                  <Ionicons
                    name={!laPt ? 'checkmark-circle' : 'ellipse-outline'}
                    size={16}
                    color={!laPt ? colors.onPrimary : colors.muted}
                  />
                  <Text
                    className={`shrink text-center text-xs font-semibold ${
                      !laPt ? 'text-primary-foreground' : 'text-foreground'
                    }`}
                  >
                    Học viên
                  </Text>
                </Pressable>
              </View>
            </View>

            {laPt ? (
              <View onLayout={ghiViTri('chuyen_mon', 'khoi_vai_tro')} className="gap-1.5">
                <Text className="text-xs font-medium text-muted-foreground">
                  Chuyên môn (tối đa 3)
                </Text>
                <Pressable
                  onPress={() => setMoChonChuyenMon(true)}
                  className="flex-row items-center justify-between rounded-xl border border-border bg-background px-3 py-2"
                >
                  <View className="flex-1 flex-row flex-wrap gap-1.5">
                    {chuyenMon.length === 0 ? (
                      <Text className="py-1 text-sm text-muted-foreground">Chọn chuyên môn...</Text>
                    ) : (
                      chuyenMon.map((ma) => (
                        <Pressable
                          key={ma}
                          onPress={() => toggleChuyenMon(ma)}
                          className="flex-row items-center gap-1 rounded-full bg-primary/15 px-2.5 py-1"
                        >
                          <Text className="text-xs font-semibold text-primary">
                            {chuyenMonTenMap[ma] ?? ma}
                          </Text>
                          <Ionicons name="close" size={12} color={colors.primary} />
                        </Pressable>
                      ))
                    )}
                  </View>
                  <Ionicons name="chevron-down" size={18} color={colors.muted} />
                </Pressable>
                <LoiO chu={loi.chuyen_mon} />
              </View>
            ) : null}
          </View>

          {/* Thông tin nghề nghiệp (dành cho PT) */}
          {laPt ? (
            <View className="gap-3.5 rounded-2xl border border-border bg-card p-4">
              <Text className="text-base font-bold text-card-foreground">
                Thông tin nghề nghiệp (dành cho PT)
              </Text>

              <View className="flex-row items-center justify-between gap-3">
                <Text className="text-sm text-foreground">Kinh nghiệm</Text>
                <Pressable
                  onPress={() => setMoChonKinhNghiem(true)}
                  className="min-w-[150px] flex-row items-center justify-between rounded-xl border border-border bg-background px-3 py-2"
                >
                  <Text className="text-sm font-medium text-foreground">{kinhNghiem} năm</Text>
                  <Ionicons name="chevron-down" size={16} color={colors.muted} />
                </Pressable>
              </View>

              <View className="gap-2">
                <Text className="text-xs font-medium text-muted-foreground">
                  Hình thức huấn luyện
                </Text>
                <View className="flex-row items-center gap-6">
                  <Pressable
                    onPress={() => toggleHinhThuc('online')}
                    className="flex-row items-center gap-2"
                  >
                    <Ionicons
                      name={dayOnline ? 'checkbox' : 'square-outline'}
                      size={20}
                      color={dayOnline ? colors.primary : colors.muted}
                    />
                    <Text className="text-sm font-medium text-foreground">Online</Text>
                  </Pressable>

                  <Pressable
                    onPress={() => toggleHinhThuc('offline')}
                    className="flex-row items-center gap-2"
                  >
                    <Ionicons
                      name={dayOffline ? 'checkbox' : 'square-outline'}
                      size={20}
                      color={dayOffline ? colors.primary : colors.muted}
                    />
                    <Text className="text-sm font-medium text-foreground">Offline</Text>
                  </Pressable>
                </View>
              </View>

              <View className="gap-2">
                <Text className="text-xs font-medium text-muted-foreground">Khu vực hoạt động</Text>
                <View className="flex-row gap-2">
                  <View className="flex-1">
                    <SelectField
                      label="Tỉnh/Thành phố"
                      hideLabel
                      searchable
                      triggerClassName="min-h-[42px] px-3"
                      valueClassName="text-[13px]"
                      value={maTinh}
                      options={tinhOptions}
                      loading={danhMucCha.isPending}
                      onChange={(val) => {
                        setMaTinh(val);
                        setMaPhuong(null);
                        setDirty(true);
                      }}
                      placeholder="Tỉnh/Thành phố"
                    />
                  </View>
                  <View className="flex-1">
                    <SelectField
                      label="Phường/Xã"
                      hideLabel
                      searchable
                      triggerClassName="min-h-[42px] px-3"
                      valueClassName="text-[13px]"
                      value={maPhuong}
                      options={phuongOptions}
                      loading={danhMucPhuong.isPending}
                      onChange={(val) => {
                        setMaPhuong(val);
                        setDirty(true);
                      }}
                      placeholder="Phường/Xã"
                      disabled={!maTinh}
                    />
                  </View>
                </View>
              </View>
            </View>
          ) : null}

          {/* Thông tin tập luyện (dành cho Học viên) */}
          {laHocVien ? (
            <View
              onLayout={ghiViTri('khoi_tap_luyen')}
              className="gap-3 rounded-2xl border border-border bg-card p-4"
            >
              <Text className="text-base font-bold text-card-foreground">
                Thông tin tập luyện (Học viên)
              </Text>
              <View onLayout={ghiViTri('muc_tieu_tap_luyen', 'khoi_tap_luyen')}>
                <SelectField
                  label="Mục tiêu tập luyện"
                  value={mucTieuTapLuyen || null}
                  options={mucTieuOptions}
                  loading={danhMucCha.isPending}
                  onChange={(val) => {
                    setMucTieuTapLuyen(val);
                    daSua('muc_tieu_tap_luyen');
                  }}
                  placeholder="Chọn mục tiêu tập luyện"
                  error={loi.muc_tieu_tap_luyen}
                />
              </View>
              <View onLayout={ghiViTri('trinh_do_tap', 'khoi_tap_luyen')}>
                <SelectField
                  label="Trình độ tập"
                  value={trinhDoTap || null}
                  options={trinhDoOptions}
                  loading={danhMucCha.isPending}
                  onChange={(val) => {
                    setTrinhDoTap(val);
                    daSua('trinh_do_tap');
                  }}
                  placeholder="Chọn trình độ tập"
                  error={loi.trinh_do_tap}
                />
              </View>
            </View>
          ) : null}

          {/* Thông tin cá nhân (tùy chọn) */}
          <View
            onLayout={ghiViTri('khoi_ca_nhan')}
            className="gap-3 rounded-2xl border border-border bg-card p-4"
          >
            <Text className="text-base font-bold text-card-foreground">
              Thông tin cá nhân (tùy chọn)
            </Text>

            <View onLayout={ghiViTri('ngay_sinh', 'khoi_ca_nhan')} className="gap-1">
              <View className="flex-row items-center justify-between gap-3">
                <View className="min-w-28 flex-row items-center gap-2">
                  <Ionicons name="calendar-outline" size={16} color={colors.muted} />
                  <Text className="text-sm text-foreground">Ngày sinh</Text>
                </View>
                <View className="flex-1 flex-row items-center rounded-xl border border-border bg-background px-3">
                  <TextInput
                    value={ngaySinh}
                    onChangeText={(v) => {
                      const formatted = formatNgaySinhInput(v);
                      setNgaySinh(formatted);
                      daSua('ngay_sinh');
                      if (formatted.length === 10) {
                        datLoi('ngay_sinh', kiemTraNgaySinhText(formatted));
                      }
                    }}
                    onBlur={() => datLoi('ngay_sinh', kiemTraNgaySinhText(ngaySinh))}
                    keyboardType="number-pad"
                    maxLength={10}
                    placeholder="dd/MM/yyyy"
                    placeholderTextColor={colors.muted}
                    className="flex-1 py-2 text-sm text-foreground"
                  />
                  <Pressable
                    hitSlop={8}
                    accessibilityLabel="Chọn ngày tháng năm sinh"
                    onPress={() => {
                      const parsed = parseNgaySinh(ngaySinh);
                      if (parsed) {
                        setPickerNgay(parsed.getDate());
                        setPickerThang(parsed.getMonth() + 1);
                        setPickerNam(parsed.getFullYear());
                      }
                      setMoChonNgaySinh(true);
                    }}
                  >
                    <Ionicons name="calendar" size={18} color={colors.primary} />
                  </Pressable>
                </View>
              </View>
              <LoiO chu={loi.ngay_sinh} className="pl-[124px]" />
            </View>

            <View onLayout={ghiViTri('chieu_cao_cm', 'khoi_ca_nhan')} className="gap-1">
              <View className="flex-row items-center justify-between gap-3">
                <View className="min-w-28 flex-row items-center gap-2">
                  <Ionicons name="resize-outline" size={16} color={colors.muted} />
                  <Text className="text-sm text-foreground">Chiều cao</Text>
                </View>
                <View className="flex-1 flex-row items-center rounded-xl border border-border bg-background px-3">
                  <TextInput
                    value={chieuCao}
                    onChangeText={(v) => {
                      setChieuCao(v);
                      daSua('chieu_cao_cm');
                    }}
                    keyboardType="decimal-pad"
                    placeholder="175"
                    placeholderTextColor={colors.muted}
                    className="flex-1 py-2 text-sm text-foreground"
                  />
                  <Text className="text-xs text-muted-foreground">cm</Text>
                </View>
              </View>
              <LoiO chu={loi.chieu_cao_cm} className="pl-[124px]" />
            </View>

            <View onLayout={ghiViTri('can_nang_kg', 'khoi_ca_nhan')} className="gap-1">
              <View className="flex-row items-center justify-between gap-3">
                <View className="min-w-28 flex-row items-center gap-2">
                  <Ionicons name="speedometer-outline" size={16} color={colors.muted} />
                  <Text className="text-sm text-foreground">Cân nặng</Text>
                </View>
                <View className="flex-1 flex-row items-center rounded-xl border border-border bg-background px-3">
                  <TextInput
                    value={canNang}
                    onChangeText={(v) => {
                      setCanNang(v);
                      daSua('can_nang_kg');
                    }}
                    keyboardType="decimal-pad"
                    placeholder="68"
                    placeholderTextColor={colors.muted}
                    className="flex-1 py-2 text-sm text-foreground"
                  />
                  <Text className="text-xs text-muted-foreground">kg</Text>
                </View>
              </View>
              <LoiO chu={loi.can_nang_kg} className="pl-[124px]" />
            </View>
          </View>

          {/* Liên kết & liên hệ */}
          <View
            onLayout={ghiViTri('khoi_lien_ket')}
            className="gap-3 rounded-2xl border border-border bg-card p-4"
          >
            <Text className="text-base font-bold text-card-foreground">Liên kết & liên hệ</Text>

            <View className="flex-row items-center gap-3">
              <View className="min-w-28 flex-row items-center gap-2">
                <Ionicons name="logo-instagram" size={16} color={colors.muted} />
                <Text className="text-sm text-foreground">Instagram</Text>
              </View>
              <TextInput
                value={instagram}
                onChangeText={(v) => {
                  setInstagram(v);
                  setDirty(true);
                }}
                autoCapitalize="none"
                placeholder="minhkhoi.fit"
                placeholderTextColor={colors.muted}
                className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </View>

            <View className="flex-row items-center gap-3">
              <View className="min-w-28 flex-row items-center gap-2">
                <Ionicons name="logo-tiktok" size={16} color={colors.muted} />
                <Text className="text-sm text-foreground">TikTok</Text>
              </View>
              <TextInput
                value={tiktok}
                onChangeText={(v) => {
                  setTiktok(v);
                  setDirty(true);
                }}
                autoCapitalize="none"
                placeholder="minhkhoi.fit"
                placeholderTextColor={colors.muted}
                className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
              />
            </View>

            <View onLayout={ghiViTri('lien_ket', 'khoi_lien_ket')} className="gap-1">
              <View className="flex-row items-center gap-3">
                <View className="min-w-28 flex-row items-center gap-2">
                  <Ionicons name="globe-outline" size={16} color={colors.muted} />
                  <Text className="text-sm text-foreground">Website</Text>
                </View>
                <TextInput
                  value={website}
                  onChangeText={(v) => {
                    setWebsite(v);
                    daSua('lien_ket');
                  }}
                  // Địa chỉ dài hơn ô thì khi không gõ hiện phần đầu. Android mặc định cuộn tới cuối chữ.
                  selection={dangGoWebsite ? undefined : DAU_CHU}
                  onFocus={() => setDangGoWebsite(true)}
                  onBlur={() => setDangGoWebsite(false)}
                  autoCapitalize="none"
                  autoCorrect={false}
                  keyboardType="url"
                  placeholder="https://..."
                  placeholderTextColor={colors.muted}
                  className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-sm text-foreground"
                />
              </View>
              <LoiO chu={loi.lien_ket} className="pl-[124px]" />
            </View>
          </View>

          {/* Chứng chỉ & thành tích (dành cho PT) */}
          {laPt ? (
            <View
              onLayout={(e) => {
                ghiViTri(KHOI_CHUNG_CHI)(e);
                if (muc !== MUC_CHUNG_CHI || daToiMuc.current) return;
                daToiMuc.current = true;
                cuonToi(KHOI_CHUNG_CHI, false);
              }}
              className="gap-3 rounded-2xl border border-border bg-card p-4"
            >
              <Text className="text-base font-bold text-card-foreground">
                Chứng chỉ & thành tích
              </Text>

              {chungChiList.map((item) => (
                <TheChungChiSua
                  key={item.id}
                  item={item}
                  localUri={localChungChiUris[item.id]}
                  onOptions={() => setChungChiActionItem(item)}
                />
              ))}

              <Pressable
                onPress={() =>
                  setChungChiModal({
                    id: `cc-${Date.now()}`,
                    ten: '',
                    noi_cap: '',
                    nam: '',
                  })
                }
                className="flex-row items-center justify-center gap-1.5 rounded-xl bg-secondary py-3"
              >
                <Ionicons name="add" size={18} color={colors.primary} />
                <Text className="text-sm font-semibold text-primary">
                  Thêm chứng chỉ / thành tích
                </Text>
              </Pressable>
            </View>
          ) : null}

          {/* Cài đặt hiển thị */}
          <View className="gap-3 rounded-2xl border border-border bg-card p-4">
            <Text className="text-base font-bold text-card-foreground">Cài đặt hiển thị</Text>

            <Pressable
              onPress={() => setMoChonCheDo(true)}
              className="flex-row items-center justify-between border-b border-border pb-3"
            >
              <View className="flex-row items-center gap-2.5">
                <Ionicons name="lock-closed-outline" size={18} color={colors.text} />
                <Text className="text-sm text-foreground">Quyền riêng tư hồ sơ</Text>
              </View>
              <View className="flex-row items-center gap-1">
                <Text className="text-sm text-muted-foreground">{cheDoLabel}</Text>
                <Ionicons name="chevron-forward" size={16} color={colors.muted} />
              </View>
            </Pressable>

            <View className="flex-row items-center justify-between border-b border-border pb-3">
              <View className="flex-1 flex-row items-center gap-2.5">
                <Ionicons name="person-add-outline" size={18} color={colors.text} />
                <Text className="flex-1 text-sm text-foreground">
                  Cho phép nhận lời mời kết bạn
                </Text>
              </View>
              <CongTac
                nhan="Cho phép nhận lời mời kết bạn"
                bat={choPhepKetBan}
                onDoi={(v) => {
                  setChoPhepKetBan(v);
                  setDirty(true);
                }}
              />
            </View>

            <View className="flex-row items-center justify-between border-b border-border pb-3">
              <View className="flex-1 flex-row items-center gap-2.5">
                <Ionicons name="radio-outline" size={18} color={colors.text} />
                <Text className="flex-1 text-sm text-foreground">Cho phép người khác theo dõi</Text>
              </View>
              <CongTac
                nhan="Cho phép người khác theo dõi"
                bat={choPhepTheoDoi}
                onDoi={(v) => {
                  setChoPhepTheoDoi(v);
                  setDirty(true);
                }}
              />
            </View>

            <View className="flex-row items-center justify-between">
              <View className="flex-1 flex-row items-center gap-2.5">
                <Ionicons name="body-outline" size={18} color={colors.text} />
                <Text className="flex-1 text-sm text-foreground">
                  Công khai chiều cao, cân nặng và tiến độ
                </Text>
              </View>
              <CongTac
                nhan="Công khai chiều cao, cân nặng và tiến độ"
                bat={congKhaiChiSo}
                onDoi={(v) => {
                  setCongKhaiChiSo(v);
                  setDirty(true);
                }}
              />
            </View>
          </View>

          {loiLuu ? (
            <View className="rounded-xl border border-destructive bg-card p-3">
              <Text accessibilityRole="alert" className="text-sm text-destructive">
                {loiLuu}
              </Text>
            </View>
          ) : null}

          <Button
            label={luuMutation.isPending ? 'Đang lưu...' : 'Lưu thay đổi'}
            onPress={handleLuu}
            disabled={luuMutation.isPending || uploadingMedia !== null}
          />

          {/* Để dưới và cách xa nút Lưu cho khỏi bấm nhầm. */}
          <Pressable
            accessibilityRole="button"
            onPress={() => moMan(router, '/xoa-tai-khoan' as Href)}
            className="mt-12 flex-row items-center justify-center gap-2 rounded-2xl border border-destructive/40 bg-card py-3"
          >
            <Ionicons name="trash-outline" size={18} color={colors.error} />
            <Text className="text-sm font-semibold text-destructive">Xóa tài khoản</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoider>

      {/* Modal chọn chuyên môn PT */}
      <Modal
        visible={moChonChuyenMon}
        transparent
        animationType="slide"
        onRequestClose={() => setMoChonChuyenMon(false)}
      >
        <Pressable
          onPress={() => setMoChonChuyenMon(false)}
          className="flex-1 justify-end bg-black/40"
        >
          <Pressable className="max-h-[70%] rounded-t-3xl bg-background px-5 pb-8 pt-5">
            <View className="flex-row items-center justify-between pb-3">
              <Text className="text-lg font-bold text-foreground">Chọn chuyên môn (tối đa 3)</Text>
              <Pressable onPress={() => setMoChonChuyenMon(false)}>
                <Text className="text-sm font-bold text-primary">Xong</Text>
              </Pressable>
            </View>
            <ScrollView contentContainerClassName="gap-2">
              {chuyenMonOptions.map((opt) => {
                const selected = chuyenMon.includes(opt.ma);
                return (
                  <Pressable
                    key={opt.ma}
                    onPress={() => toggleChuyenMon(opt.ma)}
                    className={`flex-row items-center justify-between rounded-xl border p-3 ${
                      selected ? 'border-primary bg-primary/10' : 'border-border bg-card'
                    }`}
                  >
                    <Text
                      className={`text-sm font-semibold ${
                        selected ? 'text-primary' : 'text-card-foreground'
                      }`}
                    >
                      {opt.ten}
                    </Text>
                    <Ionicons
                      name={selected ? 'checkmark-circle' : 'ellipse-outline'}
                      size={20}
                      color={selected ? colors.primary : colors.muted}
                    />
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal chọn kinh nghiệm */}
      <Modal
        visible={moChonKinhNghiem}
        transparent
        animationType="slide"
        onRequestClose={() => setMoChonKinhNghiem(false)}
      >
        <Pressable
          onPress={() => setMoChonKinhNghiem(false)}
          className="flex-1 justify-end bg-black/40"
        >
          <Pressable className="max-h-[60%] rounded-t-3xl bg-background px-5 pb-8 pt-5">
            <Text className="pb-3 text-lg font-bold text-foreground">Số năm kinh nghiệm</Text>
            <ScrollView contentContainerClassName="gap-2">
              {KINH_NGHIEM_SO_OPTIONS.map((nam) => {
                const selected = kinhNghiem === nam;
                return (
                  <Pressable
                    key={nam}
                    onPress={() => {
                      setKinhNghiem(nam);
                      setDirty(true);
                      setMoChonKinhNghiem(false);
                    }}
                    className={`flex-row items-center justify-between rounded-xl border p-3 ${
                      selected ? 'border-primary bg-primary/10' : 'border-border bg-card'
                    }`}
                  >
                    <Text
                      className={`text-sm font-semibold ${
                        selected ? 'text-primary' : 'text-card-foreground'
                      }`}
                    >
                      {nam} năm
                    </Text>
                    {selected ? (
                      <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                    ) : null}
                  </Pressable>
                );
              })}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal chọn quyền riêng tư hồ sơ */}
      <Modal
        visible={moChonCheDo}
        transparent
        animationType="slide"
        onRequestClose={() => setMoChonCheDo(false)}
      >
        <Pressable onPress={() => setMoChonCheDo(false)} className="flex-1 justify-end bg-black/40">
          <Pressable className="rounded-t-3xl bg-background px-5 pb-8 pt-5">
            <Text className="pb-3 text-lg font-bold text-foreground">Quyền riêng tư hồ sơ</Text>
            <View className="gap-2">
              {CHE_DO_OPTIONS.map((opt) => {
                const selected = cheDoHienThi === opt.key;
                return (
                  <Pressable
                    key={opt.key}
                    onPress={() => {
                      setCheDoHienThi(opt.key);
                      setDirty(true);
                      setMoChonCheDo(false);
                    }}
                    className={`flex-row items-center justify-between rounded-xl border p-3.5 ${
                      selected ? 'border-primary bg-primary/10' : 'border-border bg-card'
                    }`}
                  >
                    <Text
                      className={`text-sm font-semibold ${
                        selected ? 'text-primary' : 'text-card-foreground'
                      }`}
                    >
                      {opt.label}
                    </Text>
                    {selected ? (
                      <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
                    ) : null}
                  </Pressable>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal thêm / sửa chứng chỉ */}
      <Modal
        visible={chungChiModal !== null}
        transparent
        animationType="slide"
        onRequestClose={() => setChungChiModal(null)}
      >
        <KeyboardAvoider className="flex-1">
          <Pressable
            onPress={() => setChungChiModal(null)}
            className="flex-1 justify-end bg-black/40"
          >
            <Pressable className="rounded-t-3xl bg-background px-5 pb-8 pt-5">
              <Text className="pb-3 text-lg font-bold text-foreground">
                Thêm / sửa chứng chỉ & thành tích
              </Text>
              {chungChiModal ? (
                <View className="gap-3">
                  <View className="gap-1">
                    <Text className="text-xs font-medium text-muted-foreground">
                      Tên chứng chỉ *
                    </Text>
                    <TextInput
                      value={chungChiModal.ten}
                      onChangeText={(v) => setChungChiModal({ ...chungChiModal, ten: v })}
                      placeholder="VD: Chứng chỉ HLV Thể hình quốc gia"
                      placeholderTextColor={colors.muted}
                      className="rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground"
                    />
                  </View>
                  <View className="gap-1">
                    <Text className="text-xs font-medium text-muted-foreground">Cấp bởi *</Text>
                    <TextInput
                      value={chungChiModal.noi_cap}
                      onChangeText={(v) => setChungChiModal({ ...chungChiModal, noi_cap: v })}
                      placeholder="VD: Liên đoàn Thể hình Việt Nam"
                      placeholderTextColor={colors.muted}
                      className="rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground"
                    />
                  </View>
                  <View className="gap-1">
                    <Text className="text-xs font-medium text-muted-foreground">Năm</Text>
                    <TextInput
                      value={chungChiModal.nam}
                      onChangeText={(v) => setChungChiModal({ ...chungChiModal, nam: v })}
                      keyboardType="number-pad"
                      maxLength={4}
                      placeholder="VD: 2023"
                      placeholderTextColor={colors.muted}
                      className="rounded-xl border border-border bg-card px-3 py-2.5 text-sm text-foreground"
                    />
                  </View>

                  <AnhChungChiModalPreview
                    localUri={chungChiModal.localUri}
                    tepTinId={chungChiModal.tep_tin_id}
                    uploading={uploadingChungChi}
                    onRemove={() =>
                      setChungChiModal({
                        ...chungChiModal,
                        tep_tin_id: null,
                        localUri: undefined,
                      })
                    }
                    onPick={() => void handleChonAnhChungChi(chungChiModal.id)}
                  />

                  <View className="mt-2 flex-row gap-2">
                    <Pressable
                      onPress={() => setChungChiModal(null)}
                      className="flex-1 items-center rounded-xl border border-border bg-card py-3"
                    >
                      <Text className="text-sm font-semibold text-foreground">Hủy</Text>
                    </Pressable>
                    <Pressable
                      onPress={handleLuuChungChiModal}
                      className="flex-1 items-center rounded-xl bg-primary py-3"
                    >
                      <Text className="text-sm font-semibold text-primary-foreground">
                        Xác nhận
                      </Text>
                    </Pressable>
                  </View>
                </View>
              ) : null}
            </Pressable>
          </Pressable>
        </KeyboardAvoider>
      </Modal>

      {/* Modal tùy chọn cho chứng chỉ (Chỉnh sửa / Xóa) */}
      <Modal
        visible={chungChiActionItem !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setChungChiActionItem(null)}
      >
        <Pressable
          onPress={() => setChungChiActionItem(null)}
          className="flex-1 justify-end bg-black/40"
        >
          <Pressable className="gap-2 rounded-t-3xl bg-background px-5 pb-8 pt-5">
            {chungChiActionItem ? (
              <>
                <Text className="pb-1 text-base font-bold text-foreground" numberOfLines={1}>
                  {chungChiActionItem.ten}
                </Text>
                <Pressable
                  onPress={() => {
                    const item = chungChiActionItem;
                    setChungChiActionItem(null);
                    setChungChiModal({
                      id: item.id,
                      ten: item.ten,
                      noi_cap: item.noi_cap,
                      nam: item.nam ?? '',
                      tep_tin_id: item.tep_tin_id,
                      localUri: localChungChiUris[item.id],
                    });
                  }}
                  className="flex-row items-center gap-2.5 rounded-xl border border-border bg-card p-3.5"
                >
                  <Ionicons name="pencil-outline" size={18} color={colors.text} />
                  <Text className="text-sm font-semibold text-foreground">Chỉnh sửa thông tin</Text>
                </Pressable>
                <Pressable
                  onPress={() => {
                    const id = chungChiActionItem.id;
                    setChungChiActionItem(null);
                    setChungChiList((prev) => prev.filter((x) => x.id !== id));
                    setDirty(true);
                  }}
                  className="flex-row items-center gap-2.5 rounded-xl border border-destructive/40 bg-card p-3.5"
                >
                  <Ionicons name="trash-outline" size={18} color={colors.error} />
                  <Text className="text-sm font-semibold text-destructive">Xóa chứng chỉ</Text>
                </Pressable>
                <Pressable
                  onPress={() => setChungChiActionItem(null)}
                  className="mt-1 items-center rounded-xl border border-border bg-background py-3"
                >
                  <Text className="text-sm font-semibold text-muted-foreground">Hủy</Text>
                </Pressable>
              </>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Modal chọn Ngày / Tháng / Năm sinh */}
      <Modal
        visible={moChonNgaySinh}
        transparent
        animationType="slide"
        onRequestClose={() => setMoChonNgaySinh(false)}
      >
        <Pressable
          onPress={() => setMoChonNgaySinh(false)}
          className="flex-1 justify-end bg-black/40"
        >
          <Pressable className="max-h-[65%] rounded-t-3xl bg-background px-5 pb-8 pt-5">
            <View className="flex-row items-center justify-between pb-3">
              <Text className="text-lg font-bold text-foreground">Chọn ngày sinh</Text>
              <Pressable
                onPress={() => {
                  const maxDay = new Date(pickerNam, pickerThang, 0).getDate();
                  const safeDay = Math.min(pickerNgay, maxDay);
                  const formatted = `${String(safeDay).padStart(2, '0')}/${String(pickerThang).padStart(2, '0')}/${pickerNam}`;
                  const loi = kiemTraNgaySinhText(formatted);
                  if (loi) {
                    datLoi('ngay_sinh', loi);
                    return;
                  }
                  setNgaySinh(formatted);
                  daSua('ngay_sinh');
                  setMoChonNgaySinh(false);
                }}
              >
                <Text className="text-sm font-bold text-primary">Xong</Text>
              </Pressable>
            </View>

            <View className="h-56 flex-row gap-2">
              {/* Cột Ngày */}
              <ScrollView className="flex-1 rounded-xl border border-border bg-card p-1.5">
                {Array.from(
                  { length: new Date(pickerNam, pickerThang, 0).getDate() },
                  (_, i) => i + 1,
                ).map((d) => {
                  const active = pickerNgay === d;
                  return (
                    <Pressable
                      key={d}
                      onPress={() => setPickerNgay(d)}
                      className={`items-center rounded-lg py-2 ${active ? 'bg-primary' : ''}`}
                    >
                      <Text
                        className={`text-sm font-semibold ${
                          active ? 'text-primary-foreground' : 'text-card-foreground'
                        }`}
                      >
                        Ngày {d}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Cột Tháng */}
              <ScrollView className="flex-1 rounded-xl border border-border bg-card p-1.5">
                {Array.from({ length: 12 }, (_, i) => i + 1).map((m) => {
                  const active = pickerThang === m;
                  return (
                    <Pressable
                      key={m}
                      onPress={() => setPickerThang(m)}
                      className={`items-center rounded-lg py-2 ${active ? 'bg-primary' : ''}`}
                    >
                      <Text
                        className={`text-sm font-semibold ${
                          active ? 'text-primary-foreground' : 'text-card-foreground'
                        }`}
                      >
                        Tháng {m}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>

              {/* Cột Năm (chỉ từ namHienTai - 13 đến namHienTai - 100, không có năm tương lai) */}
              <ScrollView className="flex-1 rounded-xl border border-border bg-card p-1.5">
                {Array.from(
                  { length: TUOI_LON_NHAT - TUOI_NHO_NHAT + 1 },
                  (_, i) => namHienTai - TUOI_NHO_NHAT - i,
                ).map((y) => {
                  const active = pickerNam === y;
                  return (
                    <Pressable
                      key={y}
                      onPress={() => setPickerNam(y)}
                      className={`items-center rounded-lg py-2 ${active ? 'bg-primary' : ''}`}
                    >
                      <Text
                        className={`text-sm font-semibold ${
                          active ? 'text-primary-foreground' : 'text-card-foreground'
                        }`}
                      >
                        {y}
                      </Text>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}

export function ChinhSuaHoSoScreen() {
  const {
    data: hoSo,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['ho-so-chinh-chu'],
    queryFn: () => profileApi.get(),
  });

  // Chưa thiết lập hồ sơ thì chưa có gì để sửa: chuyển sang bước thiết lập.
  if (laChuaCoHoSo(error)) {
    return <Redirect href="/profile-setup" />;
  }

  // Một khung chung cho cả lúc tải và lúc sửa: khung dựng lại thì chừa thanh trạng thái chậm một nhịp, làm trang nhảy xuống.
  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom', 'left', 'right']}>
      {hoSo ? (
        <ChinhSuaHoSoForm hoSo={hoSo} />
      ) : (
        <View className="flex-1 p-6">
          {isError ? (
            <ErrorState
              message="Không tải được hồ sơ của bạn."
              onRetry={() => {
                void refetch();
              }}
            />
          ) : (
            <LoadingState />
          )}
        </View>
      )}
    </SafeAreaView>
  );
}
