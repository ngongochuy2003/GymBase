import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { Icon } from '@/shared/icons';
import { useQuyenCuocGoi, type MucQuyen } from '@/shared/quyen/quyen-cuoc-goi';
import { useTheme } from '@/shared/theme/theme';
import { NhomMuc } from './nhom-muc';

const NHAN_TRANG_THAI: Record<MucQuyen['trangThai'], string> = {
  da_bat: 'Đã bật',
  chua_bat: 'Chưa bật',
  khong_ro: 'Mở cài đặt để kiểm tra',
};

function DongQuyen({ muc, sauKhiMo }: { muc: MucQuyen; sauKhiMo(): void }) {
  const { colors } = useTheme();
  const daBat = muc.trangThai === 'da_bat';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${muc.nhan}, ${NHAN_TRANG_THAI[muc.trangThai]}`}
      accessibilityState={{ disabled: daBat }}
      disabled={daBat}
      onPress={() =>
        void muc
          .mo()
          .catch(() => undefined)
          .then(sauKhiMo)
      }
      className="min-h-[52px] flex-row items-center gap-3 px-4 py-3"
    >
      <Icon name={muc.icon} size={22} color={colors.primary} />
      <View className="flex-1 gap-0.5">
        <Text className="text-base text-foreground">{muc.nhan}</Text>
        <Text className="text-sm text-muted-foreground">{muc.moTa}</Text>
      </View>
      {daBat ? (
        <Icon name="check-circle" size={22} color={colors.primary} />
      ) : muc.trangThai === 'chua_bat' ? (
        <Text className="text-base font-semibold text-primary">Bật</Text>
      ) : (
        <Icon name="external" size={18} color={colors.muted} />
      )}
    </Pressable>
  );
}

/** Các quyền để nhận cuộc gọi: mục đọc được thì hiện đã bật hay chưa, mục riêng của hãng thì chỉ mở đúng trang cài đặt. */
export function DanhSachQuyen() {
  const { colors } = useTheme();
  const { muc, docLai } = useQuyenCuocGoi();
  if (!muc) return <ActivityIndicator accessibilityLabel="Đang đọc quyền" color={colors.primary} />;

  const docDuoc = muc.filter((m) => m.trangThai !== 'khong_ro');
  const cuaHang = muc.filter((m) => m.trangThai === 'khong_ro');
  const ve = (m: MucQuyen) => <DongQuyen key={m.ma} muc={m} sauKhiMo={() => void docLai()} />;
  return (
    <>
      <Text className="text-sm text-muted-foreground">
        Bật các mục dưới đây để cuộc gọi đến hiện đủ màn hình, kể cả khi bạn khóa máy hoặc đang dùng ứng dụng khác.
      </Text>
      <NhomMuc tieuDe="Quyền của GymBase">{docDuoc.map(ve)}</NhomMuc>
      {cuaHang.length > 0 ? (
        <View className="gap-2">
          <NhomMuc tieuDe="Máy của bạn cần bật thêm">{cuaHang.map(ve)}</NhomMuc>
          <Text className="px-1 text-sm text-muted-foreground">
            GymBase không xem được các mục này đã bật chưa. Tên mục có thể hơi khác tùy máy.
          </Text>
        </View>
      ) : null}
    </>
  );
}
