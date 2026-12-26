import { ChevronLeft, ChevronRight } from 'lucide-react';
import { PAGE_SIZE_OPTIONS, type PagingMeta } from '../api/paging';
import { formatNumber } from '../lib/format';
import { Button } from '../ui/button';
import { Select } from '../ui/select';

type Props = {
  meta: PagingMeta;
  onPageChange(page: number): void;
  onPageSizeChange(pageSize: number): void;
};

const PAGE_SIZES = PAGE_SIZE_OPTIONS.map((size) => ({
  value: String(size),
  label: `${size} dòng`,
}));

/** Thanh phân trang theo `meta` của API: "21–40 trên 57", cỡ trang, trang trước và sau. */
export function Pagination({ meta, onPageChange, onPageSizeChange }: Props) {
  const { page, page_size, total, total_page, ranger } = meta;
  return (
    <div className="text-muted-foreground flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm">
      <span>
        {total === 0
          ? 'Không có dòng nào'
          : `${formatNumber(ranger.from)}–${formatNumber(ranger.to)} trên ${formatNumber(total)}`}
      </span>
      <div className="flex items-center gap-2">
        <Select
          aria-label="Số dòng mỗi trang"
          className="h-9 w-auto"
          options={PAGE_SIZES}
          value={String(page_size)}
          onChange={(event) => onPageSizeChange(Number(event.target.value))}
        />
        <span>
          Trang {formatNumber(page)}/{formatNumber(Math.max(total_page, 1))}
        </span>
        <Button
          variant="outline"
          size="icon"
          aria-label="Trang trước"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft aria-hidden />
        </Button>
        <Button
          variant="outline"
          size="icon"
          aria-label="Trang sau"
          disabled={page >= total_page}
          onClick={() => onPageChange(page + 1)}
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>
    </div>
  );
}
