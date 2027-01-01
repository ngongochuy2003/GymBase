import { Alert, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { useKetNoiActions } from '../hooks/use-ket-noi';
import type { TrangThaiKetBan } from '../types';

type Props = {
  taiKhoanId: string;
  tenHienThi?: string;
  trangThaiKetBan: TrangThaiKetBan;
  loiMoiId: string | null;
  dangTheoDoi: boolean;
  isSelf?: boolean;
  compact?: boolean;
};

export function NutQuanHe({
  taiKhoanId,
  tenHienThi,
  trangThaiKetBan,
  loiMoiId,
  dangTheoDoi,
  isSelf = false,
  compact = false,
}: Props) {
  const actions = useKetNoiActions();

  if (isSelf) {
    return null;
  }

  const busy =
    actions.guiLoiMoi.isPending ||
    actions.chapNhanLoiMoi.isPending ||
    actions.tuChoiLoiMoi.isPending ||
    actions.huyLoiMoi.isPending ||
    actions.huyKetBan.isPending ||
    actions.theoDoi.isPending ||
    actions.boTheoDoi.isPending;

  const padClass = compact ? 'px-3 py-1.5' : 'px-4 py-2';
  const textClass = compact ? 'text-xs font-semibold' : 'text-sm font-semibold';

  const handleHuyKetBan = () => {
    Alert.alert(
      'Hủy kết bạn',
      `Bạn muốn hủy kết bạn với ${tenHienThi ?? 'người dùng này'}? Trạng thái theo dõi hiện tại vẫn được giữ nguyên.`,
      [
        { text: 'Đóng', style: 'cancel' },
        {
          text: 'Hủy kết bạn',
          style: 'destructive',
          onPress: () => actions.huyKetBan.mutate(taiKhoanId),
        },
      ],
    );
  };

  const handleHuyLoiMoi = (id: string) => {
    Alert.alert('Hủy lời mời', `Hủy lời mời kết bạn đã gửi tới ${tenHienThi ?? 'người dùng này'}?`, [
      { text: 'Đóng', style: 'cancel' },
      {
        text: 'Hủy lời mời',
        style: 'destructive',
        onPress: () => actions.huyLoiMoi.mutate(id),
      },
    ]);
  };

  return (
    <View className="flex-row flex-wrap items-center gap-2">
      {trangThaiKetBan === 'chua_ket_ban' ? (
        <Pressable
          disabled={busy}
          onPress={() => actions.guiLoiMoi.mutate(taiKhoanId)}
          className={`rounded-xl bg-primary ${padClass}`}
        >
          <Text className={`text-primary-foreground ${textClass}`}>Kết bạn</Text>
        </Pressable>
      ) : null}

      {trangThaiKetBan === 'da_gui_loi_moi' && loiMoiId ? (
        <Pressable
          disabled={busy}
          onPress={() => handleHuyLoiMoi(loiMoiId)}
          className={`rounded-xl border border-border bg-secondary ${padClass}`}
        >
          <Text className={`text-secondary-foreground ${textClass}`}>Đã gửi lời mời</Text>
        </Pressable>
      ) : null}

      {trangThaiKetBan === 'nhan_loi_moi' && loiMoiId ? (
        <>
          <Pressable
            disabled={busy}
            onPress={() => actions.chapNhanLoiMoi.mutate(loiMoiId)}
            className={`rounded-xl bg-primary ${padClass}`}
          >
            <Text className={`text-primary-foreground ${textClass}`}>Chấp nhận</Text>
          </Pressable>
          <Pressable
            disabled={busy}
            onPress={() => actions.tuChoiLoiMoi.mutate(loiMoiId)}
            className={`rounded-xl border border-border bg-secondary ${padClass}`}
          >
            <Text className={`text-secondary-foreground ${textClass}`}>Từ chối</Text>
          </Pressable>
        </>
      ) : null}

      {trangThaiKetBan === 'ban_be' ? (
        <Pressable
          disabled={busy}
          onPress={handleHuyKetBan}
          className={`rounded-xl border border-border bg-secondary ${padClass}`}
        >
          <Text className={`text-secondary-foreground ${textClass}`}>Bạn bè</Text>
        </Pressable>
      ) : null}

      <Pressable
        disabled={busy}
        onPress={() =>
          dangTheoDoi
            ? actions.boTheoDoi.mutate(taiKhoanId)
            : actions.theoDoi.mutate(taiKhoanId)
        }
        className={`rounded-xl border ${
          dangTheoDoi ? 'border-border bg-card' : 'border-primary bg-card'
        } ${padClass}`}
      >
        <Text
          className={`${
            dangTheoDoi ? 'text-muted-foreground' : 'text-primary'
          } ${textClass}`}
        >
          {dangTheoDoi ? 'Đang theo dõi' : 'Theo dõi'}
        </Text>
      </Pressable>
    </View>
  );
}
