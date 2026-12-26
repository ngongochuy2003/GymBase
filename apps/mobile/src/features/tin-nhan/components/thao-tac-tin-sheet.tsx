import { Modal, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';

/** Bộ cảm xúc được thả, khớp với server. */
export const BO_CAM_XUC = ['❤️', '👍', '😆', '😮', '😢', '😡'];

/** Tờ phủ dưới khi giữ một tin: thả cảm xúc, và thu hồi nếu là tin của mình. */
export function ThaoTacTinSheet({
  visible,
  daTha,
  onTha,
  onThuHoi,
  onClose,
}: {
  visible: boolean;
  /** Cảm xúc mình đang thả trên tin này. */
  daTha?: string;
  /** Không có khi hội thoại chưa cho thả (tin nhắn chờ, đã chặn). */
  onTha?: (camXuc: string | null) => void;
  onThuHoi?: () => void;
  onClose: () => void;
}) {
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityLabel="Đóng"
        onPress={onClose}
        className="flex-1 justify-end bg-black/45"
      >
        <Pressable className="gap-3 rounded-t-3xl border border-border bg-card p-5 pb-8">
          {onTha ? (
            <View className="flex-row justify-between">
              {BO_CAM_XUC.map((camXuc) => (
                <Pressable
                  key={camXuc}
                  accessibilityRole="button"
                  accessibilityLabel={`Thả ${camXuc}`}
                  accessibilityState={{ selected: camXuc === daTha }}
                  onPress={() => {
                    onClose();
                    onTha(camXuc === daTha ? null : camXuc);
                  }}
                  className={`h-12 w-12 items-center justify-center rounded-full ${
                    camXuc === daTha ? 'bg-secondary' : ''
                  }`}
                >
                  <Text className="text-2xl">{camXuc}</Text>
                </Pressable>
              ))}
            </View>
          ) : null}
          {onThuHoi ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Thu hồi tin nhắn"
              onPress={() => {
                onClose();
                onThuHoi();
              }}
              className="items-center rounded-2xl border border-border bg-background px-3.5 py-3"
            >
              <Text className="text-sm font-semibold text-destructive">Thu hồi tin nhắn</Text>
            </Pressable>
          ) : null}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
