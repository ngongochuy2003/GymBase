import { memo, useCallback, useMemo, useState, type ReactElement } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  RefreshControl,
  View,
  type ListRenderItemInfo,
} from 'react-native';
import { FlatList } from '@/components/ui/scroll';
import { Text } from '@/components/ui/font-text';
import { cn } from '@/lib/utils';
import { useCollapsibleHeaderContext } from '@/shared/screen-config';
import { useThemeColors } from '@/shared/theme/theme';
import { FilterChips, type FilterChipsProps } from '@/shared/ui-kit';
import type { FeedPostData, PostActionTemplate } from '../types';
import { LoiThuLai } from './loi-thu-lai';
import { PostCard, type PostCardAction, type PostCardProps } from './post-card';

export interface PostListProps {
  posts: FeedPostData[];
  actionTemplates: PostActionTemplate[];
  /** Trả promise thì lúc promise hỏng nút bật/tắt trở về như trước khi bấm. */
  onActionPress?(postId: string, actionId: string): void | Promise<unknown>;
  renderAction?: PostCardProps['renderAction'];
  filterChipsProps?: FilterChipsProps;
  /** Khối đặt trên bài đầu tiên, cuộn cùng danh sách. */
  header?: ReactElement;
  /** Câu thay cho "Chưa có bài viết" khi danh sách rỗng. */
  emptyText?: string;
  /** Câu báo khi tải danh sách lỗi. */
  loiText?: string;
  onEndReached?(): void;
  isFetchingNextPage?: boolean;
  /** Lỗi của lần tải đoạn sau gần nhất: cuối danh sách hiện nút thử lại (gọi `onEndReached`) thay cho tự tải tiếp. */
  loiTaiThem?: unknown;
  hasNextPage?: boolean;
  onRefresh?(): void;
  refreshing?: boolean;
  isLoading?: boolean;
  isError?: boolean;
  onRetry?(): void;
  onPostPress?(post: FeedPostData): void;
  onImagePress?(post: FeedPostData, imageIndex: number): void;
  onMorePress?(post: FeedPostData): void;
  onDeletePress?(post: FeedPostData): void;
  /** Bài nào hiện nút X (xóa); không truyền thì mọi bài đều hiện khi có `onDeletePress`. */
  coTheXoa?(post: FeedPostData): boolean;
  onAuthorPress?(post: FeedPostData): void;
}

/**
 * Tải đoạn sau khi phần chưa cuộn còn chừng này lần chiều cao màn hình (khoảng 3 bài có ảnh), để bài mới về trước khi người
 * đọc tới cuối.
 */
const NGUONG_TAI_TIEP = 2;

interface ActionOverrideEntry {
  value: boolean;
  baseInitial: boolean;
}

interface PostListItemProps {
  post: FeedPostData;
  actionTemplates: PostActionTemplate[];
  overrides: Record<string, ActionOverrideEntry>;
  onToggleAction: (key: string, nextActive: boolean, baseInitial: boolean) => void;
  onActionPress?: PostListProps['onActionPress'];
  renderAction?: PostCardProps['renderAction'];
  onPostPress?(post: FeedPostData): void;
  onImagePress?(post: FeedPostData, imageIndex: number): void;
  onMorePress?(post: FeedPostData): void;
  onDeletePress?(post: FeedPostData): void;
  onAuthorPress?(post: FeedPostData): void;
}

