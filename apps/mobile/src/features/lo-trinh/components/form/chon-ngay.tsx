import { useState } from 'react';
import { useColorScheme } from 'nativewind';
import { Modal, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Icon } from '@/shared/icons';
import { palette } from '@/shared/theme/palette';
import { doiThang, nhanNgayCoThu, nhanThang } from '../../utils/ngay';

const THU_NGAN = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

/** Các ô của lưới tháng bắt đầu từ Thứ 2; `null` là ô trống đầu tháng. */
function oTrongThang(nam: number, thang: number): (string | null)[] {
  const trong = (new Date(nam, thang - 1, 1).getDay() + 6) % 7;
  const soNgay = new Date(nam, thang, 0).getDate();
  const dau = `${nam}-${String(thang).padStart(2, '0')}`;
  return [
    ...Array<null>(trong).fill(null),
    ...Array.from({ length: soNgay }, (_, i) => `${dau}-${String(i + 1).padStart(2, '0')}`),
  ];
}

/** Ô chọn ngày hiện cả thứ (adr.md, N34); ngày trước `toiThieu` bị khóa. Giá trị là `yyyy-MM-dd`. */
export function ChonNgay({
  label,
  value,
  toiThieu,
  onChange,
}: {
  label: string;
  value: string;
  toiThieu: string;
  onChange(ngay: string): void;
}) {
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];
  const [mo, setMo] = useState(false);
  const [thangXem, setThangXem] = useState({ nam: 0, thang: 0 });
  const moBang = () => {
    const [nam = 0, thang = 1] = value.split('-').map(Number);
    setThangXem({ nam, thang });
    setMo(true);
  };
  const o = mo ? oTrongThang(thangXem.nam, thangXem.thang) : [];

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        accessibilityValue={{ text: nhanNgayCoThu(value) }}
        onPress={moBang}
        className="h-11 flex-row items-center gap-3 rounded-xl border border-input bg-card px-3"
      >
        <Icon name="calendar" size={20} color={colors.primary} />
        <Text className="flex-1 text-base text-foreground">{nhanNgayCoThu(value)}</Text>
        <Icon name="chevron-down" size={20} color={colors.muted} />
      </Pressable>
      <Modal visible={mo} transparent animationType="slide" onRequestClose={() => setMo(false)}>
        <Pressable
          accessibilityLabel="Đóng"
          onPress={() => setMo(false)}
          className="flex-1 justify-end bg-black/40"
        >
          <Pressable className="gap-3 rounded-t-3xl bg-background px-5 pb-8 pt-5">
            <View className="flex-row items-center justify-between">
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tháng trước"
                hitSlop={8}
                onPress={() => setThangXem(doiThang(thangXem, -1))}
              >
                <Icon name="chevron-left" size={24} color={colors.text} />
              </Pressable>
              <Text accessibilityRole="header" className="text-lg font-bold text-foreground">
                {nhanThang(thangXem)}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Tháng sau"
                hitSlop={8}
                onPress={() => setThangXem(doiThang(thangXem, 1))}
              >
                <Icon name="chevron-right" size={24} color={colors.text} />
              </Pressable>
            </View>
            <View className="flex-row flex-wrap">
              {THU_NGAN.map((thu) => (
                <Text
                  key={thu}
                  className="w-[14.28%] text-center text-xs font-bold text-muted-foreground"
                >
                  {thu}
                </Text>
              ))}
              {o.map((ngay, i) =>
                ngay ? (
                  <Pressable
                    key={ngay}
                    accessibilityRole="button"
                    accessibilityLabel={`Chọn ${nhanNgayCoThu(ngay)}`}
                    accessibilityState={{ selected: ngay === value, disabled: ngay < toiThieu }}
                    disabled={ngay < toiThieu}
                    onPress={() => {
                      onChange(ngay);
                      setMo(false);
                    }}
                    className={cn(
                      'h-11 w-[14.28%] items-center justify-center rounded-full',
                      ngay === value && 'bg-primary',
                      ngay < toiThieu && 'opacity-30',
                    )}
                  >
                    <Text
                      className={cn(
                        'text-base',
                        ngay === value ? 'text-primary-foreground' : 'text-foreground',
                      )}
                    >
                      {Number(ngay.slice(8))}
                    </Text>
                  </Pressable>
                ) : (
                  <View key={`trong-${i}`} className="h-11 w-[14.28%]" />
                ),
              )}
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </>
  );
}
