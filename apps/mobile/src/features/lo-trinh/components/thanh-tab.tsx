import { Pressable } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';

/**
 * Hàng tab dạng viên thuốc của các màn chi tiết lộ trình (học viên và PT): một dòng, dài quá thì cuộn ngang. Tab đang chọn
 * nền primary.
 */
export function ThanhTab<T extends string>({
  cac,
  chon,
  onChon,
}: {
  cac: readonly { gia: T; nhan: string }[];
  chon: T;
  onChon(gia: T): void;
}) {
  return (
    <ScrollView
      horizontal
      accessibilityRole="tablist"
      className="grow-0"
      contentContainerClassName="gap-2"
    >
      {cac.map((t) => {
        const dangChon = chon === t.gia;
        return (
          <Pressable
            key={t.gia}
            accessibilityRole="tab"
            accessibilityState={{ selected: dangChon }}
            onPress={() => onChon(t.gia)}
            className={cn(
              'rounded-full border px-4 py-2',
              dangChon ? 'border-transparent bg-primary' : 'border-border bg-card',
            )}
          >
            <Text
              className={cn(
                'text-sm font-medium',
                dangChon ? 'text-primary-foreground' : 'text-foreground',
              )}
            >
              {t.nhan}
            </Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}
