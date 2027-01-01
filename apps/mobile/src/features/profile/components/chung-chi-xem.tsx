import { Ionicons } from '@expo/vector-icons';
import { Alert, Image, Linking, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { ToPhuDuoi } from '@/shared/components/to-phu-duoi';
import { useTheme } from '@/shared/theme/theme';
import type { ChungChiThanhTichItem } from '../api/profile-api';
import { useTepXem } from '../utils/ho-so-helpers';

/** Thẻ nhỏ của một chứng chỉ; bấm để xem đủ tên, nơi cấp, năm và ảnh. */
export function TheChungChi({ item, onPress }: { item: ChungChiThanhTichItem; onPress(): void }) {
  const { colors } = useTheme();
  const { url, laAnh } = useTepXem(item.tep_tin_id);
  const coAnh = Boolean(url && laAnh);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Xem chứng chỉ ${item.ten}`}
      onPress={onPress}
      className={
        coAnh
          ? 'h-20 w-32 overflow-hidden rounded-xl bg-secondary'
          : 'h-20 w-32 items-center justify-center gap-1 rounded-xl border border-border bg-secondary px-2'
      }
    >
      {coAnh ? (
        <Image source={{ uri: url }} resizeMode="cover" className="h-full w-full" />
      ) : (
        <>
          <Ionicons
            name={laAnh ? 'ribbon-outline' : 'document-text-outline'}
            size={20}
            color={colors.primary}
          />
          <Text className="text-center text-[11px] font-semibold text-foreground" numberOfLines={1}>
            {item.ten}
          </Text>
          {item.noi_cap ? (
            <Text className="text-[10px] text-muted-foreground" numberOfLines={1}>
              {item.noi_cap}
            </Text>
          ) : null}
        </>
      )}
    </Pressable>
  );
}

function TepChungChi({ item }: { item: ChungChiThanhTichItem }) {
  const { colors } = useTheme();
  const { url, laAnh } = useTepXem(item.tep_tin_id);

  if (!item.tep_tin_id) return null;
  if (!url) {
    // Server chỉ trả URL khi người xem được phép và tệp đã duyệt; app không phân biệt được hai trường hợp.
    return (
      <Text className="text-xs text-muted-foreground">
        Chưa xem được tệp: tệp đang chờ duyệt hoặc chỉ chủ hồ sơ được mở.
      </Text>
    );
  }
  if (laAnh) {
    return (
      <Image
        accessibilityLabel={`Ảnh chứng chỉ ${item.ten}`}
        source={{ uri: url }}
        resizeMode="contain"
        className="h-80 w-full rounded-xl bg-secondary"
      />
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Mở tệp ${item.ten}`}
      onPress={() =>
        void Linking.openURL(url).catch(() =>
          Alert.alert('Không mở được tệp', 'Máy chưa có ứng dụng mở được loại tệp này.'),
        )
      }
      className="flex-row items-center gap-2.5 rounded-xl border border-border bg-secondary p-3.5"
    >
      <Ionicons name="document-text-outline" size={20} color={colors.primary} />
      <Text className="flex-1 text-sm font-semibold text-primary">Mở tệp</Text>
    </Pressable>
  );
}

/** Tờ xem chi tiết một hoặc nhiều chứng chỉ. */
export function ChungChiSheet({
  items,
  onClose,
}: {
  items: readonly ChungChiThanhTichItem[];
  onClose(): void;
}) {
  return (
    <ToPhuDuoi tieuDe="Chứng chỉ & thành tích" onClose={onClose}>
      {items.map((item) => (
        <View key={item.id} className="gap-2 rounded-2xl bg-card p-4">
          <Text className="text-base font-bold text-card-foreground">{item.ten}</Text>
          {item.noi_cap ? (
            <Text className="text-sm text-muted-foreground">Cấp bởi: {item.noi_cap}</Text>
          ) : null}
          {item.nam ? <Text className="text-sm text-muted-foreground">Năm: {item.nam}</Text> : null}
          <TepChungChi item={item} />
        </View>
      ))}
    </ToPhuDuoi>
  );
}
