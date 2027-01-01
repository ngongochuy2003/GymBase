import { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { keepPreviousData, useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { type Href, useRouter } from 'expo-router';
import Ionicons from '@expo/vector-icons/Ionicons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from '@/components/ui/font-text';
import { FlatList, ScrollView } from '@/components/ui/scroll';
import { ApiError } from '@/core/api/api-error';
import { useSession } from '@/core/auth/session';
import { khoaMuc, lichSuTimKiem, type MucLichSu } from '@/core/storage/lich-su-tim-kiem';
import { PostList, postActionTemplates, useTuongTacBaiViet } from '@/features/feed';
import { moMan } from '@/shared/navigation';
import { useThemeColors } from '@/shared/theme/theme';
import { FilterChips, RemoteImage } from '@/shared/ui-kit';
import { timKiemApi, type LoaiNguoi, type NguoiTimKiem } from '../api/tim-kiem-api';

export const TIM_KIEM_QUERY_KEY = ['tim-kiem'] as const;
const TOI_THIEU = 2;
const TOI_DA = 50;
const CHO_GO_MS = 300;
const CACHE_MS = 30_000;

type Tab = 'tat_ca' | 'nguoi' | 'bai_viet';
const TABS: { id: Tab; label: string }[] = [
  { id: 'tat_ca', label: 'Tất cả' },
  { id: 'nguoi', label: 'Người' },
  { id: 'bai_viet', label: 'Bài viết' },
];
const LOC_NGUOI: { id: LoaiNguoi; label: string }[] = [
  { id: 'tat_ca', label: 'Tất cả' },
  { id: 'pt', label: 'PT' },
  { id: 'hoc_vien', label: 'Học viên' },
];

const loiTimKiem = (error: unknown) =>
  error instanceof ApiError ? error.message : 'Không tìm được. Vui lòng thử lại.';
const khongThay = (tuKhoa: string) => `Không tìm thấy kết quả cho "${tuKhoa}"`;

function DongNguoi({ nguoi, onPress }: { nguoi: NguoiTimKiem; onPress(): void }) {
  const phu = [
    nguoi.ten_nguoi_dung ? `@${nguoi.ten_nguoi_dung}` : null,
    nguoi.quan_he === 'ban_be' ? 'Bạn bè' : null,
    nguoi.quan_he === 'dang_theo_doi' ? 'Đang theo dõi' : null,
  ]
    .filter(Boolean)
    .join(' · ');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nguoi.ten_hien_thi}
      className="min-h-[60px] flex-row items-center gap-[12px] px-[16px] py-[8px]"
      onPress={onPress}
    >
      <View className="h-[44px] w-[44px] items-center justify-center overflow-hidden rounded-full bg-secondary">
        {nguoi.anh_dai_dien_url ? (
          <RemoteImage
            circle
            uri={nguoi.anh_dai_dien_url}
            resizeMode="cover"
            style={{ width: '100%', height: '100%' }}
          />
        ) : (
          <Text className="text-[16px] font-bold text-secondary-foreground">
            {nguoi.ten_hien_thi.charAt(0).toUpperCase()}
          </Text>
        )}
      </View>
      <View className="flex-1">
        <View className="flex-row items-center gap-[6px]">
          <Text numberOfLines={1} className="shrink text-[15px] font-semibold text-foreground">
            {nguoi.ten_hien_thi}
          </Text>
          {nguoi.la_pt ? (
            <View className="rounded-full bg-secondary px-[8px] py-[2px]">
              <Text className="text-[12px] font-bold text-secondary-foreground">PT</Text>
            </View>
          ) : null}
        </View>
        {phu ? <Text className="text-[13px] text-muted-foreground">{phu}</Text> : null}
      </View>
    </Pressable>
  );
}

function ThongBaoLoi({ error, onRetry }: { error: unknown; onRetry(): void }) {
  return (
    <View className="items-center gap-[12px] px-[16px] py-[40px]">
      <Text className="text-center text-[14px] text-muted-foreground">{loiTimKiem(error)}</Text>
      <Pressable
        accessibilityRole="button"
        className="rounded-full bg-primary px-[16px] py-[8px]"
        onPress={onRetry}
      >
        <Text className="text-[14px] font-bold text-primary-foreground">Thử lại</Text>
      </Pressable>
    </View>
  );
}

