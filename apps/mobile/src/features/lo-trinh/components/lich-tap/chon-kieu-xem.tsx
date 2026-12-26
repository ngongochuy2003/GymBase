import { useState } from 'react';
import { Modal, Pressable, View } from 'react-native';
import { useColorScheme } from 'nativewind';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Icon } from '@/shared/icons';
import { palette } from '@/shared/theme/palette';

export type KieuXem = 'ba_ngay' | 'ca_tuan';

const CAC_KIEU: { gia: KieuXem; nhan: string; moTa: string }[] = [
  { gia: 'ba_ngay', nhan: '3 ngày', moTa: 'Ba ngày liên tiếp, ô buổi rộng hơn' },
  { gia: 'ca_tuan', nhan: 'Cả tuần', moTa: 'Bảy ngày từ thứ Hai đến Chủ nhật' },
];

/** Số ngày một màn hình lưới hiện ra theo kiểu xem. */
export const soNgayCuaKieu = (kieu: KieuXem) => (kieu === 'ba_ngay' ? 3 : 7);

/** Nút icon mở bảng chọn kiểu xem lưới giờ: 3 ngày hoặc cả tuần. */
export function ChonKieuXem({ kieu, onChon }: { kieu: KieuXem; onChon(kieu: KieuXem): void }) {
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];
  const [mo, setMo] = useState(false);
  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Chọn kiểu xem"
        hitSlop={8}
        onPress={() => setMo(true)}
        className="h-11 w-11 items-center justify-center rounded-full border border-border bg-card"
      >
        <Icon name="view-days" size={26} color={colors.text} />
      </Pressable>
      <Modal visible={mo} transparent animationType="slide" onRequestClose={() => setMo(false)}>
        <Pressable accessibilityLabel="Đóng" onPress={() => setMo(false)} className="flex-1 justify-end bg-black/45">
          <Pressable className="gap-2 rounded-t-3xl border border-border bg-card p-5">
            <Text accessibilityRole="header" className="pb-1 text-base font-bold text-card-foreground">
              Kiểu xem
            </Text>
            {CAC_KIEU.map((k) => {
              const chon = k.gia === kieu;
              return (
                <Pressable
                  key={k.gia}
                  accessibilityRole="button"
                  accessibilityLabel={k.nhan}
                  accessibilityState={{ selected: chon }}
                  onPress={() => {
                    setMo(false);
                    onChon(k.gia);
                  }}
                  className={cn(
                    'flex-row items-center justify-between rounded-xl border px-4 py-3',
                    chon ? 'border-primary bg-primary/10' : 'border-border',
                  )}
                >
                  <View className="flex-1">
                    <Text className="text-base font-semibold text-card-foreground">{k.nhan}</Text>
                    <Text variant="muted" className="text-sm">
                      {k.moTa}
                    </Text>
                  </View>
                  {chon ? <Icon name="check" size={20} color={colors.text} /> : null}
                </Pressable>
              );
            })}
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
