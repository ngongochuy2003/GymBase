import { useState } from 'react';
import { cn } from '../lib/cn';
import { toneOf } from '../lib/tone';

type Props = { name: string; src?: string | null; className?: string };

/** Người Việt gọi nhau bằng tên, là từ cuối cùng của họ tên. */
const initialOf = (name: string) => name.trim().split(/\s+/).at(-1)?.charAt(0).toUpperCase() ?? '';

/** Ảnh đại diện; không có ảnh hoặc ảnh tải lỗi thì hiện chữ cái đầu trên màu riêng của tên. */
export function Avatar({ name, src, className }: Props) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const classes = cn('size-10 shrink-0 rounded-full', className);
  if (src && src !== failedSrc) {
    return (
      <img
        src={src}
        alt=""
        className={cn(classes, 'object-cover')}
        onError={() => setFailedSrc(src)}
      />
    );
  }
  return (
    <span
      aria-hidden
      data-tone={toneOf(name)}
      className={cn(
        classes,
        'bg-section flex items-center justify-center text-sm font-semibold text-white',
      )}
    >
      {initialOf(name)}
    </span>
  );
}
