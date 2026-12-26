import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { docNgayIso } from '../../utils/ngay';

const THU_NGAN = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];

const nhanNgay = (iso: string) => {
  const [nam, thang, ngay] = iso.split('-');
  return `Ngày ${ngay}/${thang}/${nam}`;
};

/**
 * Lưới tháng: tuần bắt đầu thứ Hai, ngày của tháng kề mờ đi và chạm vào thì mở tháng đó. Ngày có một buổi hiện một chấm,
 * từ hai buổi hiện thêm số buổi. Ngày đang chọn nền primary, hôm nay có viền khi không đang chọn.
 */
export function LuoiThang({
  cacNgay,
  thang,
  ngayChon,
  homNay,
  soBuoi,
  onChon,
}: {
  cacNgay: readonly string[];
  /** Tháng đang xem (1 đến 12). */
  thang: number;
  ngayChon: string;
  homNay: string;
  /** Số buổi của từng ngày; ngày không có thì vắng mặt. */
  soBuoi: ReadonlyMap<string, number>;
  onChon(ngay: string): void;
}) {
  const hang = Array.from({ length: cacNgay.length / 7 }, (_, i) => cacNgay.slice(i * 7, i * 7 + 7));
  return (
    <View accessibilityRole="grid">
      <View className="flex-row">
        {THU_NGAN.map((t) => (
          <Text key={t} className="flex-1 py-2 text-center text-sm text-muted-foreground">
            {t}
          </Text>
        ))}
      </View>
      {hang.map((tuan) => (
        <View key={tuan[0]} className="flex-row">
          {tuan.map((ngay) => {
            const n = soBuoi.get(ngay) ?? 0;
            const dangChon = ngay === ngayChon;
            const trongThang = docNgayIso(ngay).getMonth() + 1 === thang;
            return (
              <Pressable
                key={ngay}
                accessibilityRole="button"
                accessibilityLabel={`${nhanNgay(ngay)}${n > 0 ? `, ${n} buổi` : ''}`}
                accessibilityState={{ selected: dangChon }}
                onPress={() => onChon(ngay)}
                className="flex-1 items-center py-1"
              >
                <View
                  className={cn(
                    'h-10 w-10 items-center justify-center rounded-full border',
                    dangChon ? 'border-transparent bg-primary' : 'border-transparent',
                    !dangChon && ngay === homNay && 'border-primary',
                  )}
                >
                  <Text
                    className={cn(
                      'text-base',
                      dangChon ? 'font-bold text-primary-foreground' : 'text-foreground',
                      !trongThang && !dangChon && 'text-muted-foreground opacity-60',
                    )}
                  >
                    {Number(ngay.slice(8, 10))}
                  </Text>
                </View>
                <View className="h-5 flex-row items-center gap-1">
                  {n > 0 ? <View className="h-1.5 w-1.5 rounded-full bg-primary" /> : null}
                  {n > 1 ? (
                    <View className="rounded-full bg-secondary px-1.5">
                      <Text className="text-xs text-primary">{n}</Text>
                    </View>
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </View>
      ))}
    </View>
  );
}
