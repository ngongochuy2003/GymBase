import { useMemo } from 'react';
import { Alert, Platform } from 'react-native';
import { useQuery, useQueryClient, type InfiniteData } from '@tanstack/react-query';
import { useRouter } from 'expo-router';
import { getMobClient } from '@/core/api/mobile-client';
import { useSession } from '@/core/auth/session';
import { resolveMediaUrl, UploadError } from '@/shared/file';
import { useHeaderActions, useTabNavigation } from '@/shared/navigation';
import { ScreenRenderer, registerSection, type ScreenConfig } from '@/shared/screen-config';
import { useToast } from '@/shared/ui-kit';
import { ComposerCard } from '../components/composer-card';
import { TopicSelector } from '../components/topic-selector';
import { VisibilitySelector } from '../components/visibility-selector';
import { useComposerState } from '../hooks/use-composer-state';
import { useCreatePostMutation } from '../hooks/use-create-post';
import {
  composerTabs,
  toolbarDefinitions,
  topics,
  visibilityOptions,
} from '../config/composer-config';

registerSection('composer', ComposerCard);
registerSection('topicSelector', TopicSelector);
registerSection('visibilitySelector', VisibilitySelector);

const INITIAL_TOPICS = ['workout'];

export function ComposerScreen() {
  const { user } = useSession();
  const queryClient = useQueryClient();
  const router = useRouter();
  const onTabPress = useTabNavigation();
  const headerActions = useHeaderActions();
  const { toast, show } = useToast();
  const createPostMutation = useCreatePostMutation();
  const state = useComposerState({
    initialTopicIds: INITIAL_TOPICS,
    initialVisibilityId: visibilityOptions[0]?.id ?? '',
    onMediaRejected: show,
    onPermissionDenied: (message) => {
      show(message);
      if (Platform.OS !== 'web') {
        Alert.alert('Cần quyền truy cập', message);
      }
    },
  });

  const authorName = user?.ho_ten ?? '';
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

  const config = useMemo<ScreenConfig>(() => {
    const handlers: Record<string, () => void> = {
      'add-media': state.addMedia,
      'tag-trainer': () => show('Gắn PT sẽ có ở phiên bản sau'),
      'add-hashtag': () =>
        state.appendText(state.text === '' || state.text.endsWith(' ') ? '#' : ' #'),
    };
    const cycleVisibility = () => {
      const index = visibilityOptions.findIndex((o) => o.id === state.visibilityId);
      const next = visibilityOptions[(index + 1) % visibilityOptions.length];
      if (next) state.setVisibilityId(next.id);
    };
    return {
      id: 'composer',
      header: {
        ...headerActions,
        avatarUri,
        onAvatarPress: () => router.navigate('/profile'),
      },
      subHeader: {
        title: 'Đăng bài',
        onBack: () => (router.canGoBack() ? router.back() : router.navigate('/home')),
        action: {
          label: createPostMutation.isPending ? 'Đang đăng...' : 'Đăng',
          disabled: !state.canSubmit || createPostMutation.isPending,
          onPress: () => {
            show('Đang đăng bài...');
            const submittedPayload = state.payload;
            createPostMutation.mutate(
              { payload: submittedPayload },
              {
                onSuccess: () => {
                  show('Đăng bài thành công!');
                  state.reset();
                  if (router.canGoBack()) router.back();
                  else router.navigate('/home');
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
          },
        },
      },
      sections: [
        {
          id: 'composer',
          type: 'composer',
          props: {
            author: { name: authorName, avatarUri },
            visibility: { label: visibility?.label ?? '', icon: visibility?.icon ?? 'globe' },
            onVisibilityPress: cycleVisibility,
            text: state.text,
            onTextChange: state.setText,
            media: state.media,
            maxMedia: state.maxMedia,
            onAddMedia: state.addMedia,
            onRemoveMedia: state.removeMedia,
            toolbarActions: toolbarDefinitions.map((definition) => ({
              ...definition,
              onPress: handlers[definition.id] ?? (() => undefined),
            })),
          },
        },
        {
          id: 'topics',
          type: 'topicSelector',
          props: {
            topics,
            selectedIds: state.topicIds,
            multiple: false,
            onChange: state.setTopicIds,
          },
        },
        {
          id: 'visibility',
          type: 'visibilitySelector',
          props: {
            options: visibilityOptions,
            value: state.visibilityId,
            onChange: state.setVisibilityId,
          },
        },
      ],
      bottomTabs: composerTabs,
      activeTabId: undefined,
    };
  }, [state, show, router, authorName, visibility, createPostMutation, avatarUri, headerActions]);

  return <ScreenRenderer config={config} onTabPress={onTabPress} overlay={toast} />;
}
