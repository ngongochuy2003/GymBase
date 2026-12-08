import { useQuery } from '@tanstack/react-query';
import { Image, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { getMobClient } from '@/core/api/mobile-client';
import { resolveMediaUrl } from '@/core/config/api-origin';

/** Lấy URL hiển thị cho một `file_id` đã tải lên backend (`GET /files/:id/url`). */
export function useFileUrl(fileId?: string | null): string | undefined {
  const { data } = useQuery({
    queryKey: ['file-url', fileId],
    enabled: Boolean(fileId),
    staleTime: 5 * 60_000,
    retry: false,
    queryFn: async () => {
      const { data: res } = await getMobClient().get<{ url?: string }>(`/files/${fileId}/url`);
      return resolveMediaUrl(res?.url);
    },
  });
  return data;
}

type UserAvatarProps = {
  fileId?: string | null;
  ten?: string | null;
  sizeClassName?: string;
  textClassName?: string;
};

/** Avatar tròn hiển thị ảnh thật từ `anh_dai_dien_tep_tin_id` hoặc chữ cái đầu nếu chưa có ảnh. */
export function UserAvatar({
  fileId,
  ten,
  sizeClassName = 'h-12 w-12',
  textClassName = 'text-base font-bold text-secondary-foreground',
}: UserAvatarProps) {
  const avatarUrl = useFileUrl(fileId);
  const chuCaiDau = ten?.trim().charAt(0).toUpperCase() || '?';

  return (
    <View
      className={`${sizeClassName} items-center justify-center overflow-hidden rounded-full bg-secondary`}
    >
      {avatarUrl ? (
        <Image source={{ uri: avatarUrl }} resizeMode="cover" className="h-full w-full" />
      ) : (
        <Text className={textClassName}>{chuCaiDau}</Text>
      )}
    </View>
  );
}
