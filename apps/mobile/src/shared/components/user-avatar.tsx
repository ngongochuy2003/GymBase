import { useQuery, type Query } from '@tanstack/react-query';
import { View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { layUrlTep, type UrlTep } from '@/shared/file/file-url';
import { RemoteImage } from '@/shared/ui-kit/remote-image';

/** Tạm sống tối thiểu: URL sắp hết hạn trong khoảng này thì coi là cũ và xin lại. */
const BIEN_AN_TOAN_MS = 30_000;
const TOI_DA_SONG_MS = 5 * 60_000;

/**
 * Truy vấn URL của một `file_id` (gộp lô qua `POST /files/urls`), xin lại khi URL sắp hết hạn. `tuHoiLai` dành cho nơi cần
 * chờ tệp được phép xem (vd đang kiểm duyệt): trả số ms tới lần hỏi sau, `false` thì thôi.
 */
export function useUrlTep(
  fileId?: string | null,
  tuHoiLai?: (query: Query<UrlTep, Error, UrlTep, (string | null | undefined)[]>) => number | false,
) {
  return useQuery({
    queryKey: ['file-url', fileId],
    enabled: Boolean(fileId),
    staleTime: (query) => {
      const het = query.state.data?.hetHanMs;
      if (!het || Number.isNaN(het)) return TOI_DA_SONG_MS;
      return Math.max(0, Math.min(TOI_DA_SONG_MS, het - Date.now() - BIEN_AN_TOAN_MS));
    },
    retry: false,
    refetchInterval: tuHoiLai,
    queryFn: () => layUrlTep(fileId!),
  });
}

/** Lấy URL hiển thị cho một `file_id` (`kich` = 'nho' để lấy ảnh xem trước nhỏ khi có) đã tải lên backend. */
export function useFileUrl(fileId?: string | null, kich: 'goc' | 'nho' = 'goc'): string | undefined {
  const { data } = useUrlTep(fileId);
  // Bản nhỏ chưa có (tệp cũ, hoặc server chưa xử lý xong) thì dùng bản gốc.
  return kich === 'nho' ? (data?.thumbnailUrl ?? data?.url) : data?.url;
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
  const avatarUrl = useFileUrl(fileId, 'nho');
  const chuCaiDau = ten?.trim().charAt(0).toUpperCase() || '?';

  return (
    <View
      className={`${sizeClassName} items-center justify-center overflow-hidden rounded-full bg-secondary`}
    >
      {avatarUrl ? (
        <RemoteImage circle uri={avatarUrl} media={fileId ? { fileId: `${fileId}.nho` } : undefined} resizeMode="cover" style={{ width: '100%', height: '100%' }} />
      ) : (
        <Text className={textClassName}>{chuCaiDau}</Text>
      )}
    </View>
  );
}
