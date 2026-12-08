import { Modal, Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { FlatList } from '@/components/ui/scroll';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';
import { useLoTrinhQuanLy } from '../../hooks/use-lo-trinh-quan-ly';
import { useNhapTuLoTrinh, type NoiDungNhap } from '../../hooks/use-nhap-tu-lo-trinh';
import type { LoTrinhQuanLy, TrangThaiLoTrinh } from '../../types';
import { cauLoi } from '../../utils/loi-gui';

const TRANG_THAI: Record<TrangThaiLoTrinh, { icon: string; nhan: string }> = {
  dang_hoat_dong: { icon: 'radio-on', nhan: 'Đang hoạt động' },
  hoan_thanh: { icon: 'check-circle-outline', nhan: 'Đã hoàn thành' },
  that_bai: { icon: 'close-circle', nhan: 'Thất bại' },
};

/** Một lộ trình để chọn: dòng 1 là trạng thái và tên, dòng 2 là thời lượng và học viên (dài thì cắt bằng "…"). */
function DongLoTrinh({
  loTrinh,
  tat,
  onChon,
}: {
  loTrinh: LoTrinhQuanLy;
  tat: boolean;
  onChon(): void;
}) {
  const { colors } = useTheme();
  const trangThai = TRANG_THAI[loTrinh.trangThai];
  const mau = {
    dang_hoat_dong: colors.primary,
    hoan_thanh: colors.primary,
    that_bai: colors.error,
  }[loTrinh.trangThai];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`Nhập từ ${loTrinh.ten}`}
      accessibilityHint={trangThai.nhan}
      accessibilityState={{ disabled: tat }}
      disabled={tat}
      onPress={onChon}
      className={cn(
        'gap-1 rounded-2xl border border-border bg-card px-4 py-3 active:opacity-75',
        tat && 'opacity-50',
      )}
    >
      <View className="flex-row items-center gap-2">
        <Icon name={trangThai.icon} size={20} color={mau} />
        <Text className="flex-1 text-base font-bold text-foreground" numberOfLines={1}>
          {loTrinh.ten}
        </Text>
      </View>
      <Text className="text-sm text-muted-foreground" numberOfLines={1}>
        {`${loTrinh.tongTuan} tuần · ${loTrinh.nguoiThamGia.map((n) => n.ten).join(', ')}`}
      </Text>
    </Pressable>
  );
}

// TODO(ROUTE): bảng "Nhập từ lộ trình khác" chưa có thiết kế, bố cục đang tự dựng.
/** Bảng chọn một lộ trình mình quản lý (mọi trạng thái) để lấy nội dung cho lộ trình đang tạo. */
export function NhapTuLoTrinh({
  onDong,
  onNhap,
}: {
  onDong(): void;
  onNhap(noiDung: NoiDungNhap): void;
}) {
  const ds = useLoTrinhQuanLy(null, null);
  const nhap = useNhapTuLoTrinh();

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onDong}>
      <View className="flex-1 justify-end bg-black/40">
        <Pressable accessibilityLabel="Đóng" onPress={onDong} className="flex-1" />
        <View
          accessibilityViewIsModal
          className="max-h-[80%] w-full max-w-[680px] gap-3 self-center rounded-t-3xl bg-background px-4 pb-8 pt-5"
        >
          <View className="gap-1">
            <Text accessibilityRole="header" className="text-xl font-bold">
              Nhập từ lộ trình khác
            </Text>
            <Text className="text-sm leading-5 text-muted-foreground">
              Chọn một lộ trình bạn quản lý để chép tên, mục tiêu, thời gian, ảnh bìa, bữa ăn, lịch
              tập, theo dõi định kỳ và ghi chú sang lộ trình đang tạo. Học viên và ngày bắt đầu bạn
              đã chọn giữ nguyên, lộ trình gốc không thay đổi.
            </Text>
          </View>
          {nhap.isPending ? (
            <Text className="text-sm text-muted-foreground">Đang nhập…</Text>
          ) : nhap.error ? (
            <Text accessibilityRole="alert" className="text-sm text-destructive">
              {cauLoi(nhap.error, 'Không nhập được lộ trình. Vui lòng thử lại.')}
            </Text>
          ) : null}
          <FlatList
            data={ds.danhSach}
            keyExtractor={(l) => l.id}
            contentContainerClassName="gap-2"
            renderItem={({ item }) => (
              <DongLoTrinh
                loTrinh={item}
                tat={nhap.isPending}
                onChon={() => nhap.mutate(item.id, { onSuccess: onNhap })}
              />
            )}
            onEndReachedThreshold={0.4}
            onEndReached={() => {
              if (ds.conTrangSau && !ds.dangTaiThem) ds.taiThem();
            }}
            ListEmptyComponent={
              ds.dangTai ? (
                <Text className="py-4 text-center text-sm text-muted-foreground">Đang tải…</Text>
              ) : ds.loi ? (
                <View className="items-center gap-3 py-4">
                  <Text accessibilityRole="alert" className="text-sm text-destructive">
                    Không tải được danh sách lộ trình.
                  </Text>
                  <Button
                    variant="outline"
                    shape="pill"
                    accessibilityLabel="Thử lại"
                    onPress={ds.thuLai}
                  >
                    <Text>Thử lại</Text>
                  </Button>
                </View>
              ) : (
                <Text className="py-4 text-center text-sm text-muted-foreground">
                  Chưa có lộ trình nào.
                </Text>
              )
            }
            ListFooterComponent={
              ds.dangTaiThem ? (
                <Text className="py-2 text-center text-sm text-muted-foreground">Đang tải…</Text>
              ) : undefined
            }
          />
        </View>
      </View>
    </Modal>
  );
}
