import { Ionicons } from '@expo/vector-icons';
import { Image, Modal, Pressable, View } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { Text } from '@/components/ui/font-text';
import { useThemeColors } from '@/shared/theme/theme';
import type { TepGui } from '../types';

/** Xem lại ảnh, video vừa chọn, bỏ bớt rồi mới gửi. `teps` rỗng thì đóng. */
export function XemTruocTep({
  teps,
  onBo,
  onGui,
  onDong,
}: {
  teps: readonly TepGui[];
  onBo: (viTri: number) => void;
  onGui: () => void;
  onDong: () => void;
}) {
  const { colors } = useThemeColors();
  return (
    <Modal visible={teps.length > 0} transparent animationType="slide" onRequestClose={onDong}>
      <Pressable accessibilityLabel="Đóng xem trước" onPress={onDong} className="flex-1 justify-end bg-black/45">
        <Pressable className="gap-3 rounded-t-3xl border border-border bg-card p-5 pb-8">
          <Text className="text-base font-bold text-card-foreground">Gửi ảnh, video</Text>
          <ScrollView className="max-h-96" contentContainerClassName="flex-row flex-wrap">
            {teps.map((tep, i) => (
              <View key={`${tep.uri}-${i}`} className="aspect-square w-1/3 p-1">
                <View className="flex-1 items-center justify-center overflow-hidden rounded-lg bg-secondary">
                  {tep.loai === 'video' ? (
                    <Ionicons name="videocam" size={28} color={colors.text} />
                  ) : (
                    <Image source={{ uri: tep.uri }} resizeMode="cover" className="h-full w-full" />
                  )}
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Bỏ tệp ${i + 1}`}
                  hitSlop={8}
                  onPress={() => onBo(i)}
                  className="absolute right-2 top-2 h-7 w-7 items-center justify-center rounded-full bg-black/60"
                >
                  <Ionicons name="close" size={16} color="white" />
                </Pressable>
              </View>
            ))}
          </ScrollView>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Gửi tệp đã chọn"
            onPress={onGui}
            className="items-center rounded-xl bg-primary py-3"
          >
            <Text className="text-sm font-semibold text-primary-foreground">{`Gửi (${teps.length})`}</Text>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
