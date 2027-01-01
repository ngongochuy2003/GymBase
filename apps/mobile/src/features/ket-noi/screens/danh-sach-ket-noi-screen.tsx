import { useEffect, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { Text, TextInput } from '@/components/ui/font-text';
import { FlatList } from '@/components/ui/scroll';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useSession } from '@/core/auth/session';
import { moMan } from '@/shared/navigation';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/ui';
import { useTheme } from '@/shared/theme/theme';
import { DongKetNoi } from '../components/dong-ket-noi';
import { useDanhSachKetNoi } from '../hooks/use-ket-noi';
import { laVaiTroPt, type TabKetNoi, type VaiTroKetNoiFilter } from '../types';

type Props = {
  initialTab?: TabKetNoi;
  taiKhoanId?: string;
};

const CHO_GO_MS = 300;

const TAB_TITLES: Record<TabKetNoi, string> = {
  'ban-be': 'Bạn bè',
  'dang-theo-doi': 'Đang theo dõi',
  'nguoi-theo-doi': 'Người theo dõi',
};

export function DanhSachKetNoiScreen({ initialTab = 'ban-be', taiKhoanId }: Props) {
  const router = useRouter();
  const { user } = useSession();
  const { colors } = useTheme();
  const [vaiTro, setVaiTro] = useState<VaiTroKetNoiFilter>('tat_ca');
  const [moTimKiem, setMoTimKiem] = useState(false);
  const [search, setSearch] = useState('');
  const [tuKhoaGui, setTuKhoaGui] = useState('');

  useEffect(() => {
    const hen = setTimeout(() => setTuKhoaGui(search.trim()), CHO_GO_MS);
    return () => clearTimeout(hen);
  }, [search]);

  // Lấy danh sách đầy đủ của tab hiện tại để tính chính xác tổng số, số PT và số Học viên trên pill lọc.
  const { data: tatCaData } = useDanhSachKetNoi(initialTab, {
    taiKhoanId,
    vaiTro: 'tat_ca',
    search: '',
  });

  const { data, isLoading, isError, refetch } = useDanhSachKetNoi(initialTab, {
    taiKhoanId,
    vaiTro,
    search: tuKhoaGui,
  });

  const { tongSo, soPt, soHocVien } = useMemo(() => {
    const list = tatCaData ?? [];
    let ptCount = 0;
    let hvCount = 0;
    for (const item of list) {
      if (laVaiTroPt(item.loai_nguoi_dung)) {
        ptCount += 1;
      } else {
        hvCount += 1;
      }
    }
    return {
      tongSo: list.length,
      soPt: ptCount,
      soHocVien: hvCount,
    };
  }, [tatCaData]);

  // Chưa tải được thì không ghi số, để không hiểu nhầm là chưa có ai.
  const kemSo = (nhan: string, so: number) =>
    tatCaData ? `${nhan} (${so.toLocaleString('vi-VN')})` : nhan;
  const tieuDe = kemSo(TAB_TITLES[initialTab], tongSo);

  const filters: { key: VaiTroKetNoiFilter; label: string }[] = [
    { key: 'tat_ca', label: 'Tất cả' },
    { key: 'pt', label: kemSo('PT', soPt) },
    { key: 'hoc_vien', label: kemSo('Học viên', soHocVien) },
  ];

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'left', 'right']}>
      {/* Header giống Figma: nút quay lại | Tiêu đề (số lượng) | icon kính lúp */}
      <View className="flex-row items-center justify-between px-4 py-3">
        <Pressable
          hitSlop={8}
          accessibilityLabel="Quay lại"
          onPress={() => router.back()}
          className="h-9 w-9 items-center justify-center rounded-full"
        >
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>

        <Text className="text-lg font-bold text-foreground">{tieuDe}</Text>

        <Pressable
          hitSlop={8}
          accessibilityLabel="Tìm kiếm"
          onPress={() => {
            setMoTimKiem((prev) => {
              if (prev) setSearch('');
              return !prev;
            });
          }}
          className="h-9 w-9 items-center justify-center rounded-full"
        >
          <Ionicons
            name={moTimKiem ? 'close-outline' : 'search-outline'}
            size={22}
            color={colors.text}
          />
        </Pressable>
      </View>

      {moTimKiem ? (
        <View className="px-4 pb-2">
          <View className="flex-row items-center gap-2 rounded-xl border border-border bg-card px-3 py-2">
            <Ionicons name="search-outline" size={18} color={colors.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Tìm theo tên hoặc @username"
              placeholderTextColor={colors.muted}
              className="flex-1 text-sm text-foreground"
              autoCapitalize="none"
              autoCorrect={false}
              autoFocus
            />
            {search.length > 0 ? (
              <Pressable hitSlop={8} onPress={() => setSearch('')}>
                <Ionicons name="close-circle" size={18} color={colors.muted} />
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      {/* 3 pill lọc vai trò: Tất cả | PT (n) | Học viên (n) */}
      <View className="flex-row items-center gap-2 px-4 pb-3 pt-1">
        {filters.map((f) => {
          const active = vaiTro === f.key;
          return (
            <Pressable
              key={f.key}
              onPress={() => setVaiTro(f.key)}
              className={`rounded-full px-3.5 py-1.5 ${
                active ? 'bg-primary' : 'border border-border bg-card'
              }`}
            >
              <Text
                className={`text-xs font-semibold ${
                  active ? 'text-primary-foreground' : 'text-foreground'
                }`}
              >
                {f.label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {isLoading ? (
        <View className="flex-1 px-4">
          <LoadingState />
        </View>
      ) : isError && !data ? (
        <View className="flex-1 px-4">
          <ErrorState
            message="Không tải được danh sách kết nối."
            onRetry={() => {
              void refetch();
            }}
          />
        </View>
      ) : (
        <FlatList
          data={data ?? []}
          keyExtractor={(item) => item.tai_khoan_id}
          contentContainerClassName="px-4 pb-8"
          renderItem={({ item }) => (
            <DongKetNoi
              item={item}
              tab={initialTab}
              isSelf={item.tai_khoan_id === user?.id}
              onPressHoSo={(id) =>
                moMan(router, {
                  pathname: '/ho-so',
                  params: { taiKhoanId: id },
                } as unknown as Href)
              }
            />
          )}
          ListEmptyComponent={
            <EmptyState message="Chưa có kết nối nào phù hợp với bộ lọc." />
          }
        />
      )}
    </SafeAreaView>
  );
}
