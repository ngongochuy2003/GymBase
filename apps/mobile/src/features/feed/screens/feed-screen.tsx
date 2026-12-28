import { useCallback, useMemo, useState } from 'react';
import { View } from 'react-native';
import { type Href, useRouter } from 'expo-router';
import { useHeaderActions, useTabNavigation } from '@/shared/navigation';
import { ScreenRenderer, registerSection, type ScreenConfig } from '@/shared/screen-config';
import { KienThucSection } from '../components/kien-thuc-section';
import { PostList } from '../components/post-list';
import { TapLuyenSection } from '../components/tap-luyen-section';
import { feedFilters, postActionTemplates } from '../config/feed-config';
import { feedTabs } from '../config/tabs';
import { useFeedPosts } from '../hooks/use-feed-posts';
import { useTuongTacBaiViet } from '../hooks/use-tuong-tac-bai-viet';

registerSection('postList', PostList);
registerSection('tapLuyen', TapLuyenSection);
registerSection('kienThuc', KienThucSection);

export function FeedScreen() {
  const router = useRouter();
  const onTabPress = useTabNavigation();
  const headerActions = useHeaderActions();

  const [activeFilter, setActiveFilter] = useState(feedFilters[0]?.id ?? 'for-you');
  const feed = useFeedPosts(activeFilter);
  const posts = feed.posts;
  const { posts: postsHienThi, listProps, overlays } = useTuongTacBaiViet(posts);

  const handleEndReached = useCallback(() => {
    if (!feed.isFetchingNextPage && feed.hasNextPage) {
      void feed.fetchNextPage();
    }
  }, [feed]);

  const handleRefresh = useCallback(() => {
    void feed.refetch();
  }, [feed]);

  const handleRetry = useCallback(() => {
    void feed.refetch();
  }, [feed]);

  const isLoading = feed.isPending || (feed.isFetching && !feed.isFetchingNextPage);

  const handleFilterChange = useCallback(
    (nextId: string) => {
      if (nextId === 'find-pt') {
        router.push('/tim-pt' as unknown as Href);
        return;
      }
      setActiveFilter(nextId);
    },
    [router],
  );

  const config = useMemo<ScreenConfig>(() => {
    const laTabKhamPha = activeFilter === 'workout' || activeFilter === 'knowledge';
    return {
      id: 'feed',
      scrollable: laTabKhamPha, // Dùng FlatList ảo hóa trong PostList cho Dành cho bạn; ScrollView cho Tập luyện / Kiến thức
      header: {
        ...headerActions,
        onActionPress: (id: string) => {
          if (id === 'search') router.push('/tim-kiem' as unknown as Href);
          else headerActions.onActionPress(id);
        },
      },
      sections: laTabKhamPha
        ? [
            {
              id: 'filters',
              type: 'filterChips',
              props: {
                items: feedFilters,
                activeId: activeFilter,
                onChange: handleFilterChange,
              },
            },
            {
              id: activeFilter,
              type: activeFilter === 'workout' ? 'tapLuyen' : 'kienThuc',
              props: {},
            },
          ]
        : [
            {
              id: 'posts',
              type: 'postList',
              props: {
                posts: postsHienThi,
                actionTemplates: postActionTemplates,
                ...listProps,
                filterChipsProps: {
                  items: feedFilters,
                  activeId: activeFilter,
                  onChange: handleFilterChange,
                },
                onEndReached: handleEndReached,
                hasNextPage: feed.hasNextPage,
                isFetchingNextPage: feed.isFetchingNextPage,
                onRefresh: handleRefresh,
                refreshing: feed.isRefetching,
                isLoading,
                isError: feed.isError,
                onRetry: handleRetry,
              },
            },
          ],
      bottomTabs: feedTabs,
      activeTabId: 'home',
    };
  }, [
    activeFilter,
    feed.hasNextPage,
    feed.isError,
    feed.isFetchingNextPage,
    feed.isRefetching,
    handleEndReached,
    handleFilterChange,
    handleRefresh,
    handleRetry,
    headerActions,
    isLoading,
    listProps,
    postsHienThi,
    router,
  ]);

  return (
    <View style={{ flex: 1 }}>
      <ScreenRenderer config={config} onTabPress={onTabPress} />
      {overlays}
    </View>
  );
}
