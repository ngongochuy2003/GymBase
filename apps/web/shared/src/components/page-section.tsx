import type { LucideIcon } from 'lucide-react';
import { createContext, use, type HTMLAttributes } from 'react';
import type { Tone } from '../lib/tone';

const PageIconContext = createContext<LucideIcon | undefined>(undefined);

/** Biểu tượng của khu đang mở, `PageHeader` đọc để hiện cạnh tiêu đề. */
export const usePageIcon = () => use(PageIconContext);

type Props = HTMLAttributes<HTMLElement> & { icon?: LucideIcon; tone?: Tone };

/** Vùng nội dung của một màn: đặt tông màu và biểu tượng cho mọi thành phần dùng chung nằm trong đó. */
export function PageSection({ icon, tone, ...props }: Props) {
  return (
    <PageIconContext value={icon}>
      <main data-tone={tone} {...props} />
    </PageIconContext>
  );
}
