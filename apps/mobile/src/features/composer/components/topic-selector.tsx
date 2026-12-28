import type { ReactNode } from 'react';
import { View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { Chip, Surface } from '@/shared/ui-kit';

export interface TopicItem {
  id: string;
  label: string;
  icon?: string;
}

export interface TopicSelectorProps {
  title?: string;
  subtitle?: string;
  topics: TopicItem[];
  selectedIds: string[];
  /** Chọn nhiều thay vì chọn đơn. */
  multiple?: boolean;
  onChange(ids: string[]): void;
  renderItem?(topic: TopicItem, selected: boolean, toggle: () => void): ReactNode;
}

export function TopicSelector({
  title = 'Chủ đề bài viết',
  subtitle = 'Chọn chủ đề phù hợp để dễ dàng khám phá.',
  topics,
  selectedIds,
  multiple = false,
  onChange,
  renderItem,
}: TopicSelectorProps) {
  const toggle = (id: string) => {
    if (multiple) {
      onChange(
        selectedIds.includes(id) ? selectedIds.filter((x) => x !== id) : [...selectedIds, id],
      );
    } else {
      onChange(selectedIds[0] === id ? [] : [id]);
    }
  };
  return (
    <Surface>
      <View className="gap-[2px]">
        <Text className="text-[16px] font-bold text-foreground">{title}</Text>
        <Text className="text-[14px] text-muted-foreground">{subtitle}</Text>
      </View>
      <View className="flex-row flex-wrap gap-[8px]">
        {topics.map((topic) => {
          const selected = selectedIds.includes(topic.id);
          return renderItem ? (
            <View key={topic.id}>{renderItem(topic, selected, () => toggle(topic.id))}</View>
          ) : (
            <Chip
              key={topic.id}
              label={topic.label}
              icon={topic.icon}
              selected={selected}
              showCheck
              tone="soft"
              onPress={() => toggle(topic.id)}
            />
          );
        })}
      </View>
    </Surface>
  );
}
