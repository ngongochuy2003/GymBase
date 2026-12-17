import { useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import {
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text, TextInput } from '@/components/ui/font-text';
import { ScrollView } from '@/components/ui/scroll';
import { getMobClient } from '@/core/api/mobile-client';
import { useSession } from '@/core/auth/session';
import { resolveMediaUrl, UploadError } from '@/shared/file';
import { useTheme } from '@/shared/theme/theme';
import { RemoteImage, useToast } from '@/shared/ui-kit';
import { MediaGrid } from '../components/media-grid';
import { topics, visibilityOptions } from '../config/composer-config';
import { useComposerState } from '../hooks/use-composer-state';
import { useCreatePostMutation } from '../hooks/use-create-post';

const INITIAL_TOPICS = ['workout'];

type QuickChipItem = {
  id: 'music' | 'tag' | 'location' | 'feeling' | 'hashtag';
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
};

const QUICK_CHIPS: QuickChipItem[] = [
  { id: 'music', label: 'Nhạc', icon: 'musical-notes-outline' },
  { id: 'tag', label: 'Gắn thẻ', icon: 'person-add-outline' },
  { id: 'location', label: 'Vị trí', icon: 'location-outline' },
  { id: 'feeling', label: 'Cảm xúc', icon: 'happy-outline' },
  { id: 'hashtag', label: 'Hashtag', icon: 'pricetag-outline' },
];

export function ComposerScreen() {
  const { user } = useSession();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast, show } = useToast();
  const createPostMutation = useCreatePostMutation();
  const [moChonQuyenXem, setMoChonQuyenXem] = useState(false);
  const [moTuyChonKhac, setMoTuyChonKhac] = useState(false);

  const state = useComposerState({
    initialTopicIds: INITIAL_TOPICS,
    initialVisibilityId: visibilityOptions[0]?.id ?? 'public',
    onMediaRejected: show,
    onPermissionDenied: (message) => {
      show(message);
      if (Platform.OS !== 'web') {
        Alert.alert('Cần quyền truy cập', message);
      }
    },
  });

  const authorName = user?.ho_ten ?? '';
  const chuCaiDau = authorName.trim().charAt(0).toUpperCase() || 'G';
  const visibility =
    visibilityOptions.find((o) => o.id === state.visibilityId) ?? visibilityOptions[0];

  const cachedAvatarUri = useMemo(() => {
    if (!user) return undefined;
    const feedQueries = queryClient.getQueriesData<
      InfiniteData<{ posts: { authorId?: string; author: { name: string; avatarUri?: string } }[] }>
    >({
      queryKey: ['feed'],
    });
    for (const [, data] of feedQueries) {
      for (const page of data?.pages ?? []) {
        const match = page.posts.find(
          (p) =>
            p.author.avatarUri &&
            ((p.authorId && p.authorId === user.id) || p.author.name === user.ho_ten),
        );
        if (match?.author.avatarUri) return match.author.avatarUri;
      }
    }
    return undefined;
  }, [queryClient, user]);

  const isMinhLeFallback = Boolean(
    !cachedAvatarUri &&
      (user?.email?.toLowerCase().includes('tuanminh30042005') ||
        user?.id === '01a1d5ef-6706-74df-bfc8-0f150d22cad2'),
  );

  const { data: fetchedAvatarUrl } = useQuery({
    queryKey: ['user-avatar-url', user?.id],
    enabled: isMinhLeFallback,
    staleTime: 5 * 60_000,
    queryFn: async () => {
      const { data } = await getMobClient().get<{ url?: string }>(
        '/files/f7c8dabf-aa78-45af-833c-6884551708e1/url',
      );
      return resolveMediaUrl(data?.url);
    },
  });

  const avatarUri = cachedAvatarUri ?? fetchedAvatarUrl;

  const handleClose = () => {
    if (router.canGoBack()) router.back();
    else router.navigate('/home');
  };

  const handleSubmit = () => {
    if (!state.canSubmit || createPostMutation.isPending) return;
    show('Đang đăng bài...');
    const submittedPayload = state.payload;
    createPostMutation.mutate(
      { payload: submittedPayload },
      {
        onSuccess: () => {
          show('Đăng bài thành công!');
          state.reset();
          handleClose();
        },
        onError: (error) => {
          // Tệp quá lớn: câu của uploader đã nói rõ giới hạn nên hiện nguyên văn.
          show(
            error instanceof UploadError && error.code === 'FILE_TOO_LARGE'
              ? error.message
              : 'Đăng bài thất bại. Vui lòng thử lại.',
          );
        },
      },
    );
  };

  const handleQuickChip = (id: QuickChipItem['id']) => {
    if (id === 'hashtag') {
      state.appendText(state.text === '' || state.text.endsWith(' ') ? '#' : ' #');
      return;
    }
    // TODO(COMPOSER_EXT): nối API chọn nhạc, gắn thẻ người dùng, vị trí và cảm xúc.
    const labels: Record<Exclude<QuickChipItem['id'], 'hashtag'>, string> = {
      music: 'Thêm nhạc sẽ có ở phiên bản sau',
      tag: 'Gắn thẻ sẽ có ở phiên bản sau',
      location: 'Thêm vị trí sẽ có ở phiên bản sau',
      feeling: 'Thêm cảm xúc sẽ có ở phiên bản sau',
    };
    show(labels[id]);
  };

  const visibilityIcon: keyof typeof Ionicons.glyphMap =
    visibility?.id === 'followers' ? 'people-outline' : 'globe-outline';

  const submitDisabled = !state.canSubmit || createPostMutation.isPending;

  return (
    <SafeAreaView className="flex-1 bg-card" edges={['top', 'left', 'right', 'bottom']}>
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {/* Header: X | Bài viết mới | Đăng */}
        <View className="flex-row items-center justify-between px-4 py-3">
          <Pressable
            hitSlop={10}
            accessibilityRole="button"
            accessibilityLabel="Đóng"
            onPress={handleClose}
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
              {createPostMutation.isPending ? 'Đang đăng...' : 'Đăng'}
            </Text>
          </Pressable>
        </View>

        {/* Nội dung chính cuộn dọc */}
        <ScrollView
          className="flex-1"
          contentContainerClassName="gap-4 px-4 pb-6 pt-2"
          keyboardShouldPersistTaps="handled"
        >
          {/* Tác giả & Quyền xem */}
          <View className="flex-row items-center gap-3">
            <View className="h-12 w-12 items-center justify-center overflow-hidden rounded-full bg-secondary">
              {avatarUri ? (
                <RemoteImage
                  uri={avatarUri}
                  circle
                  style={{ width: 48, height: 48, borderRadius: 24 }}
                />
              ) : (
                <Text className="text-base font-bold text-foreground">{chuCaiDau}</Text>
              )}
            </View>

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

          {/* Hàng chip tiện ích cuộn ngang */}
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="-mx-4"
            contentContainerClassName="flex-row gap-2 px-4"
          >
            {QUICK_CHIPS.map((chip) => (
              <Pressable
                key={chip.id}
                accessibilityRole="button"
                accessibilityLabel={chip.label}
                onPress={() => handleQuickChip(chip.id)}
                className="flex-row items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-2"
              >
                {chip.id === 'hashtag' ? (
                  <Text className="text-sm font-bold text-foreground">#</Text>
                ) : (
                  <Ionicons name={chip.icon} size={16} color={colors.text} />
                )}
                <Text className="text-xs font-semibold text-foreground">{chip.label}</Text>
              </Pressable>
            ))}
          </ScrollView>

          {/* Ô nhập nội dung bài viết */}
          <TextInput
            accessibilityLabel="Nội dung bài viết"
            multiline
            placeholder="Chia sẻ buổi tập hôm nay..."
            placeholderTextColor={colors.muted}
            value={state.text}
            onChangeText={state.setText}
            textAlignVertical="top"
            className="min-h-[110px] py-1 text-base leading-6 text-foreground"
          />

          {/* Lưới ảnh / video đã chọn */}
          <MediaGrid
            items={state.media}
            max={state.maxMedia}
            onAdd={state.addMedia}
            onRemove={state.removeMedia}
            onEdit={() => show('Chỉnh sửa ảnh/video sẽ có ở phiên bản sau')}
          />
        </ScrollView>

        {/* Thanh công cụ cố định dưới đáy: Thư viện | Ảnh GIF | Trực tiếp | Khác */}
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
            accessibilityLabel="Ảnh GIF"
            onPress={() => show('Ảnh GIF sẽ có ở phiên bản sau')}
            className="flex-1 items-center justify-center gap-1.5 rounded-2xl border border-border bg-card py-3"
          >
            <View className="h-[22px] items-center justify-center rounded border border-foreground px-1">
              <Text className="text-[9px] font-bold text-foreground">GIF</Text>
            </View>
            <Text className="text-xs font-semibold text-foreground">Ảnh GIF</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Trực tiếp"
            onPress={() => show('Phát trực tiếp sẽ có ở phiên bản sau')}
            className="flex-1 items-center justify-center gap-1.5 rounded-2xl border border-border bg-card py-3"
          >
            <Ionicons name="videocam-outline" size={22} color={colors.text} />
            <Text className="text-xs font-semibold text-foreground">Trực tiếp</Text>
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
        </View>
      </KeyboardAvoidingView>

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
                      state.setTopicIds([topic.id]);
                      setMoTuyChonKhac(false);
                    }}
                    className={`rounded-full border px-4 py-2 ${
                      selected
                        ? 'border-primary bg-primary/15'
                        : 'border-border bg-card'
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

      {toast}
    </SafeAreaView>
  );
}
