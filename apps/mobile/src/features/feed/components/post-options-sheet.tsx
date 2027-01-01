import { useCallback, useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { Icon } from '@/shared/icons';
import { useThemeColors } from '@/shared/theme/theme';
import type { FeedPostData } from '../types';

type SheetStep = 'main' | 'more';

export interface PostOptionsSheetProps {
  post: FeedPostData | null;
  isSaved: boolean;
  /** Bài của chính mình: có Xóa, không có Không quan tâm và Báo cáo. */
  laBaiCuaToi?: boolean;
  onClose(): void;
  onNotInterested(post: FeedPostData): void;
  onToggleSave(post: FeedPostData): void;
  onReport(post: FeedPostData): void;
  onCopyLink(post: FeedPostData): void;
  onDelete?(post: FeedPostData): void;
}

export function PostOptionsSheet({
  post,
  isSaved,
  laBaiCuaToi = false,
  onClose,
  onNotInterested,
  onToggleSave,
  onReport,
  onCopyLink,
  onDelete,
}: PostOptionsSheetProps) {
  const [step, setStep] = useState<SheetStep>('main');
  const { colors } = useThemeColors();

  const handleClose = useCallback(() => {
    setStep('main');
    onClose();
  }, [onClose]);

  if (!post) {
    return null;
  }

  return (
    <Modal visible={Boolean(post)} transparent animationType="slide" onRequestClose={handleClose}>
      <View className="flex-1 justify-end bg-black/60">
        <Pressable testID="options-sheet-backdrop" className="flex-1" onPress={handleClose} />
        <View className="gap-[12px] rounded-t-[20px] bg-background px-[16px] pb-[28px] pt-[8px]">
          <View className="mb-[4px] h-[4px] w-[40px] self-center rounded-full bg-border" />

          {step === 'main' ? (
            <View className="gap-[12px]">
              {laBaiCuaToi ? null : (
                <View className="overflow-hidden rounded-[16px] border border-border bg-card">
                  <Pressable
                    testID="option-not-interested"
                    accessibilityRole="button"
                    className="flex-row items-center gap-[12px] px-[16px] py-[14px]"
                    onPress={() => {
                      onNotInterested(post);
                      handleClose();
                    }}
                  >
                    <Icon name="minus-circle" size={22} color={colors.text} />
                    <Text className="text-[16px] font-medium text-foreground">Không quan tâm</Text>
                  </Pressable>
                </View>
              )}

              <View className="overflow-hidden rounded-[16px] border border-border bg-card">
                <Pressable
                  testID="option-save-post"
                  accessibilityRole="button"
                  className="flex-row items-center gap-[12px] px-[16px] py-[14px]"
                  onPress={() => {
                    onToggleSave(post);
                    handleClose();
                  }}
                >
                  <Icon
                    name={isSaved ? 'bookmark-filled' : 'bookmark'}
                    size={22}
                    color={isSaved ? colors.primary : colors.text}
                  />
                  <Text className="text-[16px] font-medium text-foreground">
                    {isSaved ? 'Bỏ lưu bài viết' : 'Lưu bài viết'}
                  </Text>
                </Pressable>
                {laBaiCuaToi ? null : (
                  <>
                    <View className="h-hairline ml-[16px] bg-border" />
                    <Pressable
                      testID="option-report-post"
                      accessibilityRole="button"
                      className="flex-row items-center gap-[12px] px-[16px] py-[14px]"
                      onPress={() => {
                        handleClose();
                        onReport(post);
                      }}
                    >
                      <Icon name="alert-circle" size={22} color={colors.text} />
                      <Text className="text-[16px] font-medium text-foreground">
                        Báo cáo bài viết
                      </Text>
                    </Pressable>
                  </>
                )}
                {laBaiCuaToi && onDelete ? (
                  <>
                    <View className="h-hairline ml-[16px] bg-border" />
                    <Pressable
                      testID="option-delete-post"
                      accessibilityRole="button"
                      className="flex-row items-center gap-[12px] px-[16px] py-[14px]"
                      onPress={() => {
                        handleClose();
                        onDelete(post);
                      }}
                    >
                      <Icon name="trash" size={22} color={colors.text} />
                      <Text className="text-[16px] font-medium text-foreground">Xóa bài viết</Text>
                    </Pressable>
                  </>
                ) : null}
                <View className="h-hairline ml-[16px] bg-border" />
                <Pressable
                  testID="option-more-choices"
                  accessibilityRole="button"
                  className="flex-row items-center gap-[12px] px-[16px] py-[14px]"
                  onPress={() => setStep('more')}
                >
                  <Text className="flex-1 text-[16px] font-medium text-foreground">
                    Lựa chọn khác
                  </Text>
                  <Icon name="chevron-right" size={20} color={colors.muted} />
                </Pressable>
              </View>
            </View>
          ) : null}

          {step === 'more' ? (
            <View className="gap-[12px]">
              <View className="flex-row items-center justify-between py-[4px]">
                <Pressable
                  testID="options-back-button"
                  accessibilityRole="button"
                  accessibilityLabel="Quay lại"
                  onPress={() => setStep('main')}
                  hitSlop={8}
                  className="w-[32px] items-start justify-center"
                >
                  <Icon name="chevron-left" size={24} color={colors.text} />
                </Pressable>
                <Text className="text-center text-[18px] font-bold text-foreground">
                  Lựa chọn khác
                </Text>
                <View className="w-[32px]" />
              </View>

              <View className="overflow-hidden rounded-[16px] border border-border bg-card">
                <Pressable
                  testID="option-copy-link"
                  accessibilityRole="button"
                  className="flex-row items-center gap-[12px] px-[16px] py-[14px]"
                  onPress={() => {
                    onCopyLink(post);
                    handleClose();
                  }}
                >
                  <Icon name="copy" size={22} color={colors.text} />
                  <Text className="text-[16px] font-medium text-foreground">Sao chép liên kết</Text>
                </Pressable>
              </View>
            </View>
          ) : null}
        </View>
      </View>
    </Modal>
  );
}
