import { View } from 'react-native';
import { Text } from '@/components/ui/font-text';

/** Vòng tròn chữ cái đầu của người (hoặc nhóm) trong cuộc gọi. */
export function AvatarCuocGoi({ ten }: { ten: string | undefined }) {
  return (
    <View className="h-24 w-24 items-center justify-center rounded-full bg-secondary">
      <Text className="text-3xl font-bold text-secondary-foreground">
        {ten?.trim().charAt(0).toUpperCase() || '?'}
      </Text>
    </View>
  );
}
