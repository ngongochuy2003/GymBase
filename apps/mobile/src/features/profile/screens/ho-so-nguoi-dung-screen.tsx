import { useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useQuery } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import { Alert, Image, Modal, Pressable, Share, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { ScrollView } from '@/components/ui/scroll';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '@/core/auth/session';
import { useKetNoiActions, useTrangThaiKetNoi } from '@/features/ket-noi';
import { useLoTrinhDeMoi, useMoiVaoLoTrinh } from '@/features/lo-trinh';
import { MainTabBar } from '@/shared/components/main-tab-bar';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/ui';
import { isVideoUrl, resolveMediaUrl } from '@/shared/file';
import { useDanhMuc } from '@/shared/hooks/use-danh-muc';
import { useTheme } from '@/shared/theme/theme';
import { PostVideoPlayer, RemoteImage } from '@/shared/ui-kit';
import { type ChungChiThanhTichItem, profileApi } from '../api/profile-api';
import {
  parseLienKet,
  TEN_CHUYEN_MON_MAC_DINH,
  useFileUrl,
} from '../utils/ho-so-helpers';

type Props = {
  taiKhoanId: string;
  isRootTab?: boolean;
};

type TabHoSo =
  | 'ho_so'
  | 'dich_vu'
  | 'danh_gia'
  | 'bai_viet'
  | 'hoc_vien'
  | 'lo_trinh'
  | 'tien_do'
  | 'thanh_tich';

const TEN_MUC_TIEU_MAC_DINH: Record<string, string> = {
  tang_co: 'Tăng cơ',
  giam_mo: 'Giảm mỡ, săn chắc',
  giu_dang: 'Giữ dáng',
  tang_can: 'Tăng cân',
  giam_can: 'Giảm cân',
  suc_ben: 'Tăng sức bền',
  cai_thien_suc_khoe: 'Cải thiện sức khỏe',
};

const TEN_TRINH_DO_MAC_DINH: Record<string, string> = {
  moi_bat_dau: 'Mới bắt đầu',
  trung_binh: 'Trung bình',
  nang_cao: 'Nâng cao',
};

function SectionHeader({
  title,
  rightIcon,
  onRightPress,
  rightLabel,
}: {
  title: string;
  rightIcon?: keyof typeof Ionicons.glyphMap;
  onRightPress?: () => void;
  rightLabel?: string;
}) {
  const { colors } = useTheme();
  return (
    <View className="flex-row items-center justify-between">
      <View className="flex-row items-center gap-2">
        <View className="h-4 w-1 rounded-full bg-primary" />
        <Text className="text-[15px] font-bold text-card-foreground">{title}</Text>
      </View>
      {rightIcon ? (
        onRightPress ? (
          <Pressable
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel={rightLabel ?? title}
            onPress={onRightPress}
            className="h-7 w-7 items-center justify-center rounded-full"
          >
            <Ionicons name={rightIcon} size={18} color={colors.muted} />
          </Pressable>
        ) : (
          <Ionicons name={rightIcon} size={18} color={colors.muted} />
        )
      ) : null}
    </View>
  );
}

function TheChungChi({ item }: { item: ChungChiThanhTichItem }) {
  const { colors } = useTheme();
  const anhUrl = useFileUrl(item.tep_tin_id);
  if (anhUrl) {
    return (
      <View className="h-20 w-32 overflow-hidden rounded-xl bg-secondary">
        <Image source={{ uri: anhUrl }} resizeMode="cover" className="h-full w-full" />
      </View>
    );
  }
  return (
    <View className="h-20 w-32 items-center justify-center gap-1 rounded-xl border border-border bg-secondary px-2">
      <Ionicons name="ribbon-outline" size={20} color={colors.primary} />
      <Text className="text-center text-[11px] font-semibold text-foreground" numberOfLines={1}>
        {item.ten}
      </Text>
      {item.noi_cap ? (
        <Text className="text-[10px] text-muted-foreground" numberOfLines={1}>
          {item.noi_cap}
        </Text>
      ) : null}
    </View>
  );
}

function nhanXacMinh(trangThai: string): { label: string; verified: boolean } {
  if (trangThai === 'da_xac_minh') return { label: 'Đã xác minh', verified: true };
  if (trangThai === 'dang_xem_xet') return { label: 'Đang xét duyệt', verified: false };
  return { label: 'Chưa xác minh', verified: false };
}

/** Chỉ chính chủ thấy: lý do hồ sơ PT bị từ chối và lối vào chỗ sửa để gửi duyệt lại. */
function LyDoTuChoi({ lyDo, onSua }: { lyDo: string; onSua(): void }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Sửa hồ sơ để gửi duyệt lại"
      onPress={onSua}
      className="mt-1.5 gap-1 rounded-xl bg-warning/15 px-3 py-2.5"
    >
      <Text className="text-xs font-bold text-warning-strong">Hồ sơ PT chưa được duyệt</Text>
      <Text className="text-xs text-foreground">{lyDo}</Text>
      <Text className="text-xs font-semibold text-primary">Sửa hồ sơ để gửi duyệt lại</Text>
    </Pressable>
  );
}

function nhanHinhThuc(hinhThuc: string | null): string {
  if (hinhThuc === 'online') return 'Online';
  if (hinhThuc === 'offline') return 'Offline';
  if (hinhThuc === 'ca_hai') return 'Online & Offline';
  return 'Online & Offline';
}

