import { Alert, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { toApiError } from '@/core/api/api-error';
import { useDanhSachDaChan, useKetNoiActions } from '@/features/ket-noi';
import { EmptyState, ErrorState, LoadingState } from '@/shared/components/ui';
import { UserAvatar } from '@/shared/components/user-avatar';
import { ManCon } from '../components/man-con';
import { NhomMuc } from '../components/nhom-muc';

export function DaChanScreen() {
  const { data: ds, isError, refetch } = useDanhSachDaChan();
  const { boChan } = useKetNoiActions();

  const hoiBoChan = (id: string, ten: string) => {
    Alert.alert('Bỏ chặn', `Bỏ chặn ${ten}?`, [
      { text: 'Hủy', style: 'cancel' },
      {
        text: 'Bỏ chặn',
        onPress: () =>
          boChan.mutate(id, {
            onError: (error) => Alert.alert('Không bỏ chặn được', toApiError(error).message),
          }),
      },
    ]);
  };

  return (
    <ManCon tieuDe="Tài khoản đã chặn">
      {isError ? (
        <ErrorState message="Không tải được danh sách đã chặn." onRetry={() => void refetch()} />
      ) : !ds ? (
        <LoadingState />
      ) : ds.length === 0 ? (
        <EmptyState message="Bạn chưa chặn ai." />
      ) : (
        <NhomMuc>
          {ds.map((x) => (
            <View
              key={x.tai_khoan_id}
              className="min-h-[60px] flex-row items-center gap-3 px-4 py-2"
            >
              <UserAvatar
                fileId={x.anh_dai_dien_tep_tin_id}
                ten={x.ten_hien_thi}
                sizeClassName="h-10 w-10"
              />
              <Text numberOfLines={1} className="flex-1 text-base text-foreground">
                {x.ten_hien_thi}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`Bỏ chặn ${x.ten_hien_thi}`}
                hitSlop={8}
                onPress={() => hoiBoChan(x.tai_khoan_id, x.ten_hien_thi)}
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