const PostListItem = memo(function PostListItem({
  post,
  actionTemplates,
  overrides,
  onToggleAction,
  onActionPress,
  renderAction,
  onPostPress,
  onImagePress,
  onMorePress,
  onDeletePress,
  onAuthorPress,
}: PostListItemProps) {
  const actions: PostCardAction[] = actionTemplates.map((template) => {
    const key = `${post.id}:${template.id}`;
    const initial = post.initialActive?.[template.id] ?? false;
    const override = overrides[key];
    const hasValidOverride = override !== undefined && override.baseInitial === initial;
    const active = template.toggle ? (hasValidOverride ? override.value : initial) : false;
    const base = post.counts?.[template.id];
    const count =
      template.showCount && base !== undefined
        ? base + (active === initial ? 0 : active ? 1 : -1)
        : undefined;

    return {
      id: template.id,
      icon: template.icon,
      activeIcon: template.activeIcon,
      align: template.align,
      active,
      count,
      onPress: () => {
        if (template.toggle && !template.tuCha) {
          onToggleAction(key, !active, initial);
          onActionPress?.(post.id, template.id)?.catch(() => onToggleAction(key, active, initial));
          return;
        }
        void onActionPress?.(post.id, template.id);
      },
    };
  });

  const handlePressContent = useCallback(() => {
    onPostPress?.(post);
  }, [onPostPress, post]);

  const handlePressImage = useCallback(
    (index: number) => {
      if (onImagePress) {
        onImagePress(post, index);
      } else if (onPostPress) {
        onPostPress(post);
      }
    },
    [onImagePress, onPostPress, post],
  );

  const handleMore = useMemo(
    () => (onMorePress ? () => onMorePress(post) : undefined),
    [onMorePress, post],
  );

  const handleDelete = useMemo(
    () => (onDeletePress ? () => onDeletePress(post) : undefined),
    [onDeletePress, post],
  );

  const handleAuthorPress = useCallback(() => {
    onAuthorPress?.(post);
  }, [onAuthorPress, post]);

  return (
    <PostCard
      author={post.author}
      timeLabel={post.timeLabel}
      publishedAt={post.publishedAt}
      content={post.content}
      imageUri={post.imageUri}
      imageUris={post.imageUris}
      pendingUris={post.pendingUris}
      actions={actions}
      renderAction={renderAction}
      onPressContent={handlePressContent}
      onPressImage={handlePressImage}
      onPressAuthor={handleAuthorPress}
      onMorePress={handleMore}
      onDeletePress={handleDelete}
    />
  );
});

