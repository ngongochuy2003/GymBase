import { Pressable } from 'react-native';
import { Text } from '@/components/ui/font-text';

/** Chỗ của tệp chưa có URL để xem: ghi rõ lý do (đang kiểm duyệt, tải lỗi); bấm để thử lại khi được phép. */
export function TepChoXem({
  ghiChu,
  thuLai,
  onGiu,
  className,
}: {
  ghiChu?: string;
  thuLai?: () => void;
  onGiu?: () => void;
  className: string;
}) {
  return (
    <Pressable
      accessibilityRole={thuLai ? 'button' : undefined}
      onPress={thuLai}
      onLongPress={onGiu}
      className={`items-center justify-center bg-secondary ${className}`}
    >
      {ghiChu ? <Text className="text-center text-xs text-secondary-foreground">{ghiChu}</Text> : null}
    </Pressable>
  );
}
