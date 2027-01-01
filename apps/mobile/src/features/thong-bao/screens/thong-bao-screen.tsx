import { useCallback, useRef, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { FlatList } from '@/components/ui/scroll';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { toApiError } from '@/core/api/api-error';
import { useOptionalSession } from '@/core/auth/session';
import { traCuuDieuHuongLoTrinh } from '@/features/lo-trinh';
import { Icon } from '@/shared/icons';
import { moMan } from '@/shared/navigation';
import {
  duongDanCuaThongBaoAsync,
  useDanhDauDaDoc,
  useDanhDauTatCaDaDoc,
  useHopThu,
  type ThongBaoDto,
} from '@/shared/notifications';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/ui';
import { useTheme } from '@/shared/theme/theme';
import { baoToast } from '@/shared/ui-kit';
import { DongThongBao } from '../components/dong-thong-bao';
import { KhuVucThu } from '../components/khu-vuc-thu';

/** Hộp thông báo: mới nhất trước, kéo xuống để tải lại, cuộn tới cuối để tải thêm. Bấm một dòng thì đánh dấu đã đọc và mở màn tương ứng. */
export function ThongBaoScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const hopThu = useHopThu();
  const { mutate: danhDauDaDoc } = useDanhDauDaDoc();
  const tatCaDaDoc = useDanhDauTatCaDaDoc();

  const coChuaDoc = hopThu.thongBaos.some((t) => !t.da_doc);

  const handleBack = useCallback(() => {
    if (router.canGoBack()) router.back();
    else moMan(router, '/home');
  }, [router]);

  const nguoiDungId = useOptionalSession()?.user?.id;
  // Tra màn cần mở có thể mất vài giây; bấm thêm trong lúc đó thì bỏ qua để không mở chồng nhiều màn.
  const [dangMoId, setDangMoId] = useState<string | null>(null);
  const dangMo = useRef(false);
  const handlePress = useCallback(
    async (thongBao: ThongBaoDto) => {
      if (dangMo.current) return;
      if (!thongBao.da_doc) danhDauDaDoc(thongBao.id);
      // Thông báo từ quản trị không gắn với màn nào; dòng trong hộp thư chỉ hiện hai dòng nên mở đủ nội dung tại chỗ.
      if (thongBao.loai_thong_bao === 'he_thong') {
        Alert.alert(thongBao.tieu_de, thongBao.noi_dung ?? undefined);
        return;
      }
      dangMo.current = true;
      setDangMoId(thongBao.id);
      try {
        moMan(
          router,
          await duongDanCuaThongBaoAsync(thongBao, traCuuDieuHuongLoTrinh(nguoiDungId)),
        );
      } finally {
        dangMo.current = false;
        setDangMoId(null);
      }
    },
    [danhDauDaDoc, router, nguoiDungId],
  );

  const handleEndReached = useCallback(() => {
    if (hopThu.hasNextPage && !hopThu.isFetchingNextPage) void hopThu.fetchNextPage();
  }, [hopThu]);

  // Đang có danh sách thì tải lại lỗi vẫn giữ danh sách, chỉ báo một câu.
  const handleRefresh = useCallback(async () => {
    const { error } = await hopThu.refetch();
    if (error) baoToast(toApiError(error).message);
  }, [hopThu]);

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <View className="flex-row items-center gap-2 px-4 py-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          hitSlop={8}
          onPress={handleBack}
        >
          <Icon name="back" size={28} color={colors.text} />
        </Pressable>
        <Text variant="large" className="flex-1">
          Thông báo
        </Text>
        <Button
          variant="link"
          size="sm"
          disabled={!coChuaDoc}
          loading={tatCaDaDoc.isPending}
          onPress={() => tatCaDaDoc.mutate(undefined)}
        >
          <Text>Đọc tất cả</Text>
        </Button>
      </View>

      {hopThu.isPending ? (
        <LoadingState />
      ) : hopThu.isLoadingError ? (
        <View className="p-4">
          <ErrorState
            message={toApiError(hopThu.error).message}
            onRetry={() => void hopThu.refetch()}
          />
        </View>
      ) : (
        <FlatList
          testID="hop-thu"
          className="flex-1"
          contentContainerStyle={{ paddingBottom: insets.bottom + 16 }}
          data={hopThu.thongBaos}
          keyExtractor={(item) => item.id}
          renderItem={({ item }) => (
            <DongThongBao
              thongBao={item}
              dangMo={item.id === dangMoId}
              onPress={(t) => void handlePress(t)}
            />
          )}
          onEndReached={handleEndReached}
          onEndReachedThreshold={0.4}
          refreshing={hopThu.isRefetching && !hopThu.isFetchingNextPage}
          onRefresh={() => void handleRefresh()}
          ListEmptyComponent={
            <View className="p-4">
              <EmptyState message="Chưa có thông báo nào." />
            </View>
          }
        />
      )}

      {__DEV__ ? <KhuVucThu paddingBottom={insets.bottom + 16} /> : null}
    </View>
  );
}
