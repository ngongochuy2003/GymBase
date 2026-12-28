import { memo, useCallback, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, View } from 'react-native';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { ScrollView } from '@/components/ui/scroll';
import { Text, TextInput } from '@/components/ui/font-text';
import { useOptionalSession } from '@/core/auth/session';
import { BaoCaoSheet } from '@/features/kiem-duyet';
import { DongChon, TheDong, ToPhuDuoi } from '@/shared/components/to-phu-duoi';
import { cn } from '@/lib/utils';
import { Icon } from '@/shared/icons';
import { useThemeColors } from '@/shared/theme/theme';
import { RemoteImage } from '@/shared/ui-kit';
import { formatRelativeTimeVi, type BinhLuanDto } from '../api/feed-api';
import { useAddCommentMutation, usePostComments } from '../hooks/use-post-comments';
import type { FeedPostData } from '../types';

export interface CommentBottomSheetProps {
  visible: boolean;
  post: FeedPostData | null;
  onClose: () => void;
  currentUserAvatar?: string;
}

type SortFilter = 'relevant' | 'newest';

function formatStatsCount(count?: number): string {
  if (!count || count <= 0) return '0';
  if (count >= 1000) {
    const k = (count / 1000).toFixed(1).replace('.0', '');
    return `${k}K`;
  }
  return count.toLocaleString('vi-VN');
}

interface CommentItemProps {
  comment: BinhLuanDto;
  isReply?: boolean;
  onReplyPress: (comment: BinhLuanDto) => void;
  /** Vắng mặt thì không hiện nút tùy chọn (bình luận của chính mình). */
  onMorePress?: (comment: BinhLuanDto) => void;
}

