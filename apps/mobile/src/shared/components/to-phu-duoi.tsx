import { Children, type PropsWithChildren } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { KeyboardAvoidingView, Modal, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { ScrollView } from '@/components/ui/scroll';
import { palette } from '@/shared/theme/palette';

// Kích thước ghi bằng px: trên native NativeWind quy 1rem = 14px nên h-12 chỉ ra 42, dưới mức chạm tối thiểu 48.
const NUT_DAU = 'h-[48px] w-[48px] items-center justify-center rounded-full';

function useMau() {
  const { colorScheme } = useColorScheme();
  return palette[colorScheme === 'dark' ? 'dark' : 'light'];
}

/** Tờ phủ dưới có tay nắm, tiêu đề, nút quay lại và nút đóng. Nút back của Android đi theo nút quay lại. */
export function ToPhuDuoi({
  tieuDe,
  onClose,
  onQuayLai,
  children,
}: PropsWithChildren<{ tieuDe: string; onClose(): void; onQuayLai?(): void }>) {
  const mau = useMau();
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onQuayLai ?? onClose}>
      <KeyboardAvoidingView behavior="padding" className="flex-1">
        <Pressable accessibilityLabel="Đóng nền" onPress={onClose} className="flex-1 bg-black/45" />
        <View className="max-h-[88%] rounded-t-3xl bg-background pb-8 pt-2">
          <View className="h-[4px] w-[40px] self-center rounded-full bg-border" />
          <View className="flex-row items-center px-2 py-1">
            {onQuayLai ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Quay lại"
                onPress={onQuayLai}
                className={NUT_DAU}
              >
                <Ionicons name="chevron-back" size={28} color={mau.text} />
              </Pressable>
            ) : (
              <View className={NUT_DAU} />
            )}
            <Text
              accessibilityRole="header"
              className="flex-1 text-center text-lg font-bold text-foreground"
            >
              {tieuDe}
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng"
              onPress={onClose}
              className={NUT_DAU}
            >
              <Ionicons name="close" size={26} color={mau.muted} />
            </Pressable>
          </View>
          <ScrollView
            className="shrink"
            contentContainerClassName="gap-3 px-4 pt-2"
            keyboardShouldPersistTaps="handled"
          >
            {children}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

/** Thẻ chứa các dòng, ngăn nhau bằng đường kẻ mảnh. */
export function TheDong({ children }: PropsWithChildren) {
  return (
    <View className="overflow-hidden rounded-2xl border border-border bg-card">
      {Children.toArray(children).map((dong, i) => (
        <View key={i} className={i > 0 ? 'border-t border-border' : undefined}>
          {dong}
        </View>
      ))}
    </View>
  );
}

export function DongChon({
  nhan,
  icon,
  nguyHiem = false,
  onPress,
}: {
  nhan: string;
  icon?: keyof typeof Ionicons.glyphMap;
  nguyHiem?: boolean;
  onPress(): void;
}) {
  const mau = useMau();
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="min-h-[56px] flex-row items-center gap-3 px-4 py-3"
    >
      {icon ? <Ionicons name={icon} size={22} color={nguyHiem ? mau.error : mau.primary} /> : null}
      <Text className={`flex-1 text-base ${nguyHiem ? 'text-destructive' : 'text-foreground'}`}>
        {nhan}
      </Text>
      <Ionicons name="chevron-forward" size={18} color={mau.muted} />
    </Pressable>
  );
}
