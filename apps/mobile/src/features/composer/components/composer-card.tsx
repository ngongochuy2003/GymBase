import { Pressable, View } from 'react-native';
import { Text, TextInput } from '@/components/ui/font-text';
import { Icon } from '@/shared/icons';
import { useThemeColors } from '@/shared/theme/theme';
import { RemoteImage, Surface } from '@/shared/ui-kit';
import type { MediaItem } from '../types';
import { MediaGrid, type MediaGridProps } from './media-grid';
import { ToolbarActions, type ToolbarAction } from './toolbar-actions';

export interface ComposerCardProps {
  author: { name: string; avatarUri?: string };
  visibility: { label: string; icon: string };
  onVisibilityPress?(): void;
  text: string;
  onTextChange(text: string): void;
  placeholder?: string;
  media: MediaItem[];
  maxMedia?: number;
  onAddMedia(): void;
  onRemoveMedia(id: string): void;
  toolbarActions: ToolbarAction[];
  renderMediaItem?: MediaGridProps['renderItem'];
}

export function ComposerCard({
  author,
  visibility,
  onVisibilityPress,
  text,
  onTextChange,
  placeholder = 'Chia sẻ buổi tập hôm nay...',
  media,
  maxMedia = 10,
  onAddMedia,
  onRemoveMedia,
  toolbarActions,
  renderMediaItem,
}: ComposerCardProps) {
  const { colors } = useThemeColors();
  return (
    <Surface>
      <View className="flex-row items-center gap-[12px]">
        <RemoteImage
          uri={author.avatarUri}
          circle
          className="h-[48px] w-[48px] overflow-hidden rounded-full"
        />
        <View className="gap-[2px]">
          <Text className="text-[16px] font-bold text-foreground">{author.name}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Quyền xem: ${visibility.label}`}
            onPress={onVisibilityPress}
            className="flex-row items-center gap-[6px]"
          >
            <Icon name={visibility.icon} size={18} color={colors.muted} />
            <Text className="text-[14px] text-muted-foreground">{visibility.label}</Text>
            <Icon name="chevron-down" size={18} color={colors.muted} />
          </Pressable>
        </View>
      </View>
      <TextInput
        accessibilityLabel="Nội dung bài viết"
        multiline
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        value={text}
        onChangeText={onTextChange}
        textAlignVertical="top"
        className="min-h-[96px] py-[8px] text-[18px] text-foreground"
      />
      <MediaGrid
        items={media}
        max={maxMedia}
        onAdd={onAddMedia}
        onRemove={onRemoveMedia}
        renderItem={renderMediaItem}
      />
      <ToolbarActions actions={toolbarActions} />
    </Surface>
  );
}
