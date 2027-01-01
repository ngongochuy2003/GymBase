import { useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { FlatList } from '@/components/ui/scroll';
import { SafeAreaView } from 'react-native-safe-area-context';
import { moMan } from '@/shared/navigation';
import { SelectField, type SelectOption } from '@/shared/components/select-field';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/ui';
import { UserAvatar } from '@/shared/components/user-avatar';
import { useDanhMuc } from '@/shared/hooks/use-danh-muc';
import { useTheme } from '@/shared/theme/theme';
import { useTimPt } from '../hooks/use-tim-pt';
import type { KinhNghiemFilter, PtTomTat } from '../types';

type IoniconName = keyof typeof Ionicons.glyphMap;

const KINH_NGHIEM_OPTIONS: { key: KinhNghiemFilter; label: string }[] = [
  { key: 'tat_ca', label: 'Tất cả' },
  { key: 'duoi_1_nam', label: 'Dưới 1 năm' },
  { key: '1_3_nam', label: '1 – 3 năm' },
  { key: 'tren_3_nam', label: 'Trên 3 năm' },
];

/** Icon và tên dự phòng của các chuyên môn từng dùng; danh sách để lọc luôn lấy từ danh mục. */
const CHUYEN_MON_OPTIONS: { ma: string; ten: string; icon: IoniconName }[] = [
  { ma: 'tang_co', ten: 'Tăng cơ', icon: 'fitness-outline' },
  { ma: 'giam_mo', ten: 'Giảm mỡ', icon: 'flame-outline' },
  { ma: 'giu_dang', ten: 'Giữ dáng', icon: 'body-outline' },
  { ma: 'tang_can', ten: 'Tăng cân', icon: 'trending-up-outline' },
  { ma: 'giam_can', ten: 'Giảm cân', icon: 'trending-down-outline' },
  { ma: 'cai_thien_voc_dang', ten: 'Cải thiện vóc dáng', icon: 'accessibility-outline' },
  { ma: 'suc_ben', ten: 'Sức bền', icon: 'walk-outline' },
  { ma: 'phuc_hoi', ten: 'Phục hồi', icon: 'heart-outline' },
  { ma: 'phuc_hoi_chuc_nang', ten: 'Phục hồi chức năng', icon: 'medkit-outline' },
  { ma: 'dinh_duong', ten: 'Dinh dưỡng', icon: 'nutrition-outline' },
  { ma: 'khac', ten: 'Khác', icon: 'ellipsis-horizontal' },
];

const LOI_DANH_MUC = 'Không tải được danh sách.';

const TEN_CHUYEN_MON_MAP: Record<string, string> = Object.fromEntries(
  CHUYEN_MON_OPTIONS.map((c) => [c.ma, c.ten]),
);

function nhanHinhThucPt(hinhThuc: PtTomTat['hinh_thuc_huan_luyen']): string | null {
  if (hinhThuc === 'online') return 'Online';
  if (hinhThuc === 'offline') return 'Offline';
  if (hinhThuc === 'ca_hai') return 'Online & Offline';
  return null;
}

function ThePt({
  item,
  chuyenMonTenMap,
  khuVucTenMap,
  onPress,
}: {
  item: PtTomTat;
  chuyenMonTenMap: Record<string, string>;
  khuVucTenMap: Record<string, string>;
  onPress: () => void;
}) {
  const { colors } = useTheme();
  const daXacMinh = item.trang_thai_xac_minh === 'da_xac_minh';
  const soNguoiTheoDoi = item.so_nguoi_theo_doi ?? 0;
  const hinhThucText = nhanHinhThucPt(item.hinh_thuc_huan_luyen);
  const tenKhuVuc =
    item.ten_khu_vuc ||
    (item.khu_vuc_hoat_dong ? khuVucTenMap[item.khu_vuc_hoat_dong] : undefined) ||
    'Chưa cập nhật khu vực';

  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3.5 rounded-2xl border border-border bg-card p-4"
    >
      <UserAvatar
        fileId={item.anh_dai_dien_tep_tin_id}
        ten={item.ten_hien_thi}
        sizeClassName="h-14 w-14"
        textClassName="text-lg font-bold text-secondary-foreground"
      />

      <View className="flex-1 gap-1">
        <View className="flex-row items-center gap-2">
          <Text className="text-base font-bold text-card-foreground" numberOfLines={1}>
            {item.ten_hien_thi}
          </Text>
          <View className="rounded-full bg-primary px-2 py-0.5">
            <Text className="text-[11px] font-bold text-primary-foreground">PT</Text>
          </View>
        </View>

        <View className="flex-row items-center gap-1">
          <Ionicons
            name={daXacMinh ? 'checkmark-circle' : 'time-outline'}
            size={14}
            color={daXacMinh ? colors.primary : colors.muted}
          />
          <Text
            className={`text-xs font-semibold ${
              daXacMinh ? 'text-primary' : 'text-muted-foreground'
            }`}
          >
            {daXacMinh ? 'Đã xác minh' : 'Chưa xác minh'}
          </Text>
        </View>

        <Text className="text-xs text-muted-foreground">
          {item.so_nam_kinh_nghiem ?? 0} năm kinh nghiệm
          {hinhThucText ? ` · ${hinhThucText}` : ''}
        </Text>

        <View className="flex-row items-center gap-1">
          <Ionicons name="location-outline" size={13} color={colors.muted} />
          <Text className="text-xs text-muted-foreground" numberOfLines={1}>
            {tenKhuVuc}
          </Text>
        </View>

        {item.chuyen_mon && item.chuyen_mon.length > 0 ? (
          <View className="mt-1 flex-row flex-wrap gap-1.5">
            {item.chuyen_mon.slice(0, 3).map((ma) => (
              <View
                key={ma}
                className="rounded-full border border-border bg-background px-2.5 py-0.5"
              >
                <Text className="text-[11px] font-medium text-foreground">
                  {chuyenMonTenMap[ma] ?? TEN_CHUYEN_MON_MAP[ma] ?? ma}
                </Text>
              </View>
            ))}
          </View>
        ) : null}

        {/* TODO(DANH_GIA): nối API điểm đánh giá trung bình và số lượng đánh giá PT. */}
        <View className="mt-0.5 flex-row items-center gap-1">
          <Ionicons name="star" size={13} color={colors.warning} />
          <Text className="flex-1 text-xs text-muted-foreground">
            Chưa có đánh giá · {soNguoiTheoDoi.toLocaleString('vi-VN')} người theo dõi
          </Text>
        </View>
      </View>

      <Ionicons name="chevron-forward" size={18} color={colors.muted} />
    </Pressable>
  );
}

