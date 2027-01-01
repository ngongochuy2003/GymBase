import { useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import { Alert, Modal, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { moMan } from '@/shared/navigation';
import { UserAvatar } from '@/shared/components/user-avatar';
import { useTheme } from '@/shared/theme/theme';
import { useKetNoiActions } from '../hooks/use-ket-noi';
import { laVaiTroPt, type NguoiKetNoi, type TabKetNoi } from '../types';

type Props = {
  item: NguoiKetNoi;
  tab: TabKetNoi;
  isSelf?: boolean;
  onPressHoSo?: (taiKhoanId: string) => void;
};

export function DongKetNoi({ item, tab, isSelf = false, onPressHoSo }: Props) {
  const router = useRouter();
  const { colors } = useTheme();
  const actions = useKetNoiActions();
  const [moMenu, setMoMenu] = useState(false);
  const [moXacNhanHuyKetBan, setMoXacNhanHuyKetBan] = useState(false);
  const [moXacNhanBoTheoDoi, setMoXacNhanBoTheoDoi] = useState(false);
  const [moXacNhanChan, setMoXacNhanChan] = useState(false);

  const laPt = laVaiTroPt(item.loai_nguoi_dung);

  const busy =
    actions.guiLoiMoi.isPending ||
    actions.chapNhanLoiMoi.isPending ||
    actions.tuChoiLoiMoi.isPending ||
    actions.huyLoiMoi.isPending ||
    actions.huyKetBan.isPending ||
    actions.theoDoi.isPending ||
    actions.boTheoDoi.isPending ||
    actions.chanTaiKhoan.isPending;

  const hoiHuyLoiMoi = (loiMoiId: string) => {
    Alert.alert('Hủy lời mời', `Hủy lời mời kết bạn đã gửi tới ${item.ten_hien_thi}?`, [
      { text: 'Đóng', style: 'cancel' },
      {
        text: 'Hủy lời mời',
        style: 'destructive',
        onPress: () => actions.huyLoiMoi.mutate(loiMoiId),
      },
    ]);
  };

  const renderNutTrai = () => {
    // Tab Đang theo dõi: cho phép hủy theo dõi (1 chiều từ mình -> đối phương) hoặc theo dõi lại.
    if (tab === 'dang-theo-doi') {
      if (item.dang_theo_doi) {
        return (
          <Pressable
            disabled={busy}
            onPress={() => setMoXacNhanBoTheoDoi(true)}
            className="min-w-[106px] flex-row items-center justify-center gap-1 rounded-lg bg-primary/15 px-3 py-1"
          >
            <Ionicons name="checkmark" size={13} color={colors.primary} />
            <Text className="text-[11px] font-semibold text-primary">Đang theo dõi</Text>
          </Pressable>
        );
      }
      return (
        <Pressable
          disabled={busy}
          onPress={() => actions.theoDoi.mutate(item.tai_khoan_id)}
          className="min-w-[106px] flex-row items-center justify-center gap-1 rounded-lg border border-border bg-card px-3 py-1"
        >
          <Ionicons name="radio-outline" size={13} color={colors.text} />
          <Text className="text-[11px] font-semibold text-foreground">Theo dõi</Text>
        </Pressable>
      );
    }

    // Tab Bạn bè: cả 2 bên đều có thể hủy kết bạn ở màn Bạn bè của mình.
    if (item.trang_thai_ket_ban === 'ban_be') {
      return (
        <Pressable
          disabled={busy}
          onPress={() => setMoXacNhanHuyKetBan(true)}
          className="min-w-[106px] flex-row items-center justify-center gap-1 rounded-lg bg-primary/15 px-3 py-1"
        >
          <Ionicons name="checkmark" size={13} color={colors.primary} />
          <Text className="text-[11px] font-semibold text-primary">Bạn bè</Text>
        </Pressable>
      );
    }

    // Tab Người theo dõi (1 chiều đối phương -> mình) hoặc người chưa là bạn bè:
    // KHÔNG cho hủy theo dõi chiều người ta theo dõi mình; chỉ thao tác kết bạn / nhắn tin.
    if (item.trang_thai_ket_ban === 'da_gui_loi_moi' && item.loi_moi_id) {
      return (
        <Pressable
          disabled={busy}
          onPress={() => hoiHuyLoiMoi(item.loi_moi_id!)}
          className="min-w-[106px] flex-row items-center justify-center gap-1 rounded-lg border border-border bg-secondary px-3 py-1"
        >
          <Text className="text-[11px] font-semibold text-secondary-foreground">
            Đã gửi lời mời
          </Text>
        </Pressable>
      );
    }

    if (item.trang_thai_ket_ban === 'nhan_loi_moi' && item.loi_moi_id) {
      return (
        <Pressable
          disabled={busy}
          onPress={() => actions.chapNhanLoiMoi.mutate(item.loi_moi_id!)}
          className="min-w-[106px] flex-row items-center justify-center gap-1 rounded-lg bg-primary px-3 py-1"
        >
          <Text className="text-[11px] font-semibold text-primary-foreground">Chấp nhận</Text>
        </Pressable>
      );
    }

    return (
      <Pressable
        disabled={busy}
        onPress={() => actions.guiLoiMoi.mutate(item.tai_khoan_id)}
        className="min-w-[106px] flex-row items-center justify-center gap-1 rounded-lg border border-border bg-card px-3 py-1"
      >
        <Ionicons name="person-add-outline" size={13} color={colors.text} />
        <Text className="text-[11px] font-semibold text-foreground">Kết bạn</Text>
      </Pressable>
    );
  };

  return (
    <View className="flex-row items-start gap-3 py-2.5">
      <Pressable onPress={() => onPressHoSo?.(item.tai_khoan_id)}>
        <UserAvatar
          fileId={item.anh_dai_dien_tep_tin_id}
          ten={item.ten_hien_thi}
          sizeClassName="h-12 w-12"
        />
      </Pressable>

      <View className="flex-1 gap-1.5">
        <View className="flex-row items-start justify-between gap-2">
          <Pressable className="flex-1 gap-0.5" onPress={() => onPressHoSo?.(item.tai_khoan_id)}>
            <View className="flex-row items-center gap-2">
              <Text className="shrink text-sm font-bold text-foreground" numberOfLines={1}>
                {item.ten_hien_thi}
              </Text>
              <View
                className={`rounded-full px-2 py-0.5 ${laPt ? 'bg-primary' : 'bg-primary/15'}`}
              >
                <Text
                  className={`text-[11px] font-bold ${
                    laPt ? 'text-primary-foreground' : 'text-primary'
                  }`}
                >
                  {laPt ? 'PT' : 'Học viên'}
                </Text>
              </View>
            </View>
            {item.ten_nguoi_dung ? (
              <Text className="text-xs text-muted-foreground" numberOfLines={1}>
                @{item.ten_nguoi_dung}
              </Text>
            ) : null}
          </Pressable>

          {!isSelf ? (
            <Pressable
              hitSlop={8}
              accessibilityLabel="Tùy chọn kết nối"
              onPress={() => setMoMenu(true)}
              className="h-7 w-7 items-center justify-center rounded-full"
            >
              <Ionicons name="ellipsis-horizontal" size={18} color={colors.muted} />
            </Pressable>
          ) : null}
        </View>

        {!isSelf ? (
          <View className="flex-row items-center gap-2">
            {renderNutTrai()}
            <Pressable
              onPress={() =>
                moMan(router, {
                  pathname: '/chat',
                  params: { nguoiNhanId: item.tai_khoan_id },
                } as unknown as Href)
              }
              className="min-w-[100px] flex-row items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 py-1"
            >
              <Ionicons name="chatbubble-outline" size={13} color={colors.text} />
              <Text className="text-[11px] font-semibold text-foreground">Nhắn tin</Text>
            </Pressable>
          </View>
        ) : null}
      </View>

      {/* Menu thao tác 3 chấm */}
      <Modal
        visible={moMenu}
        transparent
        animationType="fade"
        onRequestClose={() => setMoMenu(false)}
      >
        <Pressable onPress={() => setMoMenu(false)} className="flex-1 justify-end bg-black/40">
          <Pressable className="gap-2 rounded-t-3xl bg-background px-5 pb-8 pt-5">
            <Text className="pb-1 text-base font-bold text-foreground" numberOfLines={1}>
              {item.ten_hien_thi}
            </Text>
            <Pressable
              onPress={() => {
                setMoMenu(false);
                onPressHoSo?.(item.tai_khoan_id);
              }}
              className="flex-row items-center gap-2.5 rounded-xl border border-border bg-card p-3.5"
            >
              <Ionicons name="person-outline" size={18} color={colors.text} />
              <Text className="text-sm font-semibold text-foreground">Xem hồ sơ</Text>
            </Pressable>
            {tab === 'ban-be' && item.trang_thai_ket_ban === 'ban_be' ? (
              <Pressable
                onPress={() => {
                  setMoMenu(false);
                  setMoXacNhanHuyKetBan(true);
                }}
                className="flex-row items-center gap-2.5 rounded-xl border border-border bg-card p-3.5"
              >
                <Ionicons name="person-remove-outline" size={18} color={colors.text} />
                <Text className="text-sm font-semibold text-foreground">Hủy kết bạn</Text>
              </Pressable>
            ) : null}
            {tab === 'dang-theo-doi' && item.dang_theo_doi ? (
              <Pressable
                onPress={() => {
                  setMoMenu(false);
                  setMoXacNhanBoTheoDoi(true);
                }}
                className="flex-row items-center gap-2.5 rounded-xl border border-border bg-card p-3.5"
              >
                <Ionicons name="close-circle-outline" size={18} color={colors.text} />
                <Text className="text-sm font-semibold text-foreground">Hủy theo dõi</Text>
              </Pressable>
            ) : null}
            <Pressable
              onPress={() => {
                setMoMenu(false);
                setMoXacNhanChan(true);
              }}
              className="flex-row items-center gap-2.5 rounded-xl border border-destructive/40 bg-card p-3.5"
            >
              <Ionicons name="ban-outline" size={18} color={colors.error} />
              <Text className="text-sm font-semibold text-destructive">Chặn tài khoản</Text>
            </Pressable>
            <Pressable
              onPress={() => setMoMenu(false)}
              className="mt-1 items-center rounded-xl border border-border bg-background py-3"
            >
              <Text className="text-sm font-semibold text-muted-foreground">Hủy</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Xác nhận hủy kết bạn */}
      <Modal
        visible={moXacNhanHuyKetBan}
        transparent
        animationType="fade"
        onRequestClose={() => setMoXacNhanHuyKetBan(false)}
      >
        <Pressable
          onPress={() => setMoXacNhanHuyKetBan(false)}
          className="flex-1 items-center justify-center bg-black/45 px-6"
        >
          <Pressable className="w-full max-w-sm gap-3 rounded-2xl border border-border bg-card p-5">
            <Text className="text-base font-bold text-card-foreground">Hủy kết bạn</Text>
            <Text className="text-sm leading-5 text-muted-foreground">
              Bạn muốn hủy kết bạn với {item.ten_hien_thi}? Trạng thái theo dõi hiện tại vẫn được
              giữ nguyên.
            </Text>
            <View className="mt-1 flex-row gap-2.5">
              <Pressable
                onPress={() => setMoXacNhanHuyKetBan(false)}
                className="flex-1 items-center rounded-xl border border-border bg-background py-2.5"
              >
                <Text className="text-sm font-semibold text-foreground">Hủy</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setMoXacNhanHuyKetBan(false);
                  actions.huyKetBan.mutate(item.tai_khoan_id);
                }}
                className="flex-1 items-center rounded-xl bg-destructive py-2.5"
              >
                <Text className="text-sm font-semibold text-destructive-foreground">
                  Hủy kết bạn
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Xác nhận hủy theo dõi */}
      <Modal
        visible={moXacNhanBoTheoDoi}
        transparent
        animationType="fade"
        onRequestClose={() => setMoXacNhanBoTheoDoi(false)}
      >
        <Pressable
          onPress={() => setMoXacNhanBoTheoDoi(false)}
          className="flex-1 items-center justify-center bg-black/45 px-6"
        >
          <Pressable className="w-full max-w-sm gap-3 rounded-2xl border border-border bg-card p-5">
            <Text className="text-base font-bold text-card-foreground">Hủy theo dõi</Text>
            <Text className="text-sm leading-5 text-muted-foreground">
              Bạn có chắc chắn muốn hủy theo dõi {item.ten_hien_thi} không?
            </Text>
            <View className="mt-1 flex-row gap-2.5">
              <Pressable
                onPress={() => setMoXacNhanBoTheoDoi(false)}
                className="flex-1 items-center rounded-xl border border-border bg-background py-2.5"
              >
                <Text className="text-sm font-semibold text-foreground">Đóng</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setMoXacNhanBoTheoDoi(false);
                  actions.boTheoDoi.mutate(item.tai_khoan_id);
                }}
                className="flex-1 items-center rounded-xl bg-destructive py-2.5"
              >
                <Text className="text-sm font-semibold text-destructive-foreground">
                  Hủy theo dõi
                </Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>

      {/* Xác nhận chặn */}
      <Modal
        visible={moXacNhanChan}
        transparent
        animationType="fade"
        onRequestClose={() => setMoXacNhanChan(false)}
      >
        <Pressable
          onPress={() => setMoXacNhanChan(false)}
          className="flex-1 items-center justify-center bg-black/45 px-6"
        >
          <Pressable className="w-full max-w-sm gap-3 rounded-2xl border border-border bg-card p-5">
            <Text className="text-base font-bold text-card-foreground">Xác nhận chặn</Text>
            <Text className="text-sm leading-5 text-muted-foreground">
              Chặn {item.ten_hien_thi} sẽ hủy kết bạn, xóa theo dõi hai chiều và chấm dứt các lộ
              trình đang chạy giữa hai bên.
            </Text>
            <View className="mt-1 flex-row gap-2.5">
              <Pressable
                onPress={() => setMoXacNhanChan(false)}
                className="flex-1 items-center rounded-xl border border-border bg-background py-2.5"
              >
                <Text className="text-sm font-semibold text-foreground">Hủy</Text>
              </Pressable>
              <Pressable
                onPress={() => {
                  setMoXacNhanChan(false);
                  actions.chanTaiKhoan.mutate(item.tai_khoan_id);
                }}
                className="flex-1 items-center rounded-xl bg-destructive py-2.5"
              >
                <Text className="text-sm font-semibold text-destructive-foreground">Chặn</Text>
              </Pressable>
            </View>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}
