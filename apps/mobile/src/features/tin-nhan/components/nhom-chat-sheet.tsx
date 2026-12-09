import { Ionicons } from '@expo/vector-icons';
import { useColorScheme } from 'nativewind';
import { Modal, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { FlatList } from '@/components/ui/scroll';
import { ErrorState, LoadingState } from '@/shared/components/ui';
import { UserAvatar } from '@/shared/components/user-avatar';
import { palette } from '@/shared/theme/palette';
import type { ThanhVienNhom } from '../types';

type Props = {
  visible: boolean;
  onClose: () => void;
  tieuDe: string;
  /** Danh sách cần hiện; `undefined` khi đang tải. */
  thanhViens: readonly ThanhVienNhom[] | undefined;
  dangTai: boolean;
  loi: boolean;
  onThuLai: () => void;
  /** Câu hiện khi danh sách rỗng. */
  khiRong: string;
  /** Chuông nhóm: chỉ hiện ở sheet thành viên, không hiện ở "đã xem bởi". */
  chuong?: { tat: boolean; onDoi: () => void; dangDoi: boolean };
};

/** Tờ phủ dưới màn chat nhóm: danh sách thành viên (kèm bật tắt chuông) hoặc danh sách người đã xem một tin. */
export function NhomChatSheet({
  visible,
  onClose,
  tieuDe,
  thanhViens,
  dangTai,
  loi,
  onThuLai,
  khiRong,
  chuong,
}: Props) {
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityLabel="Đóng"
        onPress={onClose}
        className="flex-1 justify-end bg-black/45"
      >
        <Pressable className="max-h-[75%] gap-3 rounded-t-3xl border border-border bg-card p-5">
          <View className="flex-row items-center justify-between gap-2">
            <Text className="flex-1 text-base font-bold text-card-foreground" numberOfLines={1}>
              {tieuDe}
            </Text>
            <Pressable hitSlop={8} accessibilityLabel="Đóng" onPress={onClose}>
              <Ionicons name="close" size={22} color={colors.text} />
            </Pressable>
          </View>

          {chuong ? (
            <Pressable
              accessibilityRole="switch"
              accessibilityState={{ checked: !chuong.tat, disabled: chuong.dangDoi }}
              accessibilityLabel="Chuông nhóm"
              disabled={chuong.dangDoi}
              onPress={chuong.onDoi}
              className="flex-row items-center gap-3 rounded-2xl border border-border bg-background px-3.5 py-3"
            >
              <Ionicons
                name={chuong.tat ? 'notifications-off-outline' : 'notifications-outline'}
                size={20}
                color={colors.text}
              />
              <View className="flex-1">
                <Text className="text-sm font-semibold text-foreground">Chuông nhóm</Text>
                <Text className="text-xs text-muted-foreground">
                  {chuong.tat ? 'Đang tắt: tin mới không đổ chuông' : 'Đang bật: tin mới đổ chuông'}
                </Text>
              </View>
              <Text className="text-xs font-semibold text-primary">
                {chuong.tat ? 'Bật' : 'Tắt'}
              </Text>
            </Pressable>
          ) : null}

          {dangTai ? (
            <LoadingState />
          ) : loi ? (
            <ErrorState message="Không tải được danh sách." onRetry={onThuLai} />
          ) : (
            <FlatList
              data={thanhViens ?? []}
              keyExtractor={(tv) => tv.tai_khoan_id}
              contentContainerClassName="gap-2.5 pb-2"
              ListEmptyComponent={
                <Text className="py-4 text-center text-sm text-muted-foreground">{khiRong}</Text>
              }
              renderItem={({ item }) => (
                <View className="flex-row items-center gap-3">
                  <UserAvatar
                    fileId={item.anh_dai_dien_tep_tin_id}
                    ten={item.ten_hien_thi}
                    sizeClassName="h-10 w-10"
                  />
                  <Text
                    className="flex-1 text-sm font-medium text-card-foreground"
                    numberOfLines={1}
                  >
                    {item.ten_hien_thi || 'Thành viên'}
                    {item.la_toi ? ' (Bạn)' : ''}
                  </Text>
                  {item.la_pt ? (
                    <View className="rounded-full bg-secondary px-2.5 py-0.5">
                      <Text className="text-[11px] font-semibold text-secondary-foreground">
                        PT
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
            />
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}
