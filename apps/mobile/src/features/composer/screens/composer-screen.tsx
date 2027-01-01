import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { Alert, Keyboard, Modal, Platform, Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from '@/components/ui/font-text';
import { ScrollView } from '@/components/ui/scroll';
import { useSession } from '@/core/auth/session';
import { useAnhTenCuaToi } from '@/features/feed';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { UserAvatar } from '@/shared/components/user-avatar';
import { useGuiMotLan } from '@/shared/hooks/use-gui-mot-lan';
import { useHoiBoThayDoi } from '@/shared/hooks/use-hoi-bo-thay-doi';
import { useTheme } from '@/shared/theme/theme';
import { baoToast, useToast } from '@/shared/ui-kit';
import { MediaGrid } from '../components/media-grid';
import {
  NGUONG_HIEN_BO_DEM,
  NOI_DUNG_TOI_DA,
  topics,
  visibilityOptions,
} from '../config/composer-config';
import { useComposerState } from '../hooks/use-composer-state';
import { useCreatePostMutation } from '../hooks/use-create-post';
import { useGiuDongDangGo } from '../hooks/use-giu-dong-dang-go';
import { nhapBaiViet } from '../state/nhap-bai-viet';

export function ComposerScreen() {
  const { user } = useSession();
  const { colors } = useTheme();
  const router = useRouter();
  const { toast, show } = useToast();
  const createPostMutation = useCreatePostMutation();
  const [moChonQuyenXem, setMoChonQuyenXem] = useState(false);
  const [moTuyChonKhac, setMoTuyChonKhac] = useState(false);

  // Bài đăng hỏng lần trước: điền lại một lần rồi bỏ khỏi kho.
  const taiKhoanId = user?.id ?? '';
  const [nhap] = useState(() => nhapBaiViet.doc(taiKhoanId));
  useEffect(() => nhapBaiViet.xoa(taiKhoanId), [taiKhoanId]);

  const state = useComposerState({
    initialText: nhap?.content,
    initialMedia: nhap?.mediaItems,
    initialTopicIds: nhap?.topicIds,
    initialVisibilityId: nhap?.visibilityId ?? visibilityOptions[0]?.id ?? 'public',
    onMediaRejected: show,
    onPermissionDenied: (message) => {
      show(message);
      if (Platform.OS !== 'web') {
        Alert.alert('Cần quyền truy cập', message);
      }
    },
  });

  // Bài trước đăng hỏng khi màn này đã mở lại: còn trống thì điền luôn, đang viết bài khác thì để lần mở sau.
  const { canSubmit, dienLai } = state;
  useEffect(() => {
    if (canSubmit) return;
    const dien = () => {
      const bai = nhapBaiViet.doc(taiKhoanId);
      if (!bai) return;
      nhapBaiViet.xoa(taiKhoanId);
      dienLai(bai);
    };
    return nhapBaiViet.nghe(dien);
  }, [canSubmit, dienLai, taiKhoanId]);

  const { anh: anhCuaToi, ten: authorName } = useAnhTenCuaToi();
  const { cuonProps, oNhapProps } = useGiuDongDangGo(state.text);
  const visibility =
    visibilityOptions.find((o) => o.id === state.visibilityId) ?? visibilityOptions[0];

  const dangDang = createPostMutation.isPending;
  const submitDisabled = !state.canSubmit || dangDang;
  // Đang đăng thì bài vẫn gửi tiếp khi rời màn nên không hỏi.
  const { thoat, thoatSauKhiLuu } = useHoiBoThayDoi(state.canSubmit && !dangDang);
  const dong = (quayLai: () => void) => (router.canGoBack() ? quayLai() : router.dismissTo('/home'));

  const guiMotLan = useGuiMotLan();
  const handleSubmit = () => {
    if (submitDisabled) return;
    guiMotLan((moLai) => {
      // Câu báo nằm gần đáy màn, ẩn bàn phím để không bị che.
      Keyboard.dismiss();
      baoToast('Đang đăng bài...');
      createPostMutation.mutate(
        { payload: state.payload },
        {
          onSuccess: () => {
            state.reset();
            dong(thoatSauKhiLuu);
          },
          onError: () => {
            Keyboard.dismiss();
            moLai();
          },
        },
      );
    });
  };

  const themHashtag = () =>
    state.appendText(state.text === '' || state.text.endsWith(' ') ? '#' : ' #');

  const visibilityIcon: keyof typeof Ionicons.glyphMap =
    visibility?.id === 'followers' ? 'people-outline' : 'globe-outline';

  return (
    <SafeAreaView className="flex-1 bg-card" edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoider className="flex-1">
        {/* Header: X | Bài viết mới | Đăng */}
        <View className="flex-row items-center justify-between px-4 py-3">
          <Pressable
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Đóng"
            onPress={() => dong(thoat)}
            className="h-9 w-9 items-center justify-center rounded-full"
          >
            <Ionicons name="close" size={26} color={colors.text} />
          </Pressable>

          <Text className="text-[17px] font-bold text-foreground">Bài viết mới</Text>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đăng"
            accessibilityState={{ disabled: submitDisabled }}
            disabled={submitDisabled}
            onPress={handleSubmit}
            className={`rounded-full bg-primary px-5 py-2 ${submitDisabled ? 'opacity-50' : ''}`}
          >
            <Text className="text-sm font-bold text-primary-foreground">
              {dangDang ? 'Đang đăng...' : 'Đăng'}
            </Text>
          </Pressable>
        </View>

        {/* Nội dung chính cuộn dọc */}
        <ScrollView
          {...cuonProps}
          className="flex-1"
          contentContainerClassName="gap-4 px-4 pb-6 pt-2"
          keyboardShouldPersistTaps="handled"
        >
          {/* Tác giả & Quyền xem */}
          <View className="flex-row items-center gap-3">
            <UserAvatar
              fileId={anhCuaToi}
              ten={authorName}
              textClassName="text-base font-bold text-foreground"
            />

            <View className="items-start gap-1">
              <Text className="text-[15px] font-bold text-foreground">{authorName}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Quyền xem: ${visibility?.label ?? 'Công khai'}`}
                onPress={() => setMoChonQuyenXem(true)}
                className="flex-row items-center gap-1.5 rounded-full bg-secondary px-3 py-1"
              >
                <Ionicons name={visibilityIcon} size={14} color={colors.text} />
                <Text className="text-xs font-semibold text-foreground">
                  {visibility?.label ?? 'Công khai'}
                </Text>
                <Ionicons name="chevron-down" size={14} color={colors.muted} />
              </Pressable>
            </View>
          </View>

          {/* Chip tiện ích */}
          <View className="flex-row">
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Hashtag"
              onPress={themHashtag}
              className="flex-row items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-2"
            >
              <Text className="text-sm font-bold text-foreground">#</Text>
              <Text className="text-xs font-semibold text-foreground">Hashtag</Text>
            </Pressable>
          </View>

          {/* Ô nhập nội dung bài viết */}
          <TextInput
            {...oNhapProps}
            accessibilityLabel="Nội dung bài viết"
            multiline
            maxLength={NOI_DUNG_TOI_DA}
            placeholder="Chia sẻ buổi tập hôm nay..."
            placeholderTextColor={colors.muted}
            value={state.text}
            onChangeText={state.setText}
            textAlignVertical="top"
            className="min-h-[110px] py-1 text-base leading-6 text-foreground"
          />

          {state.text.length >= NGUONG_HIEN_BO_DEM ? (
            // Cùng `onLayout` với ô nhập để lúc cuộn theo dòng cuối thì thấy cả dòng này.
            <Text
              onLayout={oNhapProps.onLayout}
              className="text-right text-xs text-muted-foreground"
            >
              {state.text.length >= NOI_DUNG_TOI_DA
                ? `Đã đạt tối đa ${NOI_DUNG_TOI_DA} ký tự`
                : `${state.text.length}/${NOI_DUNG_TOI_DA} ký tự`}
            </Text>
          ) : null}

          {/* Lưới ảnh / video đã chọn */}
          <MediaGrid
            items={state.media}
            max={state.maxMedia}
            onAdd={state.addMedia}
            onRemove={state.removeMedia}
          />
        </ScrollView>

        {/* Thanh công cụ cố định dưới đáy: Thư viện | Khác */}
        <View className="flex-row gap-2.5 border-t border-border/60 bg-card px-4 py-3">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Thư viện"
            onPress={() => void state.addMedia()}
            className="flex-1 items-center justify-center gap-1.5 rounded-2xl border border-border bg-card py-3"
          >
            <Ionicons name="image-outline" size={22} color={colors.text} />
            <Text className="text-xs font-semibold text-foreground">Thư viện</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Khác"
            onPress={() => setMoTuyChonKhac(true)}
            className="flex-1 items-center justify-center gap-1.5 rounded-2xl border border-border bg-card py-3"
          >
            <Ionicons name="ellipsis-horizontal" size={22} color={colors.text} />
            <Text className="text-xs font-semibold text-foreground">Khác</Text>
          </Pressable>
          {/* Neo theo thanh công cụ để nằm trên bàn phím. */}
          {toast}
        </View>
      </KeyboardAvoider>

      {/* Bottom Sheet chọn quyền xem */}
      <Modal
        visible={moChonQuyenXem}
        transparent
        animationType="slide"
        onRequestClose={() => setMoChonQuyenXem(false)}
      >
        <Pressable
          onPress={() => setMoChonQuyenXem(false)}
          className="flex-1 justify-end bg-black/40"
        >
          <Pressable className="gap-3 rounded-t-3xl bg-card px-5 pb-8 pt-5">
            <Text className="text-base font-bold text-foreground">Ai có thể xem bài viết này?</Text>
            {visibilityOptions.map((option) => {
              const active = option.id === state.visibilityId;
              return (
                <Pressable
                  key={option.id}
                  accessibilityRole="radio"
                  accessibilityLabel={option.label}
                  accessibilityState={{ checked: active }}
                  onPress={() => {
                    state.setVisibilityId(option.id);
                    setMoChonQuyenXem(false);
                  }}
                  className={`flex-row items-center gap-3 rounded-2xl border p-3.5 ${
                    active ? 'border-primary bg-primary/10' : 'border-border bg-card'
                  }`}
                >
                  <Ionicons
                    name={option.id === 'followers' ? 'people-outline' : 'globe-outline'}
                    size={20}
                    color={active ? colors.primary : colors.text}
                  />
                  <View className="flex-1 gap-0.5">
                    <Text className="text-sm font-semibold text-foreground">{option.label}</Text>
                    <Text className="text-xs text-muted-foreground">{option.description}</Text>
                  </View>
                  <Ionicons
                    name={active ? 'radio-button-on' : 'radio-button-off'}
                    size={20}
                    color={active ? colors.primary : colors.muted}
                  />
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>

      {/* Bottom Sheet Khác: chọn chủ đề bài viết */}
      <Modal
        visible={moTuyChonKhac}
        transparent
        animationType="slide"
        onRequestClose={() => setMoTuyChonKhac(false)}
      >
        <Pressable
          onPress={() => setMoTuyChonKhac(false)}
          className="flex-1 justify-end bg-black/40"
        >
          <Pressable className="gap-3 rounded-t-3xl bg-card px-5 pb-8 pt-5">
            <Text className="text-base font-bold text-foreground">Chủ đề bài viết</Text>
            <View className="flex-row flex-wrap gap-2">
              {topics.map((topic) => {
                const selected = state.topicIds.includes(topic.id);
                return (
                  <Pressable
                    key={topic.id}
                    accessibilityRole="button"
                    accessibilityLabel={topic.label}
                    accessibilityState={{ selected }}
                    onPress={() => {
                      state.setTopicIds(selected ? [] : [topic.id]);
                      setMoTuyChonKhac(false);
                    }}
                    className={`rounded-full border px-4 py-2 ${
                      selected ? 'border-primary bg-primary/15' : 'border-border bg-card'
                    }`}
                  >
                    <Text
                      className={`text-sm font-semibold ${
                        selected ? 'text-primary' : 'text-foreground'
                      }`}
                    >
                      {topic.label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </SafeAreaView>
  );
}