export function TimKiemScreen() {
  const router = useRouter();
  const { user } = useSession();
  const taiKhoanId = user?.id ?? '';
  const { colors } = useThemeColors();

  const [chu, setChu] = useState('');
  const [daGo, setDaGo] = useState('');
  /** Từ khóa đã bấm tìm; null là còn đang gõ. */
  const [daTim, setDaTim] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('tat_ca');
  const [loai, setLoai] = useState<LoaiNguoi>('tat_ca');
  const [lichSu, setLichSu] = useState<MucLichSu[]>([]);

  const tuKhoa = chu.trim();
  const duDai = tuKhoa.length >= TOI_THIEU;

  useEffect(() => {
    const hen = setTimeout(() => setDaGo(tuKhoa), CHO_GO_MS);
    return () => clearTimeout(hen);
  }, [tuKhoa]);

  useEffect(() => {
    void lichSuTimKiem.doc(taiKhoanId).then(setLichSu);
  }, [taiKhoanId]);

  const ghiLichSu = useCallback(
    (moi: MucLichSu[]) => {
      setLichSu(moi);
      void lichSuTimKiem.ghi(taiKhoanId, moi);
    },
    [taiKhoanId],
  );
  const themLichSu = useCallback(
    (muc: MucLichSu) =>
      ghiLichSu([muc, ...lichSu.filter((m) => khoaMuc(m) !== khoaMuc(muc))].slice(0, 10)),
    [ghiLichSu, lichSu],
  );

  const tim = (giaTri: string) => {
    const sach = giaTri.trim();
    if (sach.length < TOI_THIEU) return;
    setChu(sach);
    setDaGo(sach);
    setDaTim(sach);
    setTab('tat_ca');
    setLoai('tat_ca');
    themLichSu({ loai: 'tu_khoa', tuKhoa: sach });
  };

  const moHoSo = (id: string) =>
    moMan(router, { pathname: '/(protected)/ho-so', params: { taiKhoanId: id } });

  const goiY = useQuery({
    queryKey: [...TIM_KIEM_QUERY_KEY, 'goi-y', daGo],
    enabled: daTim === null && daGo.length >= TOI_THIEU,
    queryFn: ({ signal }) => timKiemApi.timNguoi({ tuKhoa: daGo, pageSize: 5, signal }),
    staleTime: CACHE_MS,
    placeholderData: keepPreviousData,
  });

  const baNguoi = useQuery({
    queryKey: [...TIM_KIEM_QUERY_KEY, 'dau', daTim],
    enabled: daTim !== null && tab === 'tat_ca',
    queryFn: ({ signal }) => timKiemApi.timNguoi({ tuKhoa: daTim!, pageSize: 3, signal }),
    staleTime: CACHE_MS,
  });

  const dsNguoi = useInfiniteQuery({
    queryKey: [...TIM_KIEM_QUERY_KEY, 'nguoi', daTim, loai],
    enabled: daTim !== null && tab === 'nguoi',
    queryFn: ({ pageParam, signal }) =>
      timKiemApi.timNguoi({ tuKhoa: daTim!, loai, cursor: pageParam, signal }),
    initialPageParam: null as string | null,
    getNextPageParam: (cuoi) => cuoi.cursor ?? undefined,
    staleTime: CACHE_MS,
  });

  const dsBai = useInfiniteQuery({
    queryKey: [...TIM_KIEM_QUERY_KEY, 'bai-viet', daTim],
    enabled: daTim !== null && tab !== 'nguoi',
    queryFn: ({ pageParam, signal }) =>
      timKiemApi.timBaiViet({ tuKhoa: daTim!, cursor: pageParam, signal }),
    initialPageParam: null as string | null,
    getNextPageParam: (cuoi) => cuoi.cursor ?? undefined,
    staleTime: CACHE_MS,
  });

  const baiViet = useMemo(() => dsBai.data?.pages.flatMap((p) => p.muc) ?? [], [dsBai.data]);
  const tuongTac = useTuongTacBaiViet(baiViet);

  const dongNguoi = (nguoi: NguoiTimKiem, luu = false) => (
    <DongNguoi
      key={nguoi.tai_khoan_id}
      nguoi={nguoi}
      onPress={() => {
        if (luu) {
          themLichSu({
            loai: 'nguoi',
            taiKhoanId: nguoi.tai_khoan_id,
            ten: nguoi.ten_hien_thi,
            tenNguoiDung: nguoi.ten_nguoi_dung,
          });
        }
        moHoSo(nguoi.tai_khoan_id);
      }}
    />
  );

  const dangCho = <ActivityIndicator className="py-[24px]" color={colors.primary} />;

  function veLichSu() {
    if (lichSu.length === 0) {
      return (
        <Text className="px-[16px] py-[40px] text-center text-[14px] text-muted-foreground">
          Nhập ít nhất {TOI_THIEU} ký tự để tìm người và bài viết.
        </Text>
      );
    }
    return (
      <>
        <View className="flex-row items-center justify-between px-[16px] py-[8px]">
          <Text className="text-[15px] font-bold text-foreground">Tìm kiếm gần đây</Text>
          <Pressable accessibilityRole="button" hitSlop={8} onPress={() => ghiLichSu([])}>
            <Text className="text-[14px] font-semibold text-primary">Xóa hết</Text>
          </Pressable>
        </View>
        {lichSu.map((muc) => {
          const nhan = muc.loai === 'nguoi' ? muc.ten : muc.tuKhoa;
          return (
            <View key={khoaMuc(muc)} className="flex-row items-center px-[16px]">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Tìm lại ${nhan}`}
                className="min-h-[48px] flex-1 flex-row items-center gap-[12px]"
                onPress={() => (muc.loai === 'nguoi' ? moHoSo(muc.taiKhoanId) : tim(muc.tuKhoa))}
              >
                <Ionicons
                  name={muc.loai === 'nguoi' ? 'person-outline' : 'time-outline'}
                  size={20}
                  color={colors.muted}
                />
                <Text numberOfLines={1} className="flex-1 text-[15px] text-foreground">
                  {nhan}
                </Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Xóa ${nhan} khỏi lịch sử`}
                hitSlop={10}
                className="p-[8px]"
                onPress={() => ghiLichSu(lichSu.filter((m) => khoaMuc(m) !== khoaMuc(muc)))}
              >
                <Ionicons name="close" size={18} color={colors.muted} />
              </Pressable>
            </View>
          );
        })}
      </>
    );
  }

  function veGoiY() {
    return (
      <>
        <Pressable
          accessibilityRole="button"
          className="min-h-[48px] flex-row items-center gap-[12px] px-[16px]"
          onPress={() => tim(tuKhoa)}
        >
          <Ionicons name="search" size={20} color={colors.primary} />
          <Text numberOfLines={1} className="flex-1 text-[15px] font-semibold text-primary">
            Tìm &quot;{tuKhoa}&quot;
          </Text>
        </Pressable>
        {goiY.isError && !goiY.data ? (
          <ThongBaoLoi error={goiY.error} onRetry={() => void goiY.refetch()} />
        ) : goiY.isLoading ? (
          dangCho
        ) : (
          goiY.data?.muc.map((n) => dongNguoi(n, true))
        )}
      </>
    );
  }

  function veNguoi() {
    if (dsNguoi.isLoading) return dangCho;
    if (dsNguoi.isError && !dsNguoi.data) {
      return <ThongBaoLoi error={dsNguoi.error} onRetry={() => void dsNguoi.refetch()} />;
    }
    return (
      <FlatList
        data={dsNguoi.data?.pages.flatMap((p) => p.muc) ?? []}
        keyExtractor={(n) => n.tai_khoan_id}
        renderItem={({ item }) => dongNguoi(item)}
        keyboardShouldPersistTaps="handled"
        // Tải thêm lỗi thì chờ bấm "Thử lại": tự tải tiếp sẽ gọi lại mãi khi mất mạng.
        onEndReached={() => {
          if (
            dsNguoi.hasNextPage &&
            !dsNguoi.isFetchingNextPage &&
            !dsNguoi.isFetchNextPageError
          ) {
            void dsNguoi.fetchNextPage();
          }
        }}
        onEndReachedThreshold={0.5}
        ListEmptyComponent={
          <Text className="px-[16px] py-[40px] text-center text-[14px] text-muted-foreground">
            {khongThay(daTim ?? '')}
          </Text>
        }
        ListFooterComponent={
          dsNguoi.isFetchingNextPage ? (
            dangCho
          ) : dsNguoi.isFetchNextPageError ? (
            <ThongBaoLoi error={dsNguoi.error} onRetry={() => void dsNguoi.fetchNextPage()} />
          ) : undefined
        }
      />
    );
  }

  function veBaiViet() {
    const nguoiDau = tab === 'tat_ca' ? (baNguoi.data?.muc ?? []) : [];
    const khoiNguoi =
      nguoiDau.length > 0 ? (
        <View className="border-b border-border pb-[8px]">
          <View className="flex-row items-center justify-between px-[16px] py-[8px]">
            <Text className="text-[15px] font-bold text-foreground">Người</Text>
            <Pressable accessibilityRole="button" hitSlop={8} onPress={() => setTab('nguoi')}>
              <Text className="text-[14px] font-semibold text-primary">Xem tất cả</Text>
            </Pressable>
          </View>
          {nguoiDau.map((n) => dongNguoi(n))}
        </View>
      ) : undefined;
    if (dsBai.isError && !dsBai.data) {
      return <ThongBaoLoi error={dsBai.error} onRetry={() => void dsBai.refetch()} />;
    }
    return (
      <PostList
        posts={tuongTac.posts}
        actionTemplates={postActionTemplates}
        {...tuongTac.listProps}
        header={khoiNguoi}
        emptyText={khoiNguoi ? `Không có bài viết nào chứa "${daTim}"` : khongThay(daTim ?? '')}
        isLoading={dsBai.isLoading}
        isFetchingNextPage={dsBai.isFetchingNextPage}
        loiTaiThem={dsBai.isFetchNextPageError ? dsBai.error : null}
        hasNextPage={dsBai.hasNextPage}
        onEndReached={() => {
          if (dsBai.hasNextPage && !dsBai.isFetchingNextPage) void dsBai.fetchNextPage();
        }}
      />
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'left', 'right']}>
      <View className="flex-row items-center gap-[8px] px-[12px] py-[8px]">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          hitSlop={10}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/home' as Href))}
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <View className="min-h-[44px] flex-1 flex-row items-center gap-[8px] rounded-full border border-border bg-card px-[14px]">
          <Ionicons name="search" size={18} color={colors.muted} />
          <TextInput
            autoFocus
            accessibilityLabel="Từ khóa tìm kiếm"
            className="flex-1 py-[8px] text-[15px] text-foreground"
            placeholder="Tìm người, bài viết"
            placeholderTextColor={colors.muted}
            returnKeyType="search"
            maxLength={TOI_DA}
            value={chu}
            onChangeText={(giaTri) => {
              setChu(giaTri);
              setDaTim(null);
            }}
            onSubmitEditing={() => tim(chu)}
          />
          {chu ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Xóa chữ"
              hitSlop={10}
              onPress={() => {
                setChu('');
                setDaTim(null);
              }}
            >
              <Ionicons name="close-circle" size={18} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>
      </View>

      {daTim === null ? (
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="pb-[24px]">
          {duDai ? veGoiY() : veLichSu()}
        </ScrollView>
      ) : (
        <View className="flex-1">
          {/* ScrollView ngang tự giãn theo chiều cao còn trống; bọc View để hàng chip chỉ cao bằng chip. */}
          <View>
            <FilterChips items={TABS} activeId={tab} onChange={(id) => setTab(id as Tab)} />
          </View>
          {tab === 'nguoi' ? (
            <>
              <View>
                <FilterChips
                  items={LOC_NGUOI}
                  activeId={loai}
                  onChange={(id) => setLoai(id as LoaiNguoi)}
                />
              </View>
              {veNguoi()}
            </>
          ) : (
            veBaiViet()
          )}
        </View>
      )}
      {tuongTac.overlays}
    </SafeAreaView>
  );
}
