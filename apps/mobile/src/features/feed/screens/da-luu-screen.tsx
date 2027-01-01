import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SubHeader } from '@/shared/ui-kit';
import { TAB_DA_LUU } from '../api/feed-api';
import { PostList } from '../components/post-list';
import { postActionTemplates } from '../config/feed-config';
import { useFeedPosts } from '../hooks/use-feed-posts';
import { useTuongTacBaiViet } from '../hooks/use-tuong-tac-bai-viet';

/** Bài viết đã lưu, mở từ tab "Cá nhân". */
export function DaLuuScreen() {
  const router = useRouter();
  const ds = useFeedPosts(TAB_DA_LUU);
  const tuongTac = useTuongTacBaiViet(ds.posts);

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom', 'left', 'right']}>
      <SubHeader
        title="Bài viết đã lưu"
        onBack={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
        className="border-b border-border bg-card"
      />
      <View className="flex-1">
        <PostList
          posts={tuongTac.posts}
          actionTemplates={postActionTemplates}
          {...tuongTac.listProps}
          emptyText="Bạn chưa lưu bài viết nào."
          loiText="Không tải được bài viết đã lưu"
          isLoading={ds.isPending}
          isError={ds.isError}
          onRetry={() => void ds.refetch()}
          onRefresh={() => void ds.lamMoi()}
          refreshing={ds.isRefetching}
          isFetchingNextPage={ds.isFetchingNextPage}
          loiTaiThem={ds.isFetchNextPageError ? ds.error : null}
          hasNextPage={ds.hasNextPage}
          onEndReached={() => {
            if (ds.hasNextPage && !ds.isFetchingNextPage) void ds.fetchNextPage();
          }}
        />
      </View>
      {tuongTac.overlays}
    </SafeAreaView>
  );
}