export function TimPtSection({ showHeader = false }: { showHeader?: boolean }) {
  const router = useRouter();
  const { colors } = useTheme();
  const [maTinh, setMaTinh] = useState<string | null>(null);
  const [maPhuong, setMaPhuong] = useState<string | null>(null);
  const [kinhNghiem, setKinhNghiem] = useState<KinhNghiemFilter>('tat_ca');
  const [chuyenMon, setChuyenMon] = useState<string | null>(null);

  const danhMucCha = useDanhMuc(['khu_vuc', 'chuyen_mon_pt']);
  const danhMucPhuong = useDanhMuc(['khu_vuc'], {
    maCapTren: maTinh ?? undefined,
    enabled: Boolean(maTinh),
  });

  const tinhOptions = useMemo<SelectOption[]>(
    () => danhMucCha.items('khu_vuc').map((x) => ({ ma: x.ma, ten: x.ten })),
    [danhMucCha],
  );
  const phuongOptions = useMemo<SelectOption[]>(
    () => danhMucPhuong.items('khu_vuc').map((x) => ({ ma: x.ma, ten: x.ten })),
    [danhMucPhuong],
  );

  const khuVucTenMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const item of danhMucCha.items('khu_vuc')) {
      map[item.ma] = item.ten;
    }
    return map;
  }, [danhMucCha]);

  const coBoLoc = Boolean(maTinh || maPhuong || kinhNghiem !== 'tat_ca' || chuyenMon);

  const chuyenMonTenMap = useMemo(() => {
    const map: Record<string, string> = { ...TEN_CHUYEN_MON_MAP };
    for (const item of danhMucCha.items('chuyen_mon_pt')) {
      map[item.ma] = item.ten;
    }
    return map;
  }, [danhMucCha]);

  const chuyenMonList = useMemo(() => {
    const iconByMa = new Map(CHUYEN_MON_OPTIONS.map((c) => [c.ma, c.icon]));
    return danhMucCha.items('chuyen_mon_pt').map((item) => ({
      ma: item.ma,
      ten: item.ten,
      icon: iconByMa.get(item.ma) ?? ('ellipse-outline' as IoniconName),
    }));
  }, [danhMucCha]);

  const {
    pts,
    total,
    isLoading,
    isError,
    refetch,
    hasNextPage,
    isFetchingNextPage,
    fetchNextPage,
  } = useTimPt({
    ma_tinh_thanh: maTinh ?? undefined,
    ma_phuong_xa: maPhuong ?? undefined,
    kinh_nghiem: kinhNghiem,
    chuyen_mon: chuyenMon ?? undefined,
  });

  const datLai = () => {
    setMaTinh(null);
    setMaPhuong(null);
    setKinhNghiem('tat_ca');
    setChuyenMon(null);
  };

  const boLocHeader = (
    <View className="gap-3 pb-2">
      {/* Card 1: Khu vực (Tỉnh/Thành phố & Phường/Xã có tìm kiếm text) */}
      <View className="gap-2.5 rounded-2xl border border-border bg-card p-3.5">
        <View className="flex-row items-center gap-1.5">
          <Ionicons name="location-outline" size={16} color={colors.text} />
          <Text className="text-sm font-bold text-card-foreground">Khu vực</Text>
        </View>
        <View className="flex-row gap-2.5">
          <View className="flex-1">
            <SelectField
              label="Tỉnh/Thành phố"
              hideLabel
              searchable
              triggerClassName="min-h-[42px] px-3"
              valueClassName="text-[13px]"
              value={maTinh}
              options={tinhOptions}
              onChange={(val) => {
                setMaTinh(val);
                setMaPhuong(null);
              }}
              placeholder="Tỉnh/Thành phố"
              loading={danhMucCha.isPending}
              // Không kèm nút thử lại: khối chuyên môn bên dưới đọc cùng truy vấn này và đã có nút.
              loadError={danhMucCha.isError ? LOI_DANH_MUC : undefined}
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
              onChange={setMaPhuong}
              placeholder="Phường/Xã"
              disabled={!maTinh}
              loading={danhMucPhuong.isPending}
              loadError={danhMucPhuong.isError ? LOI_DANH_MUC : undefined}
              onRetry={danhMucPhuong.retry}
            />
          </View>
        </View>
      </View>

      {/* Card 2: Kinh nghiệm huấn luyện */}
      <View className="gap-2.5 rounded-2xl border border-border bg-card p-3.5">
        <View className="flex-row items-center gap-1.5">
          <Ionicons name="ribbon-outline" size={16} color={colors.text} />
          <Text className="text-sm font-bold text-card-foreground">
            Kinh nghiệm huấn luyện
          </Text>
        </View>
        <View className="flex-row flex-wrap gap-2">
          {KINH_NGHIEM_OPTIONS.map((opt) => {
            const active = kinhNghiem === opt.key;
            return (
              <Pressable
                key={opt.key}
                onPress={() => setKinhNghiem(opt.key)}
                className={`rounded-full px-3 py-[5px] ${
                  active ? 'bg-primary' : 'border border-border bg-background'
                }`}
              >
                <Text
                  className={`text-xs font-semibold ${
                    active ? 'text-primary-foreground' : 'text-foreground'
                  }`}
                >
                  {opt.label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {/* Card 3: Mục tiêu / Chuyên môn */}
      <View className="gap-2.5 rounded-2xl border border-border bg-card p-3.5">
        <View className="flex-row items-center gap-1.5">
          <Ionicons name="barbell-outline" size={16} color={colors.text} />
          <Text className="text-sm font-bold text-card-foreground">
            Mục tiêu / Chuyên môn
          </Text>
        </View>
        {danhMucCha.isError ? (
          <Pressable accessibilityRole="button" onPress={danhMucCha.retry}>
            <Text className="text-xs text-destructive">
              Không tải được danh sách chuyên môn. Bấm để thử lại.
            </Text>
          </Pressable>
        ) : null}
        <View className="flex-row flex-wrap gap-2">
          <Pressable
            onPress={() => setChuyenMon(null)}
            className={`rounded-full px-3 py-[5px] ${
              chuyenMon === null ? 'bg-primary' : 'border border-border bg-background'
            }`}
          >
            <Text
              className={`text-xs font-semibold ${
                chuyenMon === null ? 'text-primary-foreground' : 'text-foreground'
              }`}
            >
              Tất cả
            </Text>
          </Pressable>

          {chuyenMonList.map((cm) => {
            const active = chuyenMon === cm.ma;
            return (
              <Pressable
                key={cm.ma}
                onPress={() => setChuyenMon(active ? null : cm.ma)}
                className={`flex-row items-center gap-1.5 rounded-full px-3 py-[5px] ${
                  active ? 'bg-primary' : 'border border-border bg-background'
                }`}
              >
                <Ionicons
                  name={cm.icon}
                  size={13}
                  color={active ? colors.onPrimary : colors.text}
                />
                <Text
                  className={`text-xs font-semibold ${
                    active ? 'text-primary-foreground' : 'text-foreground'
                  }`}
                >
                  {cm.ten}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      {!isLoading && (!isError || pts.length > 0) ? (
        <View className="flex-row items-center justify-between px-1 pt-1">
          <Text className="text-sm text-muted-foreground">
            Kết quả: <Text className="font-bold text-foreground">{total} PT</Text> phù hợp
          </Text>
          {!showHeader && coBoLoc ? (
            <Pressable
              onPress={datLai}
              className="flex-row items-center gap-1 rounded-full border border-border bg-card px-2.5 py-1"
            >
              <Ionicons name="refresh-outline" size={13} color={colors.text} />
              <Text className="text-xs font-semibold text-foreground">Đặt lại</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
  );

  return (
    <View className="flex-1 bg-background">
      {showHeader ? (
        <View className="flex-row items-center justify-between px-4 py-3">
          <Pressable
            hitSlop={8}
            accessibilityLabel="Quay lại"
            onPress={() => router.back()}
            className="h-9 w-9 items-center justify-center rounded-full"
          >
            <Ionicons name="chevron-back" size={24} color={colors.text} />
          </Pressable>
          <Text className="text-lg font-bold text-foreground">Tìm PT</Text>
          <Pressable
            onPress={datLai}
            className="flex-row items-center gap-1 rounded-full border border-border bg-card px-3 py-1.5"
          >
            <Ionicons name="refresh-outline" size={14} color={colors.text} />
            <Text className="text-xs font-semibold text-foreground">Đặt lại</Text>
          </Pressable>
        </View>
      ) : null}

      <FlatList
        data={pts}
        keyExtractor={(item) => item.tai_khoan_id}
        contentContainerClassName="gap-3 px-4 pb-8"
        // Bảng chọn khu vực là Modal nằm trong danh sách này: thiếu dòng dưới thì lần chạm đầu chỉ đóng bàn phím.
        keyboardShouldPersistTaps="handled"
        onEndReachedThreshold={0.5}
        onEndReached={() => {
          if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
        }}
        ListFooterComponent={
          isFetchingNextPage ? (
            <ActivityIndicator accessibilityLabel="Đang tải thêm" color={colors.primary} />
          ) : undefined
        }
        ListHeaderComponent={boLocHeader}
        renderItem={({ item }) => (
          <ThePt
            item={item}
            chuyenMonTenMap={chuyenMonTenMap}
            khuVucTenMap={khuVucTenMap}
            onPress={() =>
              moMan(router, {
                pathname: '/ho-so',
                params: { taiKhoanId: item.tai_khoan_id },
              } as unknown as Href)
            }
          />
        )}
        ListEmptyComponent={
          isLoading ? (
            <View className="py-6">
              <LoadingState />
            </View>
          ) : isError ? (
            <View className="py-6">
              <ErrorState
                message="Không tải được danh sách PT."
                onRetry={() => {
                  void refetch();
                  if (danhMucCha.isError) danhMucCha.retry();
                }}
              />
            </View>
          ) : (
            <EmptyState message="Không tìm thấy PT phù hợp với bộ lọc hiện tại." />
          )
        }
      />
    </View>
  );
}

export function TimPtScreen() {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom', 'left', 'right']}>
      <TimPtSection showHeader />
    </SafeAreaView>
  );
}