export function HoSoNguoiDungScreen({ taiKhoanId, isRootTab = false }: Props) {
  const router = useRouter();
  const { user, signOut } = useSession();
  const { colors, isDark, toggle } = useTheme();
  const [tab, setTab] = useState<TabHoSo>('ho_so');
  const [moChonLoTrinh, setMoChonLoTrinh] = useState(false);

  const danhMuc = useDanhMuc(['chuyen_mon_pt', 'khu_vuc', 'muc_tieu_tap_luyen', 'trinh_do_tap']);

  const { data: hoSo, isLoading, isError, refetch } = useQuery({
    queryKey: ['ho-so-cong-khai', taiKhoanId],
    queryFn: () => profileApi.getCongKhai(taiKhoanId),
    enabled: Boolean(taiKhoanId),
  });

  const { data: baiViets, isLoading: loadingBaiViet } = useQuery({
    queryKey: ['bai-viet-ho-so', taiKhoanId],
    queryFn: () => profileApi.getBaiVietCuaTaiKhoan(taiKhoanId),
    enabled: Boolean(taiKhoanId && tab === 'bai_viet'),
  });

  const avatarUrl = useFileUrl(hoSo?.anh_dai_dien_tep_tin_id);
  const coverUrl = useFileUrl(hoSo?.anh_bia_tep_tin_id);

  const { data: trangThai } = useTrangThaiKetNoi(
    taiKhoanId,
    Boolean(hoSo && !hoSo.la_chinh_chu),
  );
  const ketNoiActions = useKetNoiActions();

  const coTheThemVaoLoTrinh = Boolean(
    hoSo &&
      !hoSo.la_chinh_chu &&
      trangThai?.trang_thai_ket_ban === 'ban_be' &&
      (hoSo.loai_nguoi_dung === 'hoc_vien' || hoSo.loai_nguoi_dung === 'ca_hai'),
  );
  const { data: loTrinhQuanLys } = useLoTrinhDeMoi(coTheThemVaoLoTrinh);
  const moiVaoLoTrinh = useMoiVaoLoTrinh();

  const chuyenMonMap = useMemo(() => {
    const map = new Map<string, string>(Object.entries(TEN_CHUYEN_MON_MAC_DINH));
    for (const item of danhMuc.items('chuyen_mon_pt')) {
      map.set(item.ma, item.ten);
    }
    return map;
  }, [danhMuc]);

  const khuVucMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const item of danhMuc.items('khu_vuc')) {
      map.set(item.ma, item.ten);
    }
    return map;
  }, [danhMuc]);

  const mucTieuMap = useMemo(() => {
    const map = new Map<string, string>(Object.entries(TEN_MUC_TIEU_MAC_DINH));
    for (const item of danhMuc.items('muc_tieu_tap_luyen')) {
      map.set(item.ma, item.ten);
    }
    return map;
  }, [danhMuc]);

  const trinhDoMap = useMemo(() => {
    const map = new Map<string, string>(Object.entries(TEN_TRINH_DO_MAC_DINH));
    for (const item of danhMuc.items('trinh_do_tap')) {
      map.set(item.ma, item.ten);
    }
    return map;
  }, [danhMuc]);

  const moKetNoi = (ketNoiTab: 'ban-be' | 'dang-theo-doi' | 'nguoi-theo-doi') => {
    router.push({
      pathname: '/danh-sach-ket-noi',
      params: { tab: ketNoiTab, taiKhoanId },
    } as unknown as Href);
  };

  const handleCaiDat = () => {
    Alert.alert('Cài đặt tài khoản', undefined, [
      {
        text: isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối',
        onPress: toggle,
      },
      {
        text: 'Đăng xuất',
        style: 'destructive',
        onPress: () => {
          void signOut().catch(() => {
            /* Session already revoked */
          });
        },
      },
      { text: 'Đóng', style: 'cancel' },
    ]);
  };

  const handleChiaSe = () => {
    if (hoSo) {
      void Share.share({
        message: `Xem hồ sơ ${hoSo.ten_hien_thi} trên GymBase`,
      });
    }
  };

  const handleTuyChon = () => {
    if (!hoSo) return;
    if (hoSo.la_chinh_chu) {
      handleCaiDat();
      return;
    }
    Alert.alert(hoSo.ten_hien_thi, 'Tùy chọn hồ sơ', [
      ...(coTheThemVaoLoTrinh
        ? [
            {
              text: 'Thêm vào lộ trình',
              onPress: () => setMoChonLoTrinh(true),
            },
          ]
        : []),
      ...(trangThai?.trang_thai_ket_ban === 'ban_be'
        ? [
            {
              text: 'Hủy kết bạn',
              onPress: () => ketNoiActions.huyKetBan.mutate(hoSo.tai_khoan_id),
            },
          ]
        : []),
      {
        text: 'Chặn tài khoản',
        style: 'destructive' as const,
        onPress: () => {
          Alert.alert(
            'Xác nhận chặn',
            `Chặn ${hoSo.ten_hien_thi} sẽ hủy kết bạn, xóa theo dõi hai chiều và chấm dứt các lộ trình đang chạy giữa hai bên.`,
            [
              { text: 'Hủy', style: 'cancel' },
              {
                text: 'Chặn',
                style: 'destructive',
                onPress: () =>
                  ketNoiActions.chanTaiKhoan.mutate(hoSo.tai_khoan_id, {
                    onSuccess: () => router.back(),
                  }),
              },
            ],
          );
        },
      },
      { text: 'Đóng', style: 'cancel' },
    ]);
  };

  const headerView = (
    <View className="flex-row items-center justify-between bg-card px-4 py-2.5">
      <View className="w-20 flex-row items-center">
        {!isRootTab ? (
          <Pressable
            hitSlop={8}
            accessibilityLabel="Quay lại"
            onPress={() => router.back()}
            className="h-9 w-9 items-center justify-center rounded-full"
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
        ) : null}
      </View>

      <Text className="text-[17px] font-bold text-foreground">Hồ sơ cá nhân</Text>

      <View className="w-20 flex-row items-center justify-end gap-1">
        <Pressable
          hitSlop={8}
          accessibilityLabel="Chia sẻ"
          onPress={handleChiaSe}
          className="h-9 w-9 items-center justify-center rounded-full"
        >
          <Ionicons name="arrow-redo-outline" size={21} color={colors.text} />
        </Pressable>
        <Pressable
          hitSlop={8}
          accessibilityLabel={isRootTab ? 'Cài đặt' : 'Tùy chọn'}
          onPress={isRootTab ? handleCaiDat : handleTuyChon}
          className="h-9 w-9 items-center justify-center rounded-full"
        >
          <Ionicons name="ellipsis-horizontal" size={21} color={colors.text} />
        </Pressable>
      </View>
    </View>
  );

  const taiKhoanFooter = isRootTab ? (
    <View className="gap-2.5 px-4 pt-2">
      <View className="gap-1.5 rounded-2xl border border-border bg-card p-3.5">
        {user?.email || user?.so_dien_thoai ? (
          <Text className="text-xs text-muted-foreground">
            {user.email ?? user.so_dien_thoai}
          </Text>
        ) : null}
        <Text className="text-xs text-muted-foreground">
          Hiện tại: {isDark ? 'Tối' : 'Sáng'}
        </Text>
        <Pressable
          accessibilityRole="button"
          onPress={toggle}
          className="mt-1 items-center rounded-xl border border-border bg-background py-2.5"
        >
          <Text className="text-sm font-semibold text-foreground">
            {isDark ? 'Chuyển sang giao diện sáng' : 'Chuyển sang giao diện tối'}
          </Text>
        </Pressable>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => {
          void signOut().catch(() => {
            /* Session already revoked */
          });
        }}
        className="items-center rounded-xl bg-primary py-2.5"
      >
        <Text className="text-sm font-semibold text-primary-foreground">Đăng xuất</Text>
      </Pressable>
    </View>
  ) : null;

  if (isLoading) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'left', 'right']}>
        {headerView}
        <View className="flex-1 p-6">
          <LoadingState />
        </View>
        {isRootTab ? <MainTabBar activeId="profile" /> : null}
      </SafeAreaView>
    );
  }

  if (isError || !hoSo) {
    return (
      <SafeAreaView className="flex-1 bg-background" edges={['top', 'left', 'right']}>
        {headerView}
        <ScrollView className="flex-1" contentContainerClassName="gap-4 p-6">
          <ErrorState
            message="Không tải được hồ sơ người dùng."
            onRetry={() => {
              void refetch();
            }}
          />
          {taiKhoanFooter}
        </ScrollView>
        {isRootTab ? <MainTabBar activeId="profile" /> : null}
      </SafeAreaView>
    );
  }

  const chuCaiDau = hoSo.ten_hien_thi.trim().charAt(0).toUpperCase() || '?';
  const laViewPt = hoSo.view_hien_thi === 'pt';
  const xacMinh = nhanXacMinh(hoSo.trang_thai_xac_minh);
  const tenKhuVuc =
    hoSo.ten_khu_vuc ||
    (hoSo.khu_vuc_hoat_dong ? khuVucMap.get(hoSo.khu_vuc_hoat_dong) : undefined) ||
    'Chưa cập nhật';

  const chuyenMonText =
    hoSo.chuyen_mon && hoSo.chuyen_mon.length > 0
      ? hoSo.chuyen_mon.map((ma) => chuyenMonMap.get(ma) ?? ma).join(', ')
      : 'Chưa cập nhật';

  const mucTieuTen = hoSo.muc_tieu_tap_luyen
    ? (mucTieuMap.get(hoSo.muc_tieu_tap_luyen) ?? hoSo.muc_tieu_tap_luyen)
    : 'Chưa cập nhật';
  const trinhDoTen = hoSo.trinh_do_tap
    ? (trinhDoMap.get(hoSo.trinh_do_tap) ?? hoSo.trinh_do_tap)
    : 'Chưa cập nhật';

  const ketNoiBusy =
    ketNoiActions.guiLoiMoi.isPending ||
    ketNoiActions.chapNhanLoiMoi.isPending ||
    ketNoiActions.tuChoiLoiMoi.isPending ||
    ketNoiActions.huyLoiMoi.isPending ||
    ketNoiActions.huyKetBan.isPending ||
    ketNoiActions.theoDoi.isPending ||
    ketNoiActions.boTheoDoi.isPending;

  const handleNutKetBan = () => {
    if (!trangThai || ketNoiBusy) return;
    if (trangThai.trang_thai_ket_ban === 'chua_ket_ban') {
      ketNoiActions.guiLoiMoi.mutate(hoSo.tai_khoan_id);
    } else if (trangThai.trang_thai_ket_ban === 'da_gui_loi_moi' && trangThai.loi_moi_id) {
      ketNoiActions.huyLoiMoi.mutate(trangThai.loi_moi_id);
    } else if (trangThai.trang_thai_ket_ban === 'nhan_loi_moi' && trangThai.loi_moi_id) {
      Alert.alert('Lời mời kết bạn', `${hoSo.ten_hien_thi} đã gửi lời mời kết bạn cho bạn.`, [
        {
          text: 'Từ chối',
          style: 'destructive',
          onPress: () => ketNoiActions.tuChoiLoiMoi.mutate(trangThai.loi_moi_id!),
        },
        {
          text: 'Chấp nhận',
          onPress: () => ketNoiActions.chapNhanLoiMoi.mutate(trangThai.loi_moi_id!),
        },
      ]);
    } else if (trangThai.trang_thai_ket_ban === 'ban_be') {
      Alert.alert('Hủy kết bạn', `Hủy kết bạn với ${hoSo.ten_hien_thi}?`, [
        { text: 'Đóng', style: 'cancel' },
        {
          text: 'Hủy kết bạn',
          style: 'destructive',
          onPress: () => ketNoiActions.huyKetBan.mutate(hoSo.tai_khoan_id),
        },
      ]);
    }
  };

  const labelKetBan =
    trangThai?.trang_thai_ket_ban === 'ban_be'
      ? 'Bạn bè'
      : trangThai?.trang_thai_ket_ban === 'da_gui_loi_moi'
        ? 'Đã gửi lời mời'
        : trangThai?.trang_thai_ket_ban === 'nhan_loi_moi'
          ? 'Phản hồi'
          : 'Kết bạn';

  const nutKetBanChinh =
    trangThai?.trang_thai_ket_ban === 'chua_ket_ban' ||
    trangThai?.trang_thai_ket_ban === 'nhan_loi_moi';

  const tabs: { key: TabHoSo; label: string; icon: keyof typeof Ionicons.glyphMap }[] = laViewPt
    ? hoSo.la_chinh_chu
      ? [
          { key: 'ho_so', label: 'Hồ sơ', icon: 'person-circle-outline' },
          { key: 'dich_vu', label: 'Dịch vụ', icon: 'calendar-outline' },
          { key: 'hoc_vien', label: 'Học viên', icon: 'people-outline' },
          { key: 'lo_trinh', label: 'Lộ trình', icon: 'map-outline' },
        ]
      : [
          { key: 'ho_so', label: 'Hồ sơ', icon: 'person-circle-outline' },
          { key: 'dich_vu', label: 'Dịch vụ', icon: 'calendar-outline' },
          { key: 'danh_gia', label: 'Đánh giá', icon: 'star-outline' },
          { key: 'bai_viet', label: 'Bài viết', icon: 'document-text-outline' },
        ]
    : hoSo.la_chinh_chu
      ? [
          { key: 'ho_so', label: 'Hồ sơ', icon: 'person-outline' },
          { key: 'lo_trinh', label: 'Lộ trình', icon: 'calendar-outline' },
          { key: 'tien_do', label: 'Tiến độ', icon: 'stats-chart-outline' },
          { key: 'thanh_tich', label: 'Thành tích', icon: 'trophy-outline' },
        ]
      : [
          { key: 'ho_so', label: 'Hồ sơ', icon: 'person-outline' },
          { key: 'bai_viet', label: 'Bài viết', icon: 'document-text-outline' },
          { key: 'tien_do', label: 'Tiến độ', icon: 'stats-chart-outline' },
        ];

  return (
    <SafeAreaView className="flex-1 bg-card" edges={['top', 'left', 'right']}>
      {headerView}

      <ScrollView className="flex-1 bg-background" contentContainerClassName="pb-8">
        {/* Khối đầu trang nền trắng giống thiết kế */}
        <View className="bg-card pt-1">
          {/* Ảnh bìa + Avatar chồng góc dưới trái + Nút Chỉnh sửa hồ sơ góc phải */}
          <View className="px-4">
            <View className="relative h-36 w-full items-center justify-center overflow-hidden rounded-2xl bg-secondary">
              {coverUrl ? (
                <Image
                  source={{ uri: coverUrl }}
                  resizeMode="cover"
                  className="absolute inset-0 h-full w-full"
                />
              ) : (
                <Ionicons name="barbell-outline" size={40} color={colors.muted} />
              )}
            </View>

            <View className="-mt-12 flex-row items-end justify-between pl-2">
              <View className="relative h-24 w-24">
                <View className="h-full w-full items-center justify-center overflow-hidden rounded-full border-4 border-card bg-secondary">
                  {avatarUrl ? (
                    <Image source={{ uri: avatarUrl }} resizeMode="cover" className="h-full w-full" />
                  ) : (
                    <Text className="text-2xl font-bold text-card-foreground">{chuCaiDau}</Text>
                  )}
                </View>
                {hoSo.la_chinh_chu ? (
                  <Pressable
                    onPress={() => router.push('/chinh-sua-ho-so' as unknown as Href)}
                    accessibilityLabel="Đổi ảnh đại diện"
                    className="absolute bottom-0 right-0 h-7 w-7 items-center justify-center rounded-full border border-border bg-card"
                  >
                    <Ionicons name="camera-outline" size={14} color={colors.text} />
                  </Pressable>
                ) : null}
              </View>

              {hoSo.la_chinh_chu ? (
                <Pressable
                  onPress={() => router.push('/chinh-sua-ho-so' as unknown as Href)}
                  className="mb-1 flex-row items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2"
                >
                  <Ionicons name="pencil-outline" size={14} color={colors.text} />
                  <Text className="text-xs font-semibold text-foreground">Chỉnh sửa hồ sơ</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          {/* Tên, badge vai trò, @username, bio ngắn và dòng metadata PT */}
          <View className="mt-3 gap-1.5 px-4">
            <View className="flex-row flex-wrap items-center gap-2">
              <Text className="text-2xl font-bold text-foreground">{hoSo.ten_hien_thi}</Text>
              <View
                className={`rounded-full px-3 py-0.5 ${laViewPt ? 'bg-primary' : 'bg-primary/15'}`}
              >
                <Text
                  className={`text-xs font-bold ${
                    laViewPt ? 'text-primary-foreground' : 'text-primary'
                  }`}
                >
                  {laViewPt ? 'PT' : 'Học viên'}
                </Text>
              </View>
            </View>

            {hoSo.ten_nguoi_dung ? (
              <Text className="text-sm text-muted-foreground">@{hoSo.ten_nguoi_dung}</Text>
            ) : null}

            {hoSo.gioi_thieu ? (
              <Text className="mt-0.5 text-sm leading-5 text-foreground" numberOfLines={2}>
                {hoSo.gioi_thieu}
              </Text>
            ) : null}

            {/* Dòng thông tin sao đánh giá / xác minh / khu vực chỉ hiển thị cho PT */}
            {laViewPt ? (
              <View className="mt-1.5 flex-row flex-wrap items-center gap-3">
                <View className="flex-row items-center gap-1">
                  {/* TODO(DANH_GIA): nối API điểm đánh giá trung bình và số lượng đánh giá PT. */}
                  <Ionicons name="star" size={14} color={colors.warning} />
                  <Text className="text-xs font-bold text-foreground">0.0</Text>
                  <Text className="text-xs text-muted-foreground">(0)</Text>
                </View>

                <View
                  className={`flex-row items-center gap-1 rounded-full px-2.5 py-1 ${
                    xacMinh.verified ? 'bg-primary/15' : 'bg-secondary'
                  }`}
                >
                  <Ionicons
                    name={xacMinh.verified ? 'shield-checkmark' : 'shield-checkmark-outline'}
                    size={13}
                    color={xacMinh.verified ? colors.primary : colors.muted}
                  />
                  <Text
                    className={`text-xs font-medium ${
                      xacMinh.verified ? 'text-primary' : 'text-muted-foreground'
                    }`}
                  >
                    {xacMinh.label}
                  </Text>
                </View>

                <View className="flex-1 flex-row items-center gap-1">
                  <Ionicons name="location-outline" size={14} color={colors.muted} />
                  <Text className="flex-1 text-xs text-muted-foreground" numberOfLines={1}>
                    {tenKhuVuc}
                  </Text>
                </View>
              </View>
            ) : null}
            {hoSo.la_chinh_chu && hoSo.ly_do_tu_choi ? (
              <LyDoTuChoi
                lyDo={hoSo.ly_do_tu_choi}
                onSua={() => router.push('/chinh-sua-ho-so' as unknown as Href)}
              />
            ) : null}
          </View>

          {/* Hàng 4 cột thống kê */}
          <View className="mt-4 flex-row px-2 py-2.5">
            <Pressable
              className="flex-1 items-center border-r border-border/60"
              onPress={() => setTab('bai_viet')}
            >
              <Text className="text-base font-bold text-foreground">
                {(hoSo.so_bai_viet ?? 0).toLocaleString('vi-VN')}
              </Text>
              <Text className="mt-0.5 text-[11px] text-muted-foreground">Bài viết</Text>
            </Pressable>
            <Pressable
              className="flex-1 items-center border-r border-border/60"
              onPress={() => moKetNoi('nguoi-theo-doi')}
            >
              <Text className="text-base font-bold text-foreground">
                {hoSo.so_nguoi_theo_doi.toLocaleString('vi-VN')}
              </Text>
              <Text className="mt-0.5 text-[11px] text-muted-foreground">Người theo dõi</Text>
            </Pressable>
            <Pressable
              className="flex-1 items-center border-r border-border/60"
              onPress={() => moKetNoi('dang-theo-doi')}
            >
              <Text className="text-base font-bold text-foreground">
                {hoSo.so_dang_theo_doi.toLocaleString('vi-VN')}
              </Text>
              <Text className="mt-0.5 text-[11px] text-muted-foreground">Đang theo dõi</Text>
            </Pressable>
            <Pressable className="flex-1 items-center" onPress={() => moKetNoi('ban-be')}>
              <Text className="text-base font-bold text-foreground">
                {hoSo.so_ban_be.toLocaleString('vi-VN')}
              </Text>
              <Text className="mt-0.5 text-[11px] text-muted-foreground">Bạn bè</Text>
            </Pressable>
          </View>

          {/* Hàng nút hành động dạng pill khi xem người khác */}
          {!hoSo.la_chinh_chu && trangThai ? (
            <View className="mt-2 gap-2.5 px-4 pb-2">
              <View className="flex-row gap-2">
                <Pressable
                  disabled={ketNoiBusy}
                  onPress={handleNutKetBan}
                  className={`flex-1 flex-row items-center justify-center gap-1.5 rounded-full py-2.5 ${
                    nutKetBanChinh ? 'bg-primary' : 'border border-border bg-card'
                  }`}
                >
                  <Ionicons
                    name={
                      trangThai.trang_thai_ket_ban === 'ban_be'
                        ? 'people-outline'
                        : 'person-add-outline'
                    }
                    size={16}
                    color={nutKetBanChinh ? colors.onPrimary : colors.text}
                  />
                  <Text
                    className={`text-xs font-semibold ${
                      nutKetBanChinh ? 'text-primary-foreground' : 'text-foreground'
                    }`}
                  >
                    {labelKetBan}
                  </Text>
                </Pressable>

                <Pressable
                  disabled={ketNoiBusy}
                  onPress={() =>
                    trangThai.dang_theo_doi
                      ? ketNoiActions.boTheoDoi.mutate(hoSo.tai_khoan_id)
                      : ketNoiActions.theoDoi.mutate(hoSo.tai_khoan_id)
                  }
                  className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-card py-2.5"
                >
                  <Ionicons
                    name={trangThai.dang_theo_doi ? 'checkmark-outline' : 'person-outline'}
                    size={16}
                    color={colors.text}
                  />
                  <Text className="text-xs font-semibold text-foreground">
                    {trangThai.dang_theo_doi ? 'Đang theo dõi' : 'Theo dõi'}
                  </Text>
                </Pressable>

                <Pressable
                  onPress={() =>
                    router.push({
                      pathname: '/chat',
                      params: { nguoiNhanId: hoSo.tai_khoan_id },
                    } as unknown as Href)
                  }
                  className="flex-1 flex-row items-center justify-center gap-1.5 rounded-full border border-border bg-card py-2.5"
                >
                  <Ionicons name="chatbubble-ellipses-outline" size={16} color={colors.text} />
                  <Text className="text-xs font-semibold text-foreground">Nhắn tin</Text>
                </Pressable>
              </View>

              {coTheThemVaoLoTrinh ? (
                <Pressable
                  onPress={() => setMoChonLoTrinh(true)}
                  className="flex-row items-center justify-center gap-2 rounded-full border border-primary bg-card py-2.5"
                >
                  <Ionicons name="map-outline" size={16} color={colors.primary} />
                  <Text className="text-sm font-semibold text-foreground">Thêm vào lộ trình</Text>
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {/* Thanh tab gạch chân thống nhất */}
          <View className="mt-2 flex-row border-b border-border px-4">
            {tabs.map((item) => {
              const active = tab === item.key;
              return (
                <Pressable
                  key={item.key}
                  onPress={() => setTab(item.key)}
                  className={`flex-1 items-center border-b-2 py-3 ${
                    active ? 'border-primary' : 'border-transparent'
                  }`}
                >
                  <Text
                    className={`text-sm ${
                      active ? 'font-bold text-primary' : 'font-medium text-muted-foreground'
                    }`}
                  >
                    {item.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* Nội dung tab trên nền xám nhạt */}
        <View className="gap-3.5 p-4">
          {tab === 'ho_so' && laViewPt ? (
            <>
              <View className="gap-3.5 rounded-2xl bg-card p-4">
                <SectionHeader title="Thông tin PT" />
                <View className="gap-3">
                  <View className="flex-row items-center gap-2.5">
                    <Ionicons name="calendar-outline" size={17} color={colors.primary} />
                    <Text className="w-24 text-[13px] text-muted-foreground">Kinh nghiệm</Text>
                    <Text className="flex-1 text-[13px] font-semibold text-card-foreground">
                      {hoSo.so_nam_kinh_nghiem ?? 0} năm
                    </Text>
                  </View>

                  <View className="flex-row items-start gap-2.5">
                    <Ionicons name="fitness-outline" size={17} color={colors.primary} />
                    <Text className="w-24 text-[13px] text-muted-foreground">Chuyên môn</Text>
                    <Text className="flex-1 text-[13px] font-semibold text-card-foreground">
                      {chuyenMonText}
                    </Text>
                  </View>

                  <View className="flex-row items-center gap-2.5">
                    <Ionicons name="location-outline" size={17} color={colors.primary} />
                    <Text className="w-24 text-[13px] text-muted-foreground">Khu vực</Text>
                    <Text className="flex-1 text-[13px] font-semibold text-card-foreground">
                      {tenKhuVuc}
                    </Text>
                  </View>

                  <View className="flex-row items-center gap-2.5">
                    <Ionicons name="videocam-outline" size={17} color={colors.primary} />
                    <Text className="w-24 text-[13px] text-muted-foreground">Hình thức</Text>
                    <Text className="flex-1 text-[13px] font-semibold text-card-foreground">
                      {nhanHinhThuc(hoSo.hinh_thuc_huan_luyen)}
                    </Text>
                  </View>
                </View>
              </View>

              <View className="gap-3.5 rounded-2xl bg-card p-4">
                <SectionHeader
                  title="Chứng chỉ & thành tích"
                  rightIcon="chevron-forward"
                  onRightPress={
                    hoSo.la_chinh_chu
                      ? () => router.push('/chinh-sua-ho-so' as unknown as Href)
                      : undefined
                  }
                  rightLabel="Xem chứng chỉ và thành tích"
                />
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerClassName="flex-row gap-2.5"
                >
                  {(hoSo.chung_chi_thanh_tich ?? []).map((cc) => (
                    <TheChungChi key={cc.id} item={cc} />
                  ))}
                  {hoSo.la_chinh_chu ? (
                    <Pressable
                      onPress={() => router.push('/chinh-sua-ho-so' as unknown as Href)}
                      className="h-20 w-28 items-center justify-center rounded-xl border border-dashed border-primary bg-secondary p-2.5"
                    >
                      <Text className="text-xs font-bold text-primary">+ Thêm</Text>
                    </Pressable>
                  ) : (hoSo.chung_chi_thanh_tich ?? []).length === 0 ? (
                    <Text className="text-xs text-muted-foreground">
                      Chưa cập nhật chứng chỉ hoặc thành tích.
                    </Text>
                  ) : null}
                </ScrollView>
              </View>

              {hoSo.gioi_thieu ? (
                <View className="gap-2.5 rounded-2xl bg-card p-4">
                  <SectionHeader title="Giới thiệu" />
                  <Text className="text-sm leading-5 text-card-foreground">{hoSo.gioi_thieu}</Text>
                </View>
              ) : null}

              {(() => {
                const lk = parseLienKet(hoSo.lien_ket);
                const items = [
                  lk.instagram ? { icon: 'logo-instagram' as const, label: lk.instagram } : null,
                  lk.tiktok ? { icon: 'logo-tiktok' as const, label: lk.tiktok } : null,
                  lk.website ? { icon: 'globe-outline' as const, label: lk.website } : null,
                ].filter((x): x is NonNullable<typeof x> => x !== null);
                if (items.length === 0) return null;
                return (
                  <View className="gap-2.5 rounded-2xl bg-card p-4">
                    <SectionHeader title="Liên kết & liên hệ" />
                    {items.map((it) => (
                      <View key={it.icon} className="flex-row items-center gap-2.5">
                        <Ionicons name={it.icon} size={16} color={colors.primary} />
                        <Text className="flex-1 text-sm text-card-foreground" numberOfLines={1}>
                          {it.label}
                        </Text>
                      </View>
                    ))}
                  </View>
                );
              })()}
            </>
          ) : null}

          {tab === 'ho_so' && !laViewPt ? (
            <>
              <View className="gap-3.5 rounded-2xl bg-card p-4">
                <SectionHeader
                  title={hoSo.la_chinh_chu ? 'Thông tin cơ bản' : 'Thông tin cơ bản'}
                  rightIcon={hoSo.la_chinh_chu ? 'pencil-outline' : undefined}
                  onRightPress={
                    hoSo.la_chinh_chu
                      ? () => router.push('/chinh-sua-ho-so' as unknown as Href)
                      : undefined
                  }
                  rightLabel="Chỉnh sửa thông tin cơ bản"
                />
                <View className="gap-3">
                  <View className="flex-row items-center gap-2.5">
                    <Ionicons name="disc-outline" size={17} color={colors.text} />
                    <Text className="w-24 text-[13px] text-muted-foreground">Mục tiêu</Text>
                    <Text className="flex-1 text-[13px] font-semibold text-card-foreground">
                      {mucTieuTen}
                    </Text>
                  </View>

                  <View className="flex-row items-center gap-2.5">
                    <Ionicons name="resize-outline" size={17} color={colors.text} />
                    <Text className="w-24 text-[13px] text-muted-foreground">Chiều cao</Text>
                    <Text className="flex-1 text-[13px] font-semibold text-card-foreground">
                      {hoSo.chi_so_co_the?.chieu_cao_cm != null
                        ? `${hoSo.chi_so_co_the.chieu_cao_cm} cm`
                        : hoSo.la_chinh_chu || hoSo.cong_khai_chi_so
                          ? 'Chưa cập nhật'
                          : 'Riêng tư'}
                    </Text>
                  </View>

                  <View className="flex-row items-center gap-2.5">
                    <Ionicons name="speedometer-outline" size={17} color={colors.text} />
                    <Text className="w-24 text-[13px] text-muted-foreground">Cân nặng</Text>
                    <Text className="flex-1 text-[13px] font-semibold text-card-foreground">
                      {hoSo.chi_so_co_the?.can_nang_kg != null
                        ? `${hoSo.chi_so_co_the.can_nang_kg} kg`
                        : hoSo.la_chinh_chu || hoSo.cong_khai_chi_so
                          ? 'Chưa cập nhật'
                          : 'Riêng tư'}
                    </Text>
                  </View>

                  {hoSo.la_chinh_chu ? (
                    <View className="flex-row items-center gap-2.5">
                      <Ionicons name="pulse-outline" size={17} color={colors.text} />
                      <Text className="w-24 text-[13px] text-muted-foreground">Thể trạng</Text>
                      <Text className="flex-1 text-[13px] font-semibold text-card-foreground">
                        {trinhDoTen}
                      </Text>
                    </View>
                  ) : null}
                </View>
              </View>

              <View className="gap-3.5 rounded-2xl bg-card p-4">
                <SectionHeader
                  title={hoSo.la_chinh_chu ? 'Tiến độ gần đây' : 'Tiến độ gần đây'}
                  rightIcon="chevron-forward"
                  onRightPress={() => setTab('tien_do')}
                  rightLabel="Xem chi tiết tiến độ"
                />
                {hoSo.tien_do ? (
                  <View className="flex-row gap-2.5">
                    <View className="flex-1 items-center gap-1 rounded-2xl bg-success/10 px-2 py-3.5">
                      <Ionicons name="speedometer-outline" size={20} color={colors.text} />
                      <Text className="mt-1 text-[15px] font-bold text-primary">
                        {hoSo.tien_do.chenh_lech_can_nang_kg != null
                          ? `${hoSo.tien_do.chenh_lech_can_nang_kg > 0 ? '+' : ''}${hoSo.tien_do.chenh_lech_can_nang_kg} kg`
                          : hoSo.tien_do.can_nang_hien_tai_kg != null
                            ? `${hoSo.tien_do.can_nang_hien_tai_kg} kg`
                            : '--'}
                      </Text>
                      <Text className="text-xs text-muted-foreground">Cân nặng</Text>
                    </View>
                    <View className="flex-1 items-center gap-1 rounded-2xl bg-warning/10 px-2 py-3.5">
                      <Ionicons name="fitness-outline" size={20} color={colors.text} />
                      <Text className="mt-1 text-[15px] font-bold text-primary">
                        {hoSo.tien_do.so_lan_do} lần
                      </Text>
                      <Text className="text-xs text-muted-foreground">Đã ghi chỉ số</Text>
                    </View>
                    <View className="flex-1 items-center gap-1 rounded-2xl bg-info/10 px-2 py-3.5">
                      <Ionicons name="calendar-outline" size={20} color={colors.text} />
                      <Text className="mt-1 text-[15px] font-bold text-primary">
                        {hoSo.tien_do.so_tuan_theo_doi} tuần
                      </Text>
                      <Text className="text-xs text-muted-foreground">Đã tập</Text>
                    </View>
                  </View>
                ) : (
                  <Text className="text-xs text-muted-foreground">
                    {hoSo.la_chinh_chu || hoSo.cong_khai_chi_so
                      ? 'Chưa có dữ liệu đo chỉ số cơ thể.'
                      : 'Chỉ số tiến độ đang ở chế độ riêng tư.'}
                  </Text>
                )}
              </View>

              <Pressable
                onPress={() => router.navigate('/route' as Href)}
                className="gap-3 rounded-2xl bg-card p-4"
              >
                <SectionHeader title="Lộ trình đang tham gia" rightIcon="chevron-forward" />
                <View className="flex-row items-center gap-3">
                  <View className="h-12 w-12 items-center justify-center rounded-xl bg-secondary">
                    <Ionicons name="barbell-outline" size={22} color={colors.primary} />
                  </View>
                  <View className="flex-1 gap-0.5">
                    <Text className="text-sm font-semibold text-card-foreground">
                      Xem lộ trình tập luyện
                    </Text>
                    <Text className="text-xs text-muted-foreground">
                      Mở tab Lộ trình để theo dõi lịch tập và tiến độ tuần
                    </Text>
                  </View>
                </View>
              </Pressable>
            </>
          ) : null}

          {tab === 'dich_vu' ? (
            /* TODO(DICH_VU): nối API gói coaching PT khi bảng DB được bổ sung. */
            <EmptyState message="PT chưa cập nhật gói dịch vụ nào." />
          ) : null}

          {tab === 'hoc_vien' ? (
            <Pressable
              onPress={() => moKetNoi('ban-be')}
              className="items-center rounded-2xl border border-border bg-card p-4"
            >
              <Text className="text-sm font-semibold text-primary">
                Xem danh sách bạn bè & học viên
              </Text>
            </Pressable>
          ) : null}

          {tab === 'lo_trinh' ? (
            <Pressable
              onPress={() => router.navigate('/route' as Href)}
              className="items-center rounded-2xl border border-border bg-card p-4"
            >
              <Text className="text-sm font-semibold text-primary">
                {laViewPt ? 'Mở tab Lộ trình tôi quản lý' : 'Mở tab Lộ trình tập luyện'}
              </Text>
            </Pressable>
          ) : null}

          {tab === 'tien_do' ? (
            hoSo.tien_do ? (
              <View className="gap-3 rounded-2xl border border-border bg-card p-4">
                <Text className="text-base font-bold text-card-foreground">
                  Lịch sử chỉ số cơ thể
                </Text>
                <Text className="text-sm text-card-foreground">
                  Cân nặng mới nhất:{' '}
                  {hoSo.tien_do.can_nang_hien_tai_kg != null
                    ? `${hoSo.tien_do.can_nang_hien_tai_kg} kg`
                    : 'Chưa cập nhật'}
                </Text>
                <Text className="text-sm text-muted-foreground">
                  Số lần ghi nhận: {hoSo.tien_do.so_lan_do} lần • Theo dõi{' '}
                  {hoSo.tien_do.so_tuan_theo_doi} tuần
                </Text>
                {hoSo.la_chinh_chu ? (
                  <Pressable
                    onPress={() => router.push('/ghi-can-nang' as unknown as Href)}
                    className="mt-1 items-center rounded-xl bg-primary py-2.5"
                  >
                    <Text className="text-xs font-semibold text-primary-foreground">
                      Ghi chỉ số cân nặng mới
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            ) : (
              <EmptyState message="Chưa có dữ liệu tiến độ chi tiết." />
            )
          ) : null}

          {tab === 'thanh_tich' ? (
            <EmptyState message="Chưa có thành tích nào được ghi nhận." />
          ) : null}

          {tab === 'danh_gia' ? (
            <EmptyState message="Chưa có đánh giá nào cho PT này." />
          ) : null}

          {tab === 'bai_viet' ? (
            loadingBaiViet ? (
              <LoadingState />
            ) : (baiViets ?? []).length > 0 ? (
              <View className="gap-3">
                {(baiViets ?? []).map((bv) => {
                  const anhDauTien = bv.hinh_anh_urls?.[0]
                    ? resolveMediaUrl(bv.hinh_anh_urls[0])
                    : undefined;
                  const metaDauTien = bv.hinh_anh_meta?.[0];
                  const laVideo = Boolean(anhDauTien && isVideoUrl(anhDauTien));
                  const soAnh = bv.hinh_anh_urls?.length ?? 0;
                  const ngayHienThi = bv.ngay_dang ?? bv.ngay_tao;
                  const moChiTiet = () =>
                    router.push({
                      pathname: '/post-detail',
                      params: { postId: bv.id },
                    } as unknown as Href);

                  return (
                    <Pressable
                      key={bv.id}
                      onPress={moChiTiet}
                      className="gap-2.5 rounded-2xl bg-card p-4"
                    >
                      <View className="flex-row items-center justify-between gap-2">
                        <Text className="text-xs text-muted-foreground">
                          {ngayHienThi
                            ? new Date(ngayHienThi).toLocaleDateString('vi-VN')
                            : ''}
                        </Text>
                        <View className="flex-row items-center gap-1">
                          <Text className="text-xs font-medium text-primary">Xem chi tiết</Text>
                          <Ionicons name="chevron-forward" size={14} color={colors.primary} />
                        </View>
                      </View>

                      {bv.noi_dung ? (
                        <Text
                          className="text-sm leading-5 text-card-foreground"
                          numberOfLines={4}
                        >
                          {bv.noi_dung}
                        </Text>
                      ) : null}

                      {anhDauTien ? (
                        <View
                          className={`relative h-44 w-full items-center justify-center overflow-hidden rounded-xl ${
                            laVideo ? 'bg-black' : 'bg-secondary'
                          }`}
                        >
                          {laVideo ? (
                            <PostVideoPlayer
                              uri={anhDauTien}
                              autoPlay={false}
                              loop={false}
                              aspectRatio={4 / 5}
                              onPress={moChiTiet}
                              style={{ width: undefined, height: '100%', borderRadius: 0 }}
                            />
                          ) : (
                            <RemoteImage
                              uri={anhDauTien}
                              media={metaDauTien}
                              resizeMode="cover"
                              style={{ width: '100%', height: '100%', borderRadius: 0 }}
                            />
                          )}
                          {soAnh > 1 ? (
                            <View className="absolute bottom-2 right-2 rounded-full bg-black/60 px-2.5 py-0.5">
                              <Text className="text-xs font-semibold text-primary-foreground">
                                +{soAnh - 1} {laVideo ? 'tệp' : 'ảnh'}
                              </Text>
                            </View>
                          ) : null}
                        </View>
                      ) : null}

                      <View className="flex-row items-center gap-5 border-t border-border/60 pt-2.5">
                        <View className="flex-row items-center gap-1.5">
                          <Ionicons
                            name={bv.da_thich ? 'heart' : 'heart-outline'}
                            size={16}
                            color={bv.da_thich ? colors.error : colors.muted}
                          />
                          <Text className="text-xs font-medium text-muted-foreground">
                            {(bv.so_luot_thich ?? 0).toLocaleString('vi-VN')} thích
                          </Text>
                        </View>
                        <View className="flex-row items-center gap-1.5">
                          <Ionicons name="chatbubble-outline" size={15} color={colors.muted} />
                          <Text className="text-xs font-medium text-muted-foreground">
                            {(bv.so_binh_luan ?? 0).toLocaleString('vi-VN')} bình luận
                          </Text>
                        </View>
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            ) : (
              <EmptyState message="Chưa có bài viết nào được đăng." />
            )
          ) : null}
        </View>
        {taiKhoanFooter}
      </ScrollView>

      {isRootTab ? <MainTabBar activeId="profile" /> : null}

      <Modal
        visible={moChonLoTrinh}
        transparent
        animationType="slide"
        onRequestClose={() => setMoChonLoTrinh(false)}
      >
        <Pressable
          onPress={() => setMoChonLoTrinh(false)}
          className="flex-1 justify-end bg-black/40"
        >
          <Pressable className="max-h-[70%] rounded-t-3xl bg-background px-5 pb-8 pt-5">
            <Text className="text-lg font-bold text-foreground">Chọn lộ trình để mời</Text>
            <Text className="mt-1 pb-3 text-xs text-muted-foreground">
              Học viên sẽ nhận lời mời và cần chấp nhận trước khi tham gia.
            </Text>
            <ScrollView contentContainerClassName="gap-2">
              {(loTrinhQuanLys ?? [])
                .filter((lt) => lt.trang_thai === 'dang_hoat_dong')
                .map((lt) => (
                  <Pressable
                    key={lt.id}
                    disabled={moiVaoLoTrinh.isPending}
                    onPress={() => {
                      moiVaoLoTrinh.mutate(
                        { loTrinhId: lt.id, hocVienId: hoSo.tai_khoan_id },
                        {
                          onSuccess: () => {
                            setMoChonLoTrinh(false);
                            Alert.alert(
                              'Đã gửi lời mời',
                              `Đã mời tham gia lộ trình "${lt.ten_lo_trinh}".`,
                            );
                          },
                          onError: () => {
                            Alert.alert(
                              'Không thể gửi lời mời',
                              'Kiểm tra lại điều kiện bạn bè hoặc trạng thái thành viên.',
                            );
                          },
                        },
                      );
                    }}
                    className="rounded-xl border border-border bg-card p-3.5"
                  >
                    <Text className="text-sm font-semibold text-card-foreground">
                      {lt.ten_lo_trinh}
                    </Text>
                    <Text className="mt-0.5 text-xs text-muted-foreground">
                      {lt.ngay_bat_dau}
                    </Text>
                  </Pressable>
                ))}
              {(loTrinhQuanLys ?? []).filter((lt) => lt.trang_thai === 'dang_hoat_dong').length ===
              0 ? (
                <Text className="py-4 text-center text-sm text-muted-foreground">
                  Bạn chưa có lộ trình nào đang hoạt động.
                </Text>
              ) : null}
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
