import type { Ref, SelectHTMLAttributes } from 'react';
import { cn } from '../lib/cn';

export type SelectOption = { value: string; label: string };

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  options: readonly SelectOption[];
  /** Dòng đầu với giá trị rỗng, ví dụ "Tất cả vai trò". */
  placeholder?: string;
  ref?: Ref<HTMLSelectElement>;
};

/** Ô chọn dùng `<select>` của trình duyệt: đủ bàn phím, trình đọc màn hình và giao diện gốc trên điện thoại. */
export function Select({ className, options, placeholder, ...props }: SelectProps) {
  return (
    <select
      className={cn(
        'border-input bg-card text-foreground focus-visible:ring-ring aria-[invalid=true]:border-destructive h-10 w-full rounded-md border px-3 text-sm focus-visible:outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:opacity-50',
        className,
      )}
      {...props}
    >
      {placeholder !== undefined && <option value="">{placeholder}</option>}
      {options.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
  );
}
