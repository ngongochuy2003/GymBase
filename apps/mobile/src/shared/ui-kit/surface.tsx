import type { PropsWithChildren } from 'react';
import { View, type StyleProp, type ViewStyle } from 'react-native';
import { cn } from '@/lib/utils';

/** Card nền sáng, bo góc lớn dùng chung cho mọi khối nội dung. */
export function Surface({
  children,
  className,
  style,
}: PropsWithChildren<{ className?: string; style?: StyleProp<ViewStyle> }>) {
  return (
    <View
      className={cn('gap-[8px] border border-border bg-card shadow-sm shadow-black/5', className)}
      style={style}
    >
      {children}
    </View>
  );
}
