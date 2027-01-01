import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ScrollView } from '@/components/ui/scroll';
import { Text } from '@/components/ui/font-text';
import { toApiError } from '@/core/api/api-error';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/ui';
import { useThemeColors } from '@/shared/theme/theme';
import { OThuVien } from '../components/thu-vien-tep';
import { useTatCaTep } from '../hooks/use-tin-nhan';

/** Toàn bộ ảnh và video đã tải của cuộc trò chuyện, dạng lưới 3 cột. */
export function TepChatScreen({ cuocTroChuyenId }: { cuocTroChuyenId?: string }) {
  const router = useRouter();
  const { colors } = useThemeColors();
  const tatCa = useTatCaTep(cuocTroChuyenId);
  const tep = tatCa.data?.pages.flat() ?? [];
  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom', 'left', 'right']}>
      <View className="flex-row items-center gap-2.5 border-b border-border bg-card px-3 py-2.5">
        <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" hitSlop={8} onPress={() => router.back()} className="h-9 w-9 items-center justify-center rounded-full">
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text className="text-lg font-bold text-card-foreground">Ảnh, video</Text>
      </View>
      {tatCa.isPending ? (
        <View className="p-4">
          <LoadingState />
        </View>
      ) : tep.length === 0 && tatCa.isError ? (
        <View className="p-4">
          <ErrorState
            message={toApiError(tatCa.error).message}
            onRetry={() => void tatCa.refetch()}
          />
        </View>
      ) : tep.length === 0 ? (
        <View className="p-4">
          <EmptyState message="Chưa có ảnh hay video nào trong cuộc trò chuyện." />
        </View>
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerClassName="flex-row flex-wrap p-1"
          scrollEventThrottle={100}
          onScroll={({ nativeEvent: e }) => {
            const gan = e.layoutMeasurement.height + e.contentOffset.y >= e.contentSize.height - 300;
            if (gan && tatCa.hasNextPage && !tatCa.isFetchingNextPage) void tatCa.fetchNextPage();
          }}
        >
          {tep.map((t) => (
            <View key={t.id} className="w-1/3 p-0.5">
              <OThuVien tep={t} />
            </View>
          ))}
        </ScrollView>
      )}
    </SafeAreaView>
  );
}
