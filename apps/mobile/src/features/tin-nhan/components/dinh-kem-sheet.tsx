import { Ionicons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { Modal, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { palette } from '@/shared/theme/palette';
import type { NguonTep } from '../logic/chon-tep';

export type NguonDinhKem = NguonTep | 'ghi_am';

// TODO(DINHKEM): ghi âm mới chỉ báo "sắp có".
const LUA_CHON = [
  { icon: 'image-outline', nhan: 'Ảnh hoặc video từ thư viện', nguon: 'thu_vien' },
  { icon: 'camera-outline', nhan: 'Chụp ảnh', nguon: 'chup_anh' },
  { icon: 'videocam-outline', nhan: 'Quay video', nguon: 'quay_video' },
  { icon: 'mic-outline', nhan: 'Ghi âm', nguon: 'ghi_am' },
] as const;

/** Tờ phủ dưới của nút "+": mọi thứ chèn vào tin nhắn nằm ở đây. */
export function DinhKemSheet({
  visible,
  onClose,
  onChon,
}: {
  visible: boolean;
  onClose: () => void;
  onChon: (nguon: NguonDinhKem) => void;
}) {
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityLabel="Đóng"
        onPress={onClose}
        className="flex-1 justify-end bg-black/45"
      >
        <Pressable className="gap-2 rounded-t-3xl border border-border bg-card p-5 pb-8">
          {LUA_CHON.map((muc) => (
            <Pressable
              key={muc.nguon}
              accessibilityRole="button"
              accessibilityLabel={muc.nhan}
              onPress={() => {
                onClose();
                onChon(muc.nguon);
              }}
              className="flex-row items-center gap-3 rounded-2xl border border-border bg-background px-3.5 py-3"
            >
              <Ionicons name={muc.icon} size={20} color={colors.text} />
              <View className="flex-1">
                <Text className="text-sm font-semibold text-foreground">{muc.nhan}</Text>
              </View>
            </Pressable>
          ))}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
