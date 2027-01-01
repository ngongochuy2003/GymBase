import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { Button } from '@/components/ui/button';
import { ScrollView } from '@/components/ui/scroll';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { TextField } from '@/shared/components/ui';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';
import type { DongLoTrinhDto } from '../../api/lo-trinh-api';

/** Độ dài tối đa của lý do đóng (cùng giới hạn N6 với các ghi chú khác). */
const TOI_DA_KY_TU_LY_DO = 300;

const KET_QUA: readonly { gia: DongLoTrinhDto['ket_qua']; nhan: string; moTa: string }[] = [
  { gia: 'hoan_thanh', nhan: 'Hoàn thành', moTa: 'Đã đạt hoặc gần đạt mục tiêu.' },
  {
    gia: 'that_bai',
    nhan: 'Thất bại',
    moTa: 'Dừng lộ trình vì không thể tiếp tục hoặc không đạt.',
  },
];

/** Menu `...` của chi tiết lộ trình: hiện "Đóng lộ trình" khi lộ trình còn đang chạy. */
export function MenuLoTrinh({
  hien,
  onDong,
  onDongLoTrinh,
}: {
  hien: boolean;
  onDong(): void;
  onDongLoTrinh(): void;
}) {
  const { colors } = useTheme();
  return (
    <Modal visible={hien} transparent animationType="slide" onRequestClose={onDong}>
      <Pressable
        accessibilityLabel="Đóng menu"
        onPress={onDong}
        className="flex-1 justify-end bg-black/40"
      >
        <Pressable className="gap-1 rounded-t-3xl bg-background px-5 pb-8 pt-5">
          <Text className="pb-2 text-lg font-bold">Tùy chọn lộ trình</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Đóng lộ trình"
            onPress={onDongLoTrinh}
            className="flex-row items-center gap-3 rounded-xl py-3"
          >
            <Icon name="lock" size={22} color={colors.error} />
            <View className="flex-1">
              <Text className="text-base font-medium text-destructive">Đóng lộ trình</Text>
              <Text variant="muted" className="text-sm">
                Kết thúc trước hạn, lộ trình chỉ còn xem được.
              </Text>
            </View>
          </Pressable>
        </Pressable>
      </Pressable>
    </Modal>
  );
}

/**
 * Hộp xác nhận đóng lộ trình trước hạn (N28): PT chọn kết quả (hoàn thành hoặc thất bại, đề xuất cho M19) và bắt buộc nhập lý
 * do. Đóng rồi thì lộ trình chỉ xem và học viên được thông báo. Bàn phím mở mà không đủ chỗ thì phần trên cuộn được, ô lý do
 * và hai nút luôn hiện.
 */
export function HopThoaiDongLoTrinh({
  hien,
  tenLoTrinh,
  soDuocBao,
  dangGui,
  loi,
  onHuy,
  onXacNhan,
}: {
  hien: boolean;
  tenLoTrinh: string;
  /** Số người sẽ nhận thông báo đóng; 0 (lộ trình tự tạo, chưa ai tham gia) thì không nói có thông báo. */
  soDuocBao: number;
  /** Đang gửi thì khóa nút xác nhận để không đóng hai lần. */
  dangGui: boolean;
  /** Lỗi của lần đóng trước; hộp thoại vẫn mở và giữ lý do đã nhập. */
  loi?: string;
  onHuy(): void;
  onXacNhan(dong: DongLoTrinhDto): void;
}) {
  const insets = useSafeAreaInsets();
  const [ketQua, setKetQua] = useState<DongLoTrinhDto['ket_qua']>('hoan_thanh');
  const [lyDo, setLyDo] = useState('');
  const [thieuLyDo, setThieuLyDo] = useState(false);

  const xacNhan = () => {
    const sach = lyDo.trim();
    if (!sach) {
      setThieuLyDo(true);
      return;
    }
    onXacNhan({ ket_qua: ketQua, ly_do: sach });
  };

  return (
    <Modal visible={hien} transparent animationType="fade" onRequestClose={onHuy}>
      <KeyboardAvoider className="flex-1 bg-black/40">
        <View
          className="flex-1 items-center justify-center px-5"
          style={{ paddingTop: insets.top, paddingBottom: insets.top }}
        >
          <View
            accessibilityViewIsModal
            className="max-h-full w-full max-w-[420px] gap-4 rounded-3xl bg-background p-5"
          >
            <ScrollView
              className="grow-0"
              contentContainerClassName="gap-4"
              keyboardShouldPersistTaps="handled"
            >
              <View className="gap-1">
                <Text accessibilityRole="header" className="text-xl font-bold">
                  Đóng lộ trình?
                </Text>
                <Text variant="muted" className="text-sm leading-5">
                  {tenLoTrinh}. Sau khi đóng, lộ trình chỉ để xem
                  {soDuocBao > 0
                    ? `; ${soDuocBao > 1 ? `cả ${soDuocBao} học viên` : 'học viên'} sẽ nhận thông báo.`
                    : '.'}
                </Text>
              </View>

              <View accessibilityRole="radiogroup" className="gap-2">
                {KET_QUA.map((k) => {
                  const dangChon = ketQua === k.gia;
                  return (
                    <Pressable
                      key={k.gia}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: dangChon }}
                      accessibilityLabel={k.nhan}
                      onPress={() => setKetQua(k.gia)}
                      className={cn(
                        'rounded-xl border px-3 py-2.5',
                        dangChon ? 'border-primary bg-secondary' : 'border-border bg-card',
                      )}
                    >
                      <Text className="font-bold">{k.nhan}</Text>
                      <Text variant="muted" className="text-sm">
                        {k.moTa}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </ScrollView>

            <View className="gap-1">
              <View>
                <TextField
                  hideLabel
                  multiline
                  label="Lý do đóng lộ trình"
                  placeholder="Nhập lý do đóng lộ trình (bắt buộc)"
                  value={lyDo}
                  onChangeText={(chu) => {
                    setLyDo(chu);
                    if (chu.trim()) setThieuLyDo(false);
                  }}
                  maxLength={TOI_DA_KY_TU_LY_DO}
                  textAlignVertical="top"
                  containerClassName="min-h-[96px] pb-8"
                />
                <Text variant="muted" className="absolute bottom-2 right-3 text-xs">
                  {lyDo.length}/{TOI_DA_KY_TU_LY_DO}
                </Text>
              </View>
              {thieuLyDo ? (
                <Text accessibilityRole="alert" variant="destructive" className="text-sm">
                  Vui lòng nhập lý do đóng lộ trình.
                </Text>
              ) : null}
            </View>

            {loi ? (
              <Text accessibilityRole="alert" variant="destructive" className="text-sm">
                {loi}
              </Text>
            ) : null}

            <View className="flex-row gap-3">
              <Button
                variant="outline"
                shape="pill"
                accessibilityLabel="Hủy"
                onPress={onHuy}
                className="flex-1"
              >
                <Text>Hủy</Text>
              </Button>
              <Button
                variant="destructive"
                shape="pill"
                accessibilityLabel="Xác nhận đóng lộ trình"
                onPress={xacNhan}
                disabled={dangGui}
                className="flex-1"
              >
                <Text className="text-center">Đóng lộ trình</Text>
              </Button>
            </View>
          </View>
        </View>
      </KeyboardAvoider>
    </Modal>
  );
}
