import { useEffect, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import { useColorScheme } from 'nativewind';
import { ActivityIndicator, Modal, Pressable, View } from 'react-native';
import { Text, TextInput } from '@/components/ui/font-text';
import { FlatList, ScrollView } from '@/components/ui/scroll';
import { SafeAreaView } from 'react-native-safe-area-context';
import { MainTabBar } from '@/shared/components/main-tab-bar';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/ui';
import { UserAvatar } from '@/shared/components/user-avatar';
import { useHeaderActions } from '@/shared/navigation';
import { palette } from '@/shared/theme/palette';
import { useTheme } from '@/shared/theme/theme';
import { MainHeader } from '@/shared/components/main-header';
import { useDanhSachHoiThoai } from '../hooks/use-tin-nhan';
import { laNhomChat } from '../logic/dong-bo-tin';
import type { CuocTroChuyen } from '../types';

type FilterTinNhan = 'tat_ca' | 'pt' | 'hoc_vien' | 'nhom' | 'cho';

type NoteMau = {
  id: string;
  ten: string;
  note: string;
  fileId?: string | null;
  taiKhoanId?: string;
};

// TODO(TIN_NHAN_NOTE): thay thế seed note bằng API trạng thái note & online thời gian thực.
const NOTES_MAC_DINH: NoteMau[] = [
  { id: 'n-1', ten: 'Lan Anh', note: 'Bữa trưa ok 🥗' },
  { id: 'n-2', ten: 'Tuấn Anh', note: 'Mai tập nhé 💪' },
  { id: 'n-3', ten: 'Mai Chi', note: 'Đang online' },
  { id: 'n-4', ten: 'Minh Khôi', note: 'Giữ nhịp! 🔥' },
];

function formatThoiGianNgan(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const now = new Date();
  const sameDay =
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate();
  if (sameDay) {
    return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  if (
    d.getFullYear() === yesterday.getFullYear() &&
    d.getMonth() === yesterday.getMonth() &&
    d.getDate() === yesterday.getDate()
  ) {
    return 'Hôm qua';
  }
  return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
}

function DongHoiThoai({
  item,
  onPress,
}: {
  item: CuocTroChuyen;
  onPress: () => void;
}) {
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];
  const laNhom = laNhomChat(item);
  const ten = (laNhom ? item.ten_nhom : item.doi_phuong_ten) ?? 'Cuộc trò chuyện';
  return (
    <Pressable
      onPress={onPress}
      className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-3.5"
    >
      {laNhom ? (
        <View className="h-12 w-12 items-center justify-center rounded-full bg-secondary">
          <Ionicons name="people" size={22} color={colors.primary} />
        </View>
      ) : (
        <View className="relative">
          <UserAvatar
            fileId={item.doi_phuong_anh_id}
            ten={item.doi_phuong_ten}
            sizeClassName="h-12 w-12"
          />
          <View className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-card bg-primary" />
        </View>
      )}

      <View className="flex-1 gap-1">
        <View className="flex-row items-center justify-between gap-2">
          <Text className="flex-1 text-sm font-bold text-card-foreground" numberOfLines={1}>
            {ten}
          </Text>
          {item.tat_thong_bao ? (
            <Ionicons name="notifications-off-outline" size={13} color={colors.muted} />
          ) : null}
          <Text className="text-[11px] text-muted-foreground">
            {formatThoiGianNgan(item.ngay_cap_nhat)}
          </Text>
        </View>

        <View className="flex-row items-center justify-between gap-2">
          <Text className="flex-1 text-xs leading-4 text-muted-foreground" numberOfLines={2}>
            {item.bi_chan
              ? 'Không thể liên hệ'
              : item.tin_nhan_cuoi || 'Bắt đầu cuộc trò chuyện'}
          </Text>
          {item.so_chua_doc > 0 ? (
            <View className="h-5 min-w-[20px] items-center justify-center rounded-full bg-primary px-1.5">
              <Text className="text-[11px] font-bold text-primary-foreground">
                {item.so_chua_doc}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

export function DanhSachTinNhanScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const headerActions = useHeaderActions();
  const [filter, setFilter] = useState<FilterTinNhan>('tat_ca');
  const [search, setSearch] = useState('');
  const [myNote, setMyNote] = useState('');
  const [noteInput, setNoteInput] = useState('');
  const [moNoteModal, setMoNoteModal] = useState(false);

  const chinh = useDanhSachHoiThoai('chinh');
  const cho = useDanhSachHoiThoai('cho');
  const hoiThoaiChinh = chinh.data;
  const hoiThoaiCho = cho.data;

  const soTinChoNhan = (hoiThoaiCho ?? []).filter((x) => !x.la_nguoi_khoi_tao).length;

  const notesHienThi = useMemo<NoteMau[]>(() => {
    const chinh = (hoiThoaiChinh ?? []).filter((h) => !laNhomChat(h));
    if (chinh.length > 0) {
      return chinh.slice(0, 6).map((h, idx) => ({
        id: h.id,
        ten: (h.doi_phuong_ten ?? '').split(' ').slice(-2).join(' '),
        note: NOTES_MAC_DINH[idx % NOTES_MAC_DINH.length]?.note ?? 'Đang online',
        fileId: h.doi_phuong_anh_id,
        taiKhoanId: h.doi_phuong_id ?? undefined,
      }));
    }
    return NOTES_MAC_DINH;
  }, [hoiThoaiChinh]);

  const danhSach = useMemo(() => {
    const nguon = filter === 'cho' ? (hoiThoaiCho ?? []) : (hoiThoaiChinh ?? []);
    const q = search.trim().toLowerCase();

    return nguon.filter((item) => {
      const laNhom = laNhomChat(item);
      if (filter === 'nhom') {
        if (!laNhom) return false;
      } else if (filter === 'pt') {
        const laPt = item.doi_phuong_vai_tro === 'pt' || item.doi_phuong_vai_tro === 'ca_hai';
        if (!laPt) return false;
      } else if (filter === 'hoc_vien') {
        if (item.doi_phuong_vai_tro !== 'hoc_vien') return false;
      }

      if (!q) return true;
      return (
        (item.doi_phuong_ten ?? '').toLowerCase().includes(q) ||
        (item.ten_nhom ?? '').toLowerCase().includes(q) ||
        (item.doi_phuong_username ?? '').toLowerCase().includes(q) ||
        (item.tin_nhan_cuoi ?? '').toLowerCase().includes(q)
      );
    });
  }, [filter, hoiThoaiChinh, hoiThoaiCho, search]);

  const { isLoading, isLoadingError, refetch, hasNextPage, isFetchingNextPage, isFetchNextPageError, fetchNextPage } =
    filter === 'cho' ? cho : chinh;
  const taiThem = () => {
    if (hasNextPage && !isFetchingNextPage) void fetchNextPage();
  };

  // Chip và ô tìm kiếm lọc trên phần đã tải: còn ít kết quả thì tải tiếp, kẻo báo trống trong khi trang sau có.
  const dangLoc = search.trim() !== '' || (filter !== 'tat_ca' && filter !== 'cho');
  const canTaiThem = dangLoc && danhSach.length < 10 && hasNextPage && !isFetchingNextPage && !isFetchNextPageError;
  useEffect(() => {
    if (canTaiThem) void fetchNextPage();
  }, [canTaiThem, fetchNextPage]);

  const filterChips: {
    key: FilterTinNhan;
    label: string;
    icon?: keyof typeof Ionicons.glyphMap;
    badge?: number;
  }[] = [
    { key: 'tat_ca', label: 'Tất cả' },
    { key: 'pt', label: 'PT của tôi', icon: 'barbell-outline' },
    { key: 'hoc_vien', label: 'Học viên', icon: 'person-outline' },
    { key: 'nhom', label: 'Nhóm', icon: 'people-outline' },
    {
      key: 'cho',
      label: 'Tin nhắn chờ',
      icon: 'mail-unread-outline',
      badge: soTinChoNhan,
    },
  ];

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'left', 'right']}>
      <MainHeader
        badgeThongBao={headerActions.rightActions.some((action) => action.id === 'notifications' && action.badge)}
        onSearch={() => headerActions.onActionPress('search')}
        onNotifications={() => headerActions.onActionPress('notifications')}
      />

      <View className="flex-1">
        <View className="gap-3 px-4 pb-2 pt-1">

          {/* Thanh tìm kiếm */}
          <View className="flex-row items-center gap-2 rounded-full border border-border bg-card px-3.5 py-2">
            <Ionicons name="search-outline" size={18} color={colors.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Tìm kiếm tin nhắn, người dùng hoặc nhóm"
              placeholderTextColor={colors.muted}
              className="flex-1 text-sm text-foreground"
              autoCapitalize="none"
              autoCorrect={false}
            />
            {search.length > 0 ? (
              <Pressable hitSlop={8} onPress={() => setSearch('')}>
                <Ionicons name="close-circle" size={18} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>

          {/* Hàng Đăng note & trạng thái */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="flex-row items-end gap-3.5 pt-2"
          >
            <Pressable
              onPress={() => {
                setNoteInput(myNote);
                setMoNoteModal(true);
              }}
              className="w-16 items-center gap-1"
            >
              {myNote ? (
                <View className="rounded-xl border border-border bg-card px-2 py-0.5">
                  <Text className="text-[10px] font-medium text-card-foreground" numberOfLines={1}>
                    {myNote}
                  </Text>
                </View>
              ) : null}
              <View className="h-14 w-14 items-center justify-center rounded-full border border-border bg-secondary">
                <Ionicons name="add" size={24} color={colors.muted} />
              </View>
              <Text className="text-[11px] font-medium text-foreground" numberOfLines={1}>
                Đăng note
              </Text>
            </Pressable>

            {notesHienThi.map((item) => (
              <Pressable
                key={item.id}
                onPress={() => {
                  if (item.taiKhoanId) {
                    router.push({
                      pathname: '/chat',
                      params: { id: item.id },
                    } as unknown as Href);
                  }
                }}
                className="w-16 items-center gap-1"
              >
                <View className="rounded-xl border border-border bg-card px-2 py-0.5">
                  <Text className="text-[10px] font-medium text-card-foreground" numberOfLines={1}>
                    {item.note}
                  </Text>
                </View>
                <View className="relative">
                  <UserAvatar
                    fileId={item.fileId}
                    ten={item.ten}
                    sizeClassName="h-14 w-14"
                  />
                  <View className="absolute bottom-0 right-0 h-3.5 w-3.5 rounded-full border-2 border-background bg-primary" />
                </View>
                <Text className="text-[11px] font-medium text-foreground" numberOfLines={1}>
                  {item.ten}
                </Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Thanh filter: Tất cả | PT của tôi | Học viên | Nhóm | Tin nhắn chờ */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerClassName="flex-row items-center gap-2 py-1"
          >
            {filterChips.map((chip) => {
              const active = filter === chip.key;
              return (
                <Pressable
                  key={chip.key}
                  onPress={() => setFilter(chip.key)}
                  className={`flex-row items-center gap-1.5 rounded-full px-3.5 py-1.5 ${
                    active ? 'bg-primary' : 'border border-border bg-card'
                  }`}
                >
                  {chip.icon ? (
                    <Ionicons
                      name={chip.icon}
                      size={14}
                      color={active ? colors.onPrimary : colors.text}
                    />
                  ) : null}
                  <Text
                    className={`text-xs font-semibold ${
                      active ? 'text-primary-foreground' : 'text-card-foreground'
                    }`}
                  >
                    {chip.label}
                  </Text>
                  {chip.badge && chip.badge > 0 ? (
                    <View
                      className={`rounded-full px-1.5 py-0.5 ${
                        active ? 'bg-card' : 'bg-primary'
                      }`}
                    >
                      <Text
                        className={`text-[10px] font-bold ${
                          active ? 'text-primary' : 'text-primary-foreground'
                        }`}
                      >
                        {chip.badge}
                      </Text>
                    </View>
                  ) : null}
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {isLoading ? (
          <View className="flex-1 px-4 pt-2">
            <LoadingState />
          </View>
        ) : isLoadingError ? (
          <View className="flex-1 px-4 pt-2">
            <ErrorState
              message="Không tải được danh sách tin nhắn."
              onRetry={() => {
                void refetch();
              }}
            />
          </View>
        ) : (
          <FlatList
            data={danhSach}
            keyExtractor={(item) => item.id}
            contentContainerClassName="gap-2.5 px-4 pb-6 pt-1"
            renderItem={({ item }) => (
              <DongHoiThoai
                item={item}
                onPress={() =>
                  router.push({
                    pathname: '/chat',
                    params: { id: item.id },
                  } as unknown as Href)
                }
              />
            )}
            onEndReached={taiThem}
            onEndReachedThreshold={0.5}
            ListFooterComponent={isFetchingNextPage ? <ActivityIndicator color={colors.primary} /> : undefined}
            ListEmptyComponent={
              <EmptyState
                message={
                  filter === 'cho'
                    ? 'Không có tin nhắn chờ nào.'
                    : filter === 'nhom'
                      ? 'Chưa có nhóm chat nào.'
                      : 'Chưa có cuộc trò chuyện nào.'
                }
              />
            }
          />
        )}
      </View>

      {/* Giữ nguyên Footer */}
      <MainTabBar activeId="messages" />

      {/* Modal Đăng note */}
      <Modal
        visible={moNoteModal}
        transparent
        animationType="fade"
        onRequestClose={() => setMoNoteModal(false)}
      >
        <Pressable
          onPress={() => setMoNoteModal(false)}
          className="flex-1 items-center justify-center bg-black/45 px-6"
        >
          <Pressable className="w-full max-w-sm gap-3 rounded-2xl border border-border bg-card p-5">
            <Text className="text-base font-bold text-card-foreground">Đăng note ngắn</Text>
            <TextInput
              value={noteInput}
              onChangeText={(v) => setNoteInput(v.slice(0, 40))}
              placeholder="VD: Mai tập nhé 💪"
              placeholderTextColor={colors.muted}
              maxLength={40}
              className="rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground"
            />
            <View className="flex-row gap-2.5">
              <Pressable
                onPress={() => setMoNoteModal(false)}
                className="flex-1 items-center rounded-xl border border-border bg-background py-2.5"
              >
                <Text className="text-sm font-semibold text-foreground">Hủy</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setMyNote(noteInput.trim());
                  setMoNoteModal(false);
                }}
                className="flex-1 items-center rounded-xl bg-primary py-2.5"
              >
                <Text className="text-sm font-semibold text-primary-foreground">Lưu note</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