const CommentItem = memo(function CommentItem({
  comment,
  isReply = false,
  onReplyPress,
  onMorePress,
}: CommentItemProps) {
  const { colors } = useThemeColors();
  const [liked, setLiked] = useState(false);
  const [disliked, setDisliked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);

  const handleToggleLike = useCallback(() => {
    setLiked((prev) => {
      const next = !prev;
      setLikeCount((c) => (next ? c + 1 : Math.max(0, c - 1)));
      if (next) setDisliked(false);
      return next;
    });
  }, []);

  const handleToggleDislike = useCallback(() => {
    setDisliked((prev) => {
      const next = !prev;
      if (next && liked) {
        setLiked(false);
        setLikeCount((c) => Math.max(0, c - 1));
      }
      return next;
    });
  }, [liked]);

  return (
    <View
      testID={`comment-item-${comment.id}`}
      className={cn('flex-row items-start gap-[8px]', isReply && 'pl-[38px]')}
    >
      <RemoteImage
        uri={comment.anh_dai_dien_url ?? undefined}
        circle
        className={cn('mt-[2px]', isReply ? 'h-[28px] w-[28px]' : 'h-[36px] w-[36px]')}
      />
      <View className="flex-1">
        {/* Hàng tên & thời gian & nút tùy chọn */}
        <View className="flex-row items-center">
          <Text className="text-[14px] font-bold text-foreground" numberOfLines={1}>
            {comment.ten_nguoi_dung}
          </Text>
          <Text className="text-[12px] text-muted-foreground"> · </Text>
          <Text className="text-[12px] text-muted-foreground">
            {formatRelativeTimeVi(comment.ngay_tao)}
          </Text>
          <View className="flex-1" />
          {onMorePress ? (
            <Pressable
              testID={`more-btn-${comment.id}`}
              accessibilityRole="button"
              accessibilityLabel="Tùy chọn bình luận"
              onPress={() => onMorePress(comment)}
              hitSlop={8}
              className="p-[2px]"
            >
              <Icon name="more" size={18} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>

        {/* Nội dung bình luận */}
        <Text className="mt-[2px] text-[14px] leading-[20px] text-foreground">
          {comment.noi_dung}
        </Text>

        {/* Hàng action tương tác bên dưới comment */}
        <View className="mt-[6px] flex-row items-center gap-[12px]">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Thích bình luận"
            onPress={handleToggleLike}
            hitSlop={6}
            className="p-[2px]"
          >
            <Icon
              name={liked ? 'thumbs-up-filled' : 'thumbs-up'}
              size={16}
              color={liked ? colors.primary : colors.muted}
            />
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Không thích bình luận"
            onPress={handleToggleDislike}
            hitSlop={6}
            className="p-[2px]"
          >
            <Icon
              name={disliked ? 'thumbs-down-filled' : 'thumbs-down'}
              size={16}
              color={disliked ? colors.text : colors.muted}
            />
          </Pressable>

          <Pressable
            testID={`reply-btn-${comment.id}`}
            accessibilityRole="button"
            accessibilityLabel="Trả lời bình luận"
            onPress={() => onReplyPress(comment)}
            hitSlop={6}
            className="p-[2px]"
          >
            <Text className="text-[12px] font-medium text-muted-foreground">Trả lời</Text>
          </Pressable>

          {likeCount > 0 ? (
            <View className="ml-auto flex-row items-center gap-[3px]">
              <View className="h-[16px] w-[16px] items-center justify-center rounded-full bg-[#1877F2]">
                <Icon name="thumbs-up-filled" size={10} color="#FFFFFF" />
              </View>
              <Text className="text-[11px] font-medium text-muted-foreground">{likeCount}</Text>
            </View>
          ) : null}
        </View>
      </View>
    </View>
  );
});

export function CommentBottomSheet({
  visible,
  post,
  onClose,
  currentUserAvatar,
}: CommentBottomSheetProps) {
  const { colors } = useThemeColors();
  const session = useOptionalSession();
  const user = session?.user;
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [filter, setFilter] = useState<SortFilter>('relevant');
  const [inputText, setInputText] = useState('');
  const [replyingTo, setReplyingTo] = useState<BinhLuanDto | null>(null);
  const [tuyChon, setTuyChon] = useState<BinhLuanDto | null>(null);
  const [baoCao, setBaoCao] = useState<BinhLuanDto | null>(null);
  // TODO(BAO_CAO): server chưa lọc nội dung người dùng đã báo cáo, mới ẩn tạm trên máy tới khi đóng app.
  const [daBaoCao, setDaBaoCao] = useState<ReadonlySet<string>>(new Set());

  const postId = post?.id;
  const { data: comments = [], isLoading } = usePostComments(visible ? postId : undefined);
  const { mutate: addComment, isPending: isSubmitting } = useAddCommentMutation(postId ?? '');

  // Sắp xếp bình luận
  const sortedComments = useMemo(() => {
    const list = comments.filter((c) => !daBaoCao.has(c.id));
    if (filter === 'newest') {
      list.sort((a, b) => new Date(b.ngay_tao).getTime() - new Date(a.ngay_tao).getTime());
    }
    return list;
  }, [comments, daBaoCao, filter]);

  // Phân tách bình luận gốc và câu trả lời
  const groupedComments = useMemo(() => {
    const rootComments: BinhLuanDto[] = [];
    const repliesMap = new Map<string, BinhLuanDto[]>();

    for (const c of sortedComments) {
      if (c.tuong_tac_cha_id) {
        const existing = repliesMap.get(c.tuong_tac_cha_id) ?? [];
        existing.push(c);
        repliesMap.set(c.tuong_tac_cha_id, existing);
      } else {
        rootComments.push(c);
      }
    }
    return { rootComments, repliesMap };
  }, [sortedComments]);

  const handleToggleFilter = useCallback(() => {
    setFilter((prev) => (prev === 'relevant' ? 'newest' : 'relevant'));
  }, []);

  const handleReplyPress = useCallback((comment: BinhLuanDto) => {
    setReplyingTo(comment);
    try {
      inputRef.current?.focus();
    } catch {
      // bỏ qua lỗi focus trong test/môi trường không hỗ trợ
    }
  }, []);

  // Trả `undefined` cho bình luận của mình để không hiện nút tùy chọn.
  const moTuyChon = (comment: BinhLuanDto) =>
    comment.tai_khoan_id === user?.id ? undefined : setTuyChon;

  const handleCancelReply = useCallback(() => {
    setReplyingTo(null);
  }, []);

  const handleSendComment = useCallback(() => {
    const trimmed = inputText.trim();
    if (!trimmed || !postId || isSubmitting) return;

    addComment(
      {
        noi_dung: trimmed,
        tuong_tac_cha_id: replyingTo?.id ?? null,
      },
      {
        onSuccess: () => {
          setInputText('');
          setReplyingTo(null);
        },
      },
    );
  }, [addComment, inputText, isSubmitting, postId, replyingTo]);

  if (!visible || !post) return null;

  const totalLikes = post.counts?.like ?? 0;
  const totalComments = comments.length > 0 ? comments.length : (post.counts?.comment ?? 0);
  const userAvatarUri =
    currentUserAvatar ?? (user as unknown as { anh_dai_dien_url?: string })?.anh_dai_dien_url;

  return (
    <Modal
      testID="comment-bottom-sheet-modal"
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <View testID="comment-sheet-container" className="flex-1 justify-end bg-black/60">
        <Pressable testID="comment-modal-backdrop" className="absolute inset-0" onPress={onClose} />

        <KeyboardAvoider className="h-[80%] max-h-[85%] rounded-t-[20px] bg-card">
          {/* Thanh kéo handle bar */}
          <View className="items-center py-[6px]">
            <View className="h-[4px] w-[36px] rounded-full bg-border" />
          </View>

          {/* Header Modal */}
          <View className="flex-row items-center justify-between px-[12px] pb-[4px]">
            <Text className="text-[16px] font-bold text-foreground">Bình luận</Text>
            <Pressable
              testID="comment-modal-close-button"
              accessibilityRole="button"
              accessibilityLabel="Đóng bình luận"
              onPress={onClose}
              hitSlop={8}
              className="p-[4px]"
            >
              <Icon name="close" size={20} color={colors.text} />
            </Pressable>
          </View>

          {/* 1. Hàng thống kê tương tác: Like, bình luận, chia sẻ + reaction icon cụm tròn */}
          <View className="flex-row items-center justify-between border-b border-border px-[12px] py-[6px]">
            <View className="flex-row items-center gap-[16px]">
              <View className="flex-row items-center gap-[6px]">
                <Icon name="thumbs-up-filled" size={16} color={colors.muted} />
                <Text className="text-[12px] font-medium text-muted-foreground">
                  {formatStatsCount(totalLikes)}
                </Text>
              </View>
              <View className="flex-row items-center gap-[6px]">
                <Icon name="comment" size={16} color={colors.muted} />
                <Text className="text-[12px] font-medium text-muted-foreground">
                  {formatStatsCount(totalComments)}
                </Text>
              </View>
              <View className="flex-row items-center gap-[6px]">
                <Icon name="send" size={16} color={colors.muted} />
                <Text className="text-[12px] font-medium text-muted-foreground">6</Text>
              </View>
            </View>

            {/* Cụm icon reaction xếp chồng giống trong ảnh: Like xanh + Tim đỏ */}
            <View className="flex-row items-center">
              <View className="z-[2] h-[20px] w-[20px] items-center justify-center rounded-full border-[1.5px] border-card bg-[#1877F2]">
                <Icon name="thumbs-up-filled" size={11} color="#FFFFFF" />
              </View>
              <View className="z-[1] -ml-[6px] h-[20px] w-[20px] items-center justify-center rounded-full border-[1.5px] border-card bg-[#FA383E]">
                <Icon name="heart-filled" size={11} color="#FFFFFF" />
              </View>
            </View>
          </View>

          {/* 2. Bộ lọc: Phù hợp nhất ▼ / Mới nhất ▼ */}
          <View className="px-[12px] py-[6px]">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Chọn bộ lọc bình luận"
              onPress={handleToggleFilter}
              className="flex-row items-center gap-[4px] self-start"
            >
              <Text className="text-[14px] font-bold text-foreground">
                {filter === 'relevant' ? 'Phù hợp nhất' : 'Mới nhất'}
              </Text>
              <Icon name="chevron-down" size={14} color={colors.text} />
            </Pressable>
          </View>

          {/* 3. Danh sách bình luận */}
          <ScrollView
            testID="comment-list-scrollview"
            className="flex-1"
            contentContainerClassName="gap-[12px] px-[12px] py-[4px]"
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
            {isLoading && comments.length === 0 ? (
              <View className="items-center justify-center gap-[4px] py-[20px]">
                <ActivityIndicator size="small" color={colors.primary} />
                <Text className="text-[12px] text-muted-foreground">Đang tải bình luận...</Text>
              </View>
            ) : groupedComments.rootComments.length === 0 ? (
              <View className="items-center justify-center gap-[4px] py-[20px]">
                <Text className="text-[14px] font-bold text-foreground">
                  Chưa có bình luận nào.
                </Text>
                <Text className="text-center text-[12px] text-muted-foreground">
                  Hãy là người đầu tiên chia sẻ suy nghĩ của bạn!
                </Text>
              </View>
            ) : (
              groupedComments.rootComments.map((rootComment) => {
                const replies = groupedComments.repliesMap.get(rootComment.id) ?? [];
                return (
                  <View key={rootComment.id} className="gap-[8px]">
                    <CommentItem
                      comment={rootComment}
                      onReplyPress={handleReplyPress}
                      onMorePress={moTuyChon(rootComment)}
                    />
                    {replies.map((reply) => (
                      <CommentItem
                        key={reply.id}
                        comment={reply}
                        isReply
                        onReplyPress={handleReplyPress}
                        onMorePress={moTuyChon(reply)}
                      />
                    ))}
                  </View>
                );
              })
            )}
          </ScrollView>

          {/* 4. Thanh đang trả lời (nếu có) */}
          {replyingTo ? (
            <View
              testID="replying-bar"
              className="flex-row items-center justify-between border-t border-border bg-muted px-[12px] py-[4px] dark:bg-background"
            >
              <Text className="text-[12px] text-muted-foreground" numberOfLines={1}>
                Đang trả lời{' '}
                <Text className="font-bold text-primary">@{replyingTo.ten_nguoi_dung}</Text>
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Hủy trả lời"
                onPress={handleCancelReply}
                hitSlop={6}
              >
                <Icon name="close" size={14} color={colors.muted} />
              </Pressable>
            </View>
          ) : null}

          {/* 5. Ô nhập bình luận cố định ở đáy */}
          <View className="flex-row items-start gap-[8px] border-t border-border bg-card px-[12px] pt-[8px]">
            <RemoteImage uri={userAvatarUri} circle className="mt-[4px] h-[36px] w-[36px]" />

            <View className="flex-1 rounded-[16px] border border-border bg-muted px-[10px] py-[6px] dark:bg-background">
              <TextInput
                ref={inputRef}
                testID="comment-text-input"
                textAlignVertical="top"
                className="max-h-[100px] min-h-[36px] pb-[4px] pt-0 text-[14px] text-foreground"
                placeholder="Viết bình luận..."
                placeholderTextColor={colors.muted}
                value={inputText}
                onChangeText={setInputText}
                multiline
                maxLength={500}
              />

              {/* Hàng icon tiện ích và nút gửi */}
              <View className="flex-row items-center justify-between pt-[4px]">
                <View className="flex-row items-center gap-[10px]">
                  <Pressable hitSlop={6} className="p-[2px]">
                    <Icon name="sparkles" size={18} color={colors.muted} />
                  </Pressable>
                  <Pressable hitSlop={6} className="p-[2px]">
                    <Icon name="happy" size={18} color={colors.muted} />
                  </Pressable>
                  <Pressable hitSlop={6} className="p-[2px]">
                    <Icon name="camera" size={18} color={colors.muted} />
                  </Pressable>
                </View>

                <Pressable
                  testID="comment-submit-button"
                  accessibilityRole="button"
                  accessibilityLabel="Gửi bình luận"
                  onPress={handleSendComment}
                  disabled={!inputText.trim() || isSubmitting}
                  hitSlop={8}
                  className="p-[4px]"
                >
                  {isSubmitting ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <Icon
                      name="send-filled"
                      size={18}
                      color={inputText.trim() ? colors.primary : colors.muted}
                    />
                  )}
                </Pressable>
              </View>
            </View>
          </View>
          {/* Khoảng đáy của bảng: đặt trong khung vì khung né bàn phím tự ghi đè padding đáy của nó. */}
          <View className={Platform.OS === 'ios' ? undefined : 'h-[12px]'} />
        </KeyboardAvoider>

        {/* Đặt trong Modal bình luận để hai sheet dưới hiện đè lên nó. */}
        {tuyChon ? (
          <ToPhuDuoi tieuDe="Tùy chọn" onClose={() => setTuyChon(null)}>
            <TheDong>
              <DongChon
                nhan="Báo cáo bình luận"
                icon="flag-outline"
                onPress={() => {
                  setBaoCao(tuyChon);
                  setTuyChon(null);
                }}
              />
            </TheDong>
          </ToPhuDuoi>
        ) : null}
        <BaoCaoSheet
          doiTuong={baoCao ? { loai: 'tuong_tac_bai_viet', id: baoCao.id } : null}
          onClose={() => setBaoCao(null)}
          onQuayLai={() => {
            setTuyChon(baoCao);
            setBaoCao(null);
          }}
          onDaGui={() => setDaBaoCao((cu) => new Set(cu).add(baoCao!.id))}
        />
      </View>
    </Modal>
  );
}
