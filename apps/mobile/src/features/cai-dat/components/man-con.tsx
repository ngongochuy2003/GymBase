import type { PropsWithChildren } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/font-text';
import { ScrollView } from '@/components/ui/scroll';
import { Icon } from '@/shared/icons';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { useTheme } from '@/shared/theme/theme';

/** Khung màn con mở từ Menu: nút quay lại, tiêu đề và nội dung cuộn được. */
export function ManCon({ tieuDe, children }: PropsWithChildren<{ tieuDe: string }>) {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom', 'left', 'right']}>
      <View className="flex-row items-center gap-2 px-4 py-2">
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Quay lại"
          hitSlop={8}
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/profile'))}
        >
          <Icon name="back" size={28} color={colors.text} />
        </Pressable>
        <Text accessibilityRole="header" className="flex-1 text-lg font-bold text-foreground">
          {tieuDe}
        </Text>
      </View>
      <KeyboardAvoider className="flex-1">
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerClassName="gap-5 p-4 pb-8">
          {children}
        </ScrollView>
      </KeyboardAvoider>
    </SafeAreaView>
  );
}
