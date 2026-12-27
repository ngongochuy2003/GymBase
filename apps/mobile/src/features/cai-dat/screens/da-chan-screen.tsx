import { useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { EmptyState } from '@/shared/components/ui';
import { UserAvatar } from '@/shared/components/user-avatar';
import { ManCon } from '../components/man-con';
import { NhomMuc } from '../components/nhom-muc';

// TODO(CAIDAT): dữ liệu giả; thay bằng API danh sách đã chặn (chưa có ở backend) và gọi DELETE /ket-noi/chan/{id}.
const DU_LIEU_GIA = [
  { id: '1', ten: 'Trần Bình' },
  { id: '2', ten: 'Lê Chi' },
];

export function DaChanScreen() {
  const [ds, setDs] = useState(DU_LIEU_GIA);

  const hoiBoChan = (id: string, ten: string) => {
    Alert.alert('Bỏ chặn', `Bỏ chặn ${ten}?`, [
      { text: 'Hủy', style: 'cancel' },
      { text: 'Bỏ chặn', onPress: () => setDs((cu) => cu.filter((x) => x.id !== id)) },
    ]);
  };

  return (
    <ManCon tieuDe="Tài khoản đã chặn">
      {ds.length === 0 ? (
        <EmptyState message="Bạn chưa chặn ai." />
      ) : (
        <NhomMuc>
          {ds.map((x) => (
            <View key={x.id} className="min-h-[60px] flex-row items-center gap-3 px-4 py-2">
              <UserAvatar ten={x.ten} sizeClassName="h-10 w-10" />
              <Text numberOfLines={1} className="flex-1 text-base text-foreground">
                {x.ten}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Bỏ chặn ${x.ten}`}
                hitSlop={8}
                onPress={() => hoiBoChan(x.id, x.ten)}
                className="rounded-full border border-border px-3 py-1.5"
              >
                <Text className="text-sm font-semibold text-foreground">Bỏ chặn</Text>
              </Pressable>
            </View>
          ))}
        </NhomMuc>
      )}
    </ManCon>
  );
}
