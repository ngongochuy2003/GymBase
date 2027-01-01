import { memo, useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { cn } from '@/lib/utils';
import { Icon } from '@/shared/icons';
import { useThemeColors } from '@/shared/theme/theme';
import type { BinhLuanDto } from '../api/feed-api';
import { AvatarTacGia } from './avatar-tac-gia';
import { LoiThuLai } from './loi-thu-lai';
import { NhanThoiGian } from './nhan-thoi-gian';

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
      <AvatarTacGia
        uri={comment.anh_dai_dien_url}
        ten={comment.ten_nguoi_dung}
        className={cn('mt-[2px]', isReply ? 'h-[28px] w-[28px]' : 'h-[36px] w-[36px]')}
      />
      <View className="flex-1">
        {/* Hàng tên & thời gian & nút tùy chọn */}
        <View className="flex-row items-center">
          <Text className="shrink text-[14px] font-bold text-foreground" numberOfLines={1}>
            {comment.ten_nguoi_dung}
          </Text>
          <Text className="text-[12px] text-muted-foreground"> · </Text>
          <NhanThoiGian iso={comment.ngay_tao} className="text-[12px] text-muted-foreground" />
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

/**
 * Gom câu trả lời theo bình luận gốc: trả lời một câu trả lời thì vẫn thuộc cùng gốc đó. Câu trả lời mất cha (cha đã bị lọc)
 * được đưa lên thành gốc để không biến mất.
 */
function gomBinhLuan(danhSach: BinhLuanDto[]) {
  const theoId = new Map(danhSach.map((c) => [c.id, c]));
  const timGoc = (comment: BinhLuanDto) => {
    let hienTai = comment;
    let cha = hienTai.tuong_tac_cha_id ? theoId.get(hienTai.tuong_tac_cha_id) : undefined;
    while (cha) {
      hienTai = cha;
      cha = hienTai.tuong_tac_cha_id ? theoId.get(hienTai.tuong_tac_cha_id) : undefined;
    }
    return hienTai;
  };

  const goc: BinhLuanDto[] = [];
  const traLoi = new Map<string, BinhLuanDto[]>();
  for (const comment of danhSach) {
    const cuaGoc = timGoc(comment);
    if (cuaGoc === comment) goc.push(comment);
    else traLoi.set(cuaGoc.id, [...(traLoi.get(cuaGoc.id) ?? []), comment]);
  }
  return { goc, traLoi };
}

export interface DanhSachBinhLuanProps {
  comments: BinhLuanDto[];
  isLoading?: boolean;
  /** Lỗi khi chưa tải được lần nào; tải lại hỏng mà đang có dữ liệu thì không truyền. */
  loi?: unknown;
  onThuLai(): void;
  onReplyPress(comment: BinhLuanDto): void;
  /** Trả `undefined` thì bình luận đó không có nút tùy chọn. */
  layTuyChon(comment: BinhLuanDto): ((comment: BinhLuanDto) => void) | undefined;
}

/** Danh sách bình luận hai tầng (gốc và trả lời), kèm trạng thái đang tải và rỗng. Màn cha lo phần cuộn. */
export function DanhSachBinhLuan({
  comments,
  isLoading,
  loi,
  onThuLai,
  onReplyPress,
  layTuyChon,
}: DanhSachBinhLuanProps) {
  const { colors } = useThemeColors();
  const { goc, traLoi } = useMemo(() => gomBinhLuan(comments), [comments]);

  if (isLoading && comments.length === 0) {
    return (
      <View className="items-center justify-center gap-[4px] py-[20px]">
        <ActivityIndicator size="small" color={colors.primary} />
        <Text className="text-[12px] text-muted-foreground">Đang tải bình luận...</Text>
      </View>
    );
  }
  if (loi) return <LoiThuLai loi={loi} onThuLai={onThuLai} />;
  if (goc.length === 0) {
    return (
      <View className="items-center justify-center gap-[4px] py-[20px]">
        <Text className="text-[14px] font-bold text-foreground">Chưa có bình luận nào.</Text>
        <Text className="text-center text-[12px] text-muted-foreground">
          Hãy là người đầu tiên chia sẻ suy nghĩ của bạn!
        </Text>
      </View>
    );
  }
  return (
    <View className="gap-[12px]">
      {goc.map((binhLuan) => (
        <View key={binhLuan.id} className="gap-[8px]">
          <CommentItem
            comment={binhLuan}
            onReplyPress={onReplyPress}
            onMorePress={layTuyChon(binhLuan)}
          />
          {traLoi.get(binhLuan.id)?.map((reply) => (
            <CommentItem
              key={reply.id}
              comment={reply}
              isReply
              onReplyPress={onReplyPress}
              onMorePress={layTuyChon(reply)}
            />
          ))}
        </View>
      ))}
    </View>
  );
}
