import { Search } from 'lucide-react';
import { useState } from 'react';
import { useDebouncedCallback } from '../hooks/use-debounced-callback';
import { cn } from '../lib/cn';
import { Input } from '../ui/input';

type Props = {
  /** Giá trị đang áp dụng (thường lấy từ URL); đổi từ bên ngoài thì ô nhập theo. */
  value: string;
  onSearch(value: string): void;
  placeholder?: string;
  className?: string;
};

const DEBOUNCE_MS = 300;

/** Ô tìm kiếm: gõ xong một nhịp mới báo ra ngoài, để không gọi API theo từng phím. */
export function SearchInput({ value, onSearch, placeholder = 'Tìm kiếm', className }: Props) {
  const [text, setText] = useState(value);
  const [applied, setApplied] = useState(value);
  const notify = useDebouncedCallback(onSearch, DEBOUNCE_MS);

  // Giá trị áp dụng đổi từ bên ngoài (nút quay lại của trình duyệt): đồng bộ lại ô nhập.
  if (value !== applied) {
    setApplied(value);
    setText(value);
  }

  return (
    <div className={cn('relative', className)}>
      <Search
        className="text-muted-foreground pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2"
        aria-hidden
      />
      <Input
        type="search"
        value={text}
        placeholder={placeholder}
        aria-label={placeholder}
        className="pl-9"
        onChange={(event) => {
          setText(event.target.value);
          notify(event.target.value);
        }}
      />
    </div>
  );
}
