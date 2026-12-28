import type { ReactNode } from 'react';
import { ScrollView } from '@/components/ui/scroll';
import { Chip } from './chip';

export interface FilterChipItem {
  id: string;
  label: string;
  icon?: string;
}

export interface FilterChipsProps {
  items: FilterChipItem[];
  activeId: string;
  onChange(id: string): void;
  /** Ghi đè cách vẽ từng chip. */
  renderItem?(item: FilterChipItem, active: boolean, select: () => void): ReactNode;
}

/** Thanh subheader chip danh mục cuộn ngang, tách nhau ra thêm một chút và cho phép vuốt sang phải xem thêm. */
export function FilterChips({ items, activeId, onChange, renderItem }: FilterChipsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      className="w-full bg-background"
      contentContainerClassName="flex-row items-center gap-[10px] px-[10px] pb-[6px] pt-[4px]"
    >
      {items.map((item) => {
        const active = item.id === activeId;
        const select = () => onChange(item.id);
        return renderItem ? (
          renderItem(item, active, select)
        ) : (
          <Chip
            key={item.id}
            label={item.label}
            icon={item.icon}
            selected={active}
            onPress={select}
          />
        );
      })}
    </ScrollView>
  );
}
