import type { ComponentProps } from 'react';
import { Text } from '@/components/ui/font-text';
import { useThoiGianTuongDoi } from '../hooks/use-thoi-gian-tuong-doi';

export interface NhanThoiGianProps extends Omit<ComponentProps<typeof Text>, 'children'> {
  /** Lúc đăng (ISO). */
  iso?: string | null;
  /** Chữ dùng khi không có `iso`. */
  duPhong?: string;
}

/** Chữ thời gian tương đối tự cập nhật; tách riêng để mỗi nhịp chỉ vẽ lại dòng chữ, không vẽ lại cả thẻ bài. */
export function NhanThoiGian({ iso, duPhong, ...props }: NhanThoiGianProps) {
  return <Text {...props}>{useThoiGianTuongDoi(iso, duPhong)}</Text>;
}
