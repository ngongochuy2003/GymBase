import { type ComponentRef, type ReactNode, useRef } from 'react';
import { View } from 'react-native';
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

/** Phần chip đứng trước còn ló ra khi cuộn tới chip đang chọn, để thấy là vuốt lại được. */
const LO_CHIP_TRUOC = 40;

/** Thanh subheader chip danh mục cuộn ngang, tách nhau ra thêm một chút và cho phép vuốt sang phải xem thêm. */
export function FilterChips({ items, activeId, onChange, renderItem }: FilterChipsProps) {
  const cuon = useRef<ComponentRef<typeof ScrollView>>(null);
  return (
    <ScrollView
      ref={cuon}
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
          <View
            key={item.id}
            // Đổi chip có thể dựng lại cả thanh (màn đổi bố cục): cuộn tới chip đang chọn để không mất dấu.
            onLayout={
              active
                ? (e) =>
                    cuon.current?.scrollTo({
                      x: Math.max(0, e.nativeEvent.layout.x - LO_CHIP_TRUOC),
                      animated: false,
                    })
                : undefined
            }
          >
            <Chip label={item.label} icon={item.icon} selected={active} onPress={select} />
          </View>
        );
      })}
    </ScrollView>
  );
}
