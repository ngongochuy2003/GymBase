import { View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { cn } from '@/lib/utils';
import { RemoteImage } from '@/shared/ui-kit';

export interface AvatarTacGiaProps {
  uri?: string | null;
  ten: string;
  /** Kích thước (và lề nếu cần) của avatar. */
  className: string;
}

/** Avatar tròn từ URL; chưa có ảnh thì hiện chữ cái đầu của tên. */
export function AvatarTacGia({ uri, ten, className }: AvatarTacGiaProps) {
  if (uri) {
    return (
      <RemoteImage uri={uri} circle className={cn('overflow-hidden rounded-full', className)} />
    );
  }
  return (
    <View
      testID="avatar-chu-cai"
      className={cn('items-center justify-center rounded-full bg-secondary', className)}
    >
      <Text className="text-[14px] font-bold text-secondary-foreground">
        {ten.trim().charAt(0).toUpperCase() || '?'}
      </Text>
    </View>
  );
}
