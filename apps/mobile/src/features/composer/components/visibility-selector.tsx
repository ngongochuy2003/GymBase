import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { cn } from '@/lib/utils';
import { Icon } from '@/shared/icons';
import { useThemeColors } from '@/shared/theme/theme';
import { Surface } from '@/shared/ui-kit';

export interface VisibilityOption {
  id: string;
  label: string;
  description: string;
  icon: string;
}

export interface VisibilitySelectorProps {
  title?: string;
  subtitle?: string;
  options: VisibilityOption[];
  value: string;
  onChange(id: string): void;
  renderItem?(option: VisibilityOption, selected: boolean, select: () => void): ReactNode;
}

export function VisibilitySelector({
  title = 'Quyền xem',
  subtitle = 'Ai có thể xem bài viết này?',
  options,
  value,
  onChange,
  renderItem,
}: VisibilitySelectorProps) {
  const { colors } = useThemeColors();
  return (
    <Surface>
      <View className="gap-[2px]">
        <Text className="text-[16px] font-bold text-foreground">{title}</Text>
        <Text className="text-[14px] text-muted-foreground">{subtitle}</Text>
      </View>
      <View className="gap-[4px]">
        {options.map((option) => {
          const selected = option.id === value;
          const select = () => onChange(option.id);
          if (renderItem)
            return <View key={option.id}>{renderItem(option, selected, select)}</View>;
          return (
            <Pressable
              key={option.id}
              accessibilityRole="radio"
              accessibilityLabel={option.label}
              accessibilityState={{ selected }}
              onPress={select}
              className={cn(
                'flex-row items-center gap-[12px] rounded-[16px] p-[12px]',
                selected && 'bg-background',
              )}
            >
              <Icon name={option.icon} size={26} color={colors.text} />
              <View className="flex-1 gap-[2px]">
                <Text className="text-[16px] font-bold text-foreground">{option.label}</Text>
                <Text className="text-[14px] text-muted-foreground">{option.description}</Text>
              </View>
              <View
                className={cn(
                  'h-[24px] w-[24px] items-center justify-center rounded-full border-2',
                  selected ? 'border-primary' : 'border-border',
                )}
              >
                {selected ? <View className="h-[12px] w-[12px] rounded-full bg-primary" /> : null}
              </View>
            </Pressable>
          );
        })}
      </View>
    </Surface>
  );
}
