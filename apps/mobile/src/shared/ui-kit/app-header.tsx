import type { ReactNode } from 'react';
import { Pressable, View, type StyleProp, type ViewStyle } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { Icon } from '../icons';
import { useThemeColors } from '../theme/theme';
import { RemoteImage } from './remote-image';

export interface HeaderAction {
  id: string;
  icon: string;
  label?: string;
  /** Chấm xanh thông báo. */
  badge?: boolean;
}

export interface AppHeaderProps {
  rightActions?: HeaderAction[];
  avatarUri?: string;
  /** Chỉ hiển thị avatar khi prop này bật (mặc định false). */
  showAvatar?: boolean;
  onActionPress?(id: string): void;
  onAvatarPress?(): void;
  renderAction?(action: HeaderAction): ReactNode;
  style?: StyleProp<ViewStyle>;
}

export function AppHeader({
  rightActions = [],
  avatarUri,
  showAvatar = false,
  onActionPress,
  onAvatarPress,
  renderAction,
  style,
}: AppHeaderProps) {
  const { colors } = useThemeColors();
  return (
    <View
      className="h-[38px] flex-row items-center justify-between px-[16px] py-[4px]"
      style={style}
    >
      <View className="flex-row items-center gap-[8px]">
        <Text className="text-[21.5px] font-bold text-primary">GymBase</Text>
      </View>
      <View className="flex-row items-center gap-[18px]">
        {rightActions.map((action) =>
          renderAction ? (
            renderAction(action)
          ) : (
            <Pressable
              key={action.id}
              accessibilityRole="button"
              accessibilityLabel={action.label ?? action.id}
              onPress={() => onActionPress?.(action.id)}
              hitSlop={8}
            >
              <Icon name={action.icon} size={24} color={colors.text} />
              {action.badge ? (
                <View
                  testID={`badge-${action.id}`}
                  className="absolute right-[1px] top-0 h-[8px] w-[8px] rounded-full border-[1.5px] border-background bg-[#E5484D]"
                />
              ) : null}
            </Pressable>
          ),
        )}
        {showAvatar && (avatarUri || onAvatarPress) ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Ảnh đại diện"
            onPress={onAvatarPress}
            className="h-[34px] w-[34px] overflow-hidden rounded-full"
          >
            <RemoteImage uri={avatarUri} circle className="h-[34px] w-[34px] rounded-full" />
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
