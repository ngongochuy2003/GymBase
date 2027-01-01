import { useCallback, useEffect, useMemo, useRef, useState, type ComponentRef } from 'react';
import { ActivityIndicator, Modal, Platform, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { ScrollView } from '@/components/ui/scroll';
import { Text, TextInput } from '@/components/ui/font-text';
import { toApiError } from '@/core/api/api-error';
import { UserAvatar } from '@/shared/components/user-avatar';
import { Icon } from '@/shared/icons';
import { useThemeColors } from '@/shared/theme/theme';
import { baoToast, useToast } from '@/shared/ui-kit';
import { taoUuidV7 } from '@/shared/uuid';
import type { BinhLuanDto } from '../api/feed-api';
import { useAnhTenCuaToi } from '../hooks/use-anh-ten-cua-toi';
import { useBaoCaoBinhLuan } from '../hooks/use-bao-cao-binh-luan';
import { useAddCommentMutation, usePostComments } from '../hooks/use-post-comments';
import { NHAP_RONG, nhapBinhLuan } from '../state/nhap-binh-luan';
import type { FeedPostData } from '../types';
import { DanhSachBinhLuan } from './danh-sach-binh-luan';

export interface CommentBottomSheetProps {
  visible: boolean;
  post: FeedPostData | null;
  onClose: () => void;
  /** Mở sẵn ở chế độ trả lời bình luận này. */
  traLoiBanDau?: BinhLuanDto | null;
}

type SortFilter = 'relevant' | 'newest';

/** Android bỏ qua lệnh mở bàn phím khi cửa sổ `Modal` chưa nhận focus, nên phải chờ một nhịp sau `onShow`. */
const CHO_CUA_SO_MS = 100;

function formatStatsCount(count?: number): string {
  if (!count || count <= 0) return '0';
  if (count >= 1000) {
    const k = (count / 1000).toFixed(1).replace('.0', '');
    return `${k}K`;
  }
  return count.toLocaleString('vi-VN');
}

export function CommentBottomSheet({
  visible,
  post,
  onClose,
  traLoiBanDau = null,
}: CommentBottomSheetProps) {
  const { colors } = useThemeColors();
  const inputRef = useRef<ComponentRef<typeof TextInput>>(null);

  const [filter, setFilter] = useState<SortFilter>('relevant');
  const postId = post?.id;
  const [nhap, setNhap] = nhapBinhLuan.useNhap(postId ?? '');
  const { noiDung: inputText, traLoi: replyingTo } = nhap;
  const datTraLoi = useCallback(
    (traLoi: BinhLuanDto | null) => {
      const { noiDung, hong } = nhapBinhLuan.lay(postId ?? '');
      setNhap(traLoi || noiDung ? { noiDung, traLoi, hong } : NHAP_RONG);
    },
    [postId, setNhap],
  );
  // Mở bảng: vào đúng câu vừa bấm trả lời; mở để bình luận mới mà chưa gõ gì thì không trả lời ai.
  useEffect(() => {
    if (!postId) return;
    if (traLoiBanDau) datTraLoi(traLoiBanDau);
    else if (!nhapBinhLuan.lay(postId).noiDung) datTraLoi(null);
  }, [datTraLoi, postId, traLoiBanDau]);
  const { daBaoCao, layTuyChon, overlays } = useBaoCaoBinhLuan();
  const { anh: anhCuaToi, ten: tenCuaToi } = useAnhTenCuaToi(visible);
  const { toast, show: showToast } = useToast();
  const insets = useSafeAreaInsets();

  const henMoBanPhim = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(henMoBanPhim.current), []);
  const moBanPhimKhiTraLoi = () => {
    if (!traLoiBanDau) return;
    henMoBanPhim.current = setTimeout(() => inputRef.current?.focus(), CHO_CUA_SO_MS);
  };

  const {
    data: comments = [],
    isLoading,
    isLoadingError,
    error: loiTai,
    refetch: taiLai,
  } = usePostComments(visible ? postId : undefined);
  const dangGui = useRef(false);
  const { mutateAsync: addComment, isPending: isSubmitting } = useAddCommentMutation(postId ?? '');

  // Sắp xếp bình luận
  const sortedComments = useMemo(() => {
    const list = comments.filter((c) => !daBaoCao.has(c.id));
    if (filter === 'newest') {
      list.sort((a, b) => new Date(b.ngay_tao).getTime() - new Date(a.ngay_tao).getTime());
    }
    return list;
  }, [comments, daBaoCao, filter]);

  const handleToggleFilter = useCallback(() => {
    setFilter((prev) => (prev === 'relevant' ? 'newest' : 'relevant'));
  }, []);

  const handleReplyPress = useCallback((comment: BinhLuanDto) => {
    datTraLoi(comment);
    try {
      inputRef.current?.focus();
    } catch {
      // bỏ qua lỗi focus trong test/môi trường không hỗ trợ
    }
  }, [datTraLoi]);

  const handleCancelReply = useCallback(() => {
    datTraLoi(null);
  }, [datTraLoi]);

  const conMo = useRef(true);
  useEffect(() => {
    conMo.current = true;
    return () => {
      conMo.current = false;
    };
  }, []);

  // Câu gửi hỏng hóa ra server đã nhận: bỏ nó khỏi ô, giữ phần gõ thêm.
  useEffect(() => {
    const { hong, ...conLai } = nhap;
    if (!hong || !comments.some((c) => c.id === hong.ma)) return;
    if (!nhap.noiDung.startsWith(hong.noiDung)) return setNhap(conLai);
    const themVao = nhap.noiDung.slice(hong.noiDung.length).trimStart();
    setNhap(themVao ? { noiDung: themVao, traLoi: null } : NHAP_RONG);
  }, [comments, nhap, setNhap]);

  const handleSendComment = useCallback(async () => {
    const { noiDung, traLoi, hong } = nhap;
    const trimmed = noiDung.trim();
    if (!trimmed || !postId || isSubmitting || dangGui.current) return;
    // `isSubmitting` chỉ đổi sau lần vẽ lại, không chặn được bấm đôi.
    dangGui.current = true;
    const chaId = traLoi?.id ?? null;
    // Gửi lại đúng câu vừa hỏng thì giữ mã cũ, để server không tạo hai bình luận.
    const guiLai = hong?.noiDung === trimmed && hong.chaId === chaId;
    const ma = guiLai ? hong.ma : taoUuidV7();

    // Xóa ô ngay để gõ được câu tiếp trong lúc gửi.
    setNhap(NHAP_RONG);
    try {
      await addComment({ noi_dung: trimmed, tuong_tac_cha_id: chaId, ma_binh_luan_client: ma });
    } catch (loi) {
      // Trả câu chưa gửi được về ô, đứng trước phần vừa gõ thêm; đã đóng bảng thì lần mở sau vẫn còn.
      const cu = nhapBinhLuan.lay(postId);
      nhapBinhLuan.dat(postId, {
        noiDung: cu.noiDung.trim() ? `${trimmed} ${cu.noiDung}` : trimmed,
        traLoi: cu.traLoi ?? traLoi,
        hong: { ma, noiDung: trimmed, chaId },
      });
      (conMo.current ? showToast : baoToast)(toApiError(loi).message);
    } finally {
      dangGui.current = false;
    }
  }, [addComment, isSubmitting, nhap, postId, setNhap, showToast]);

  if (!visible || !post) return null;

  const totalLikes = post.counts?.like ?? 0;
  const totalComments = comments.length > 0 ? comments.length : (post.counts?.comment ?? 0);

  return (
    <Modal
      testID="comment-bottom-sheet-modal"
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      onShow={moBanPhimKhiTraLoi}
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

          {/* 1. Hàng thống kê tương tác: lượt thích, bình luận */}
          <View className="flex-row items-center border-b border-border px-[12px] py-[6px]">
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
            <DanhSachBinhLuan
              comments={sortedComments}
              isLoading={isLoading}
              loi={isLoadingError ? loiTai : null}
              onThuLai={() => void taiLai()}
              onReplyPress={handleReplyPress}
              layTuyChon={layTuyChon}
            />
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
            <UserAvatar
              fileId={anhCuaToi}
              ten={tenCuaToi}
              sizeClassName="mt-[4px] h-[36px] w-[36px]"
              textClassName="text-[14px] font-bold text-secondary-foreground"
            />

            <View className="flex-1 rounded-[16px] border border-border bg-muted px-[10px] py-[6px] dark:bg-background">
              <TextInput
                ref={inputRef}
                testID="comment-text-input"
                textAlignVertical="top"
                className="max-h-[100px] min-h-[36px] pb-[4px] pt-0 text-[14px] text-foreground"
                placeholder="Viết bình luận..."
                placeholderTextColor={colors.muted}
                value={inputText}
                onChangeText={(noiDung) => setNhap({ ...nhapBinhLuan.lay(post.id), noiDung })}
                multiline
                maxLength={500}
              />

              <View className="flex-row justify-end pt-[4px]">
                <Pressable
                  testID="comment-submit-button"
                  accessibilityRole="button"
                  accessibilityLabel="Gửi bình luận"
                  onPress={() => void handleSendComment()}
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
            {/* Neo theo ô nhập để nằm trên bàn phím. */}
            {toast}
          </View>
          {/* Khoảng đáy của bảng: đặt trong khung vì khung né bàn phím tự ghi đè padding đáy của nó. */}
          <View style={Platform.OS === 'ios' ? undefined : { height: 12 + insets.bottom }} />
        </KeyboardAvoider>

        {/* Đặt trong Modal bình luận để hai sheet dưới hiện đè lên nó. */}
        {overlays}
      </View>
    </Modal>
  );
}