/** Section `postList`: hiển thị danh sách bài viết dạng Virtualized FlatList tối ưu 60fps kèm phân trang lười (lazy loading). */
export function PostList({
  posts,
  actionTemplates,
  onActionPress,
  renderAction,
  filterChipsProps,
  header,
  emptyText,
  loiText = 'Không tải được bảng tin',
  onEndReached,
  isFetchingNextPage,
  loiTaiThem,
  hasNextPage,
  onRefresh,
  refreshing,
  isLoading,
  isError,
  onRetry,
  onPostPress,
  onImagePress,
  onMorePress,
  onDeletePress,
  coTheXoa,
  onAuthorPress,
}: PostListProps) {
  const [overrides, setOverrides] = useState<Record<string, ActionOverrideEntry>>({});
  const { headerHeight, onScroll, isCollapsible } = useCollapsibleHeaderContext();
  const { colors } = useThemeColors();

  const handleToggleAction = useCallback(
    (key: string, nextActive: boolean, baseInitial: boolean) => {
      setOverrides((prev) => ({ ...prev, [key]: { value: nextActive, baseInitial } }));
    },
    [],
  );

  // Đang lỗi thì chờ bấm "Thử lại": chân danh sách đổi chiều cao sau mỗi lần hỏng nên tự tải sẽ gọi lại mãi.
  const tuTaiThem = useCallback(() => {
    if (!loiTaiThem) onEndReached?.();
  }, [loiTaiThem, onEndReached]);

  const isFaded = Boolean(isLoading && posts.length > 0);

  const renderItem = useCallback(
    ({ item }: ListRenderItemInfo<FeedPostData>) => {
      return (
        <View className={isFaded ? 'opacity-35' : undefined}>
          <PostListItem
            post={item}
            actionTemplates={actionTemplates}
            overrides={overrides}
            onToggleAction={handleToggleAction}
            onActionPress={onActionPress}
            renderAction={renderAction}
            onPostPress={onPostPress}
            onImagePress={onImagePress}
            onMorePress={onMorePress}
            onDeletePress={coTheXoa && !coTheXoa(item) ? undefined : onDeletePress}
            onAuthorPress={onAuthorPress}
          />
        </View>
      );
    },
    [
      actionTemplates,
      coTheXoa,
      handleToggleAction,
      isFaded,
      onActionPress,
      onAuthorPress,
      onDeletePress,
      onImagePress,
      onMorePress,
      onPostPress,
      overrides,
      renderAction,
    ],
  );

  const keyExtractor = useCallback((item: FeedPostData) => item.id, []);

  const ListHeader = useMemo(() => {
    if (!filterChipsProps) return header;
    return (
      <View className="w-full border-b border-border">
        <FilterChips {...filterChipsProps} />
      </View>
    );
  }, [filterChipsProps, header]);

  const ListEmpty = useMemo(() => {
    if (isLoading) {
      return (
        <View
          testID="feed-body-loading"
          className="min-h-[280px] flex-1 items-center justify-center gap-[12px] px-[16px] py-[40px]"
        >
          <ActivityIndicator size="large" color={colors.primary} />
          <Text className="text-[14px] text-muted-foreground">Đang tải bài viết...</Text>
        </View>
      );
    }
    if (isError) {
      return (
        <View
          testID="feed-body-error"
          className="min-h-[280px] flex-1 items-center justify-center gap-[12px] px-[16px] py-[40px]"
        >
          <Text className="text-[18px] font-bold text-foreground">{loiText}</Text>
          <Text className="max-w-[300px] text-center text-[14px] text-muted-foreground">
            Vui lòng kiểm tra kết nối mạng và thử lại.
          </Text>
          {onRetry ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Thử lại"
              className="mt-[4px] rounded-full bg-primary px-[16px] py-[8px]"
              onPress={onRetry}
            >
              <Text className="text-[14px] font-bold text-primary-foreground">Thử lại</Text>
            </Pressable>
          ) : null}
        </View>
      );
    }
    if (emptyText) {
      return (
        <View testID="feed-body-empty" className="items-center px-[16px] py-[40px]">
          <Text className="text-center text-[14px] text-muted-foreground">{emptyText}</Text>
        </View>
      );
    }
    return (
      <View
        testID="feed-body-empty"
        className="min-h-[280px] flex-1 items-center justify-center gap-[12px] px-[16px] py-[40px]"
      >
        <Text className="text-[18px] font-bold text-foreground">Chưa có bài viết</Text>
        <Text className="max-w-[300px] text-center text-[14px] text-muted-foreground">
          Hãy là người đầu tiên chia sẻ tiến trình tập luyện trong chủ đề này.
        </Text>
      </View>
    );
  }, [colors.primary, emptyText, isError, isLoading, loiText, onRetry]);

  const ListFooter = useMemo(() => {
    if (isFetchingNextPage) {
      return (
        <View
          testID="feed-loading-more"
          className="flex-row items-center justify-center gap-[8px] py-[12px]"
        >
          <ActivityIndicator size="small" color={colors.primary} />
          <Text className="text-[14px] text-muted-foreground">Đang tải thêm bài viết...</Text>
        </View>
      );
    }
    if (loiTaiThem && onEndReached) return <LoiThuLai loi={loiTaiThem} onThuLai={onEndReached} />;
    if (hasNextPage === false && posts.length > 0) {
      return (
        <View testID="feed-end-of-list" className="items-center justify-center gap-[8px] py-[16px]">
          <View className="h-[2px] w-[60px] rounded-full bg-border" />
          <Text className="text-[12px] text-muted-foreground">
            Bạn đã xem hết bài viết mới nhất
          </Text>
        </View>
      );
    }
    return <View className="h-[12px]" />;
  }, [colors.primary, hasNextPage, isFetchingNextPage, loiTaiThem, onEndReached, posts.length]);

  return (
    <View className="relative w-full flex-1">
      <FlatList
        testID="screen-scroll-view"
        data={posts}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        ListHeaderComponent={ListHeader}
        ListEmptyComponent={ListEmpty}
        ListFooterComponent={ListFooter}
        onEndReached={tuTaiThem}
        onEndReachedThreshold={NGUONG_TAI_TIEP}
        onScroll={isCollapsible ? onScroll : undefined}
        scrollEventThrottle={16}
        contentContainerClassName={cn(
          'w-full max-w-[680px] self-center pb-[20px]',
          posts.length === 0 && 'grow',
        )}
        contentContainerStyle={isCollapsible ? { paddingTop: headerHeight } : undefined}
        className="w-full flex-1"
        refreshControl={
          onRefresh ? (
            <RefreshControl
              refreshing={Boolean(refreshing)}
              onRefresh={onRefresh}
              tintColor={colors.primary}
              colors={[colors.primary]}
            />
          ) : undefined
        }
        initialNumToRender={4}
        maxToRenderPerBatch={4}
        windowSize={5}
        removeClippedSubviews={Platform.OS === 'android'}
      />
      {isLoading && posts.length > 0 ? (
        <View
          testID="feed-body-loading-overlay"
          className="absolute left-0 right-0 z-20 items-center justify-center"
          style={{ top: headerHeight + 56 }}
          pointerEvents="none"
        >
          <View className="flex-row items-center gap-[8px] rounded-full border border-border bg-card px-[12px] py-[8px] shadow-md shadow-black/10">
            <ActivityIndicator size="small" color={colors.primary} />
            <Text className="text-[12px] font-medium text-foreground">Đang cập nhật...</Text>
          </View>
        </View>
      ) : null}
    </View>
  );
}
