import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { Icon } from '@/shared/icons';
import { useThemeColors } from '@/shared/theme/theme';

export interface ToolbarAction {
  id: string;
  label: string;
  icon: string;
  onPress(): void;
}

export interface ToolbarActionsProps {
  actions: ToolbarAction[];
  renderItem?(action: ToolbarAction): ReactNode;
}

/** Thanh công cụ ngang, các mục ngăn cách bằng vạch dọc. */
export function ToolbarActions({ actions, renderItem }: ToolbarActionsProps) {
  const { colors } = useThemeColors();
  return (
    <View className="flex-row border-t border-border pt-[12px]">
      {actions.map((action, index) => (
        <View key={action.id} className="flex-1 flex-row items-center">
          {index > 0 ? <View className="h-[28px] w-[1px] bg-border" /> : null}
          {renderItem ? (
            renderItem(action)
          ) : (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={action.label}
              onPress={action.onPress}
              className="flex-1 flex-row items-center justify-center gap-[8px] py-[4px]"
            >
              <Icon name={action.icon} size={22} color={colors.text} />
              <Text className="text-[14px] text-foreground">{action.label}</Text>
            </Pressable>
          )}
        </View>
      ))}
    </View>
  );
}
