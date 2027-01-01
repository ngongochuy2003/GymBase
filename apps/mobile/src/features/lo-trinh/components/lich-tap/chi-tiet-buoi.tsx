import { Modal, Pressable, View } from 'react-native';
import { useColorScheme } from 'nativewind';
import { ScrollView } from '@/components/ui/scroll';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/shared/icons';
import { palette } from '@/shared/theme/palette';
import { cn } from '@/lib/utils';
import type { BuoiLichTapDto } from '../../api/lo-trinh-api';
import type { TrangThaiBuoi } from '../../utils/lich-thang';
import { nhanNgayCoThu } from '../../utils/ngay';

const CHU_TRANG_THAI: Record<TrangThaiBuoi, string> = {
  da_qua: 'Đã qua',
  dang_dien_ra: 'Đang diễn ra',
  sap_toi: 'Sắp tới',
  da_dong: 'Đã đóng',
};

/** Tên đầy đủ của buổi: học viên với lộ trình cá nhân, tên lộ trình với lộ trình nhóm. */
export function tenDayDuCuaBuoi(buoi: BuoiLichTapDto): string {
  const [dau] = buoi.hoc_vien;
  return buoi.loai_lo_trinh === 'don' && dau ? dau.ten_hien_thi : buoi.ten_lo_trinh;
}

/** Chỉ buổi từ ngày mai của lộ trình còn chạy mới xóa được. */
export function xoaDuoc(buoi: BuoiLichTapDto, homNay: string): boolean {
  return buoi.ngay > homNay && buoi.trang_thai_lo_trinh === 'dang_hoat_dong';
}

/**
 * Tờ phủ dưới màn chi tiết một hoặc vài buổi: tên đầy đủ, trạng thái, ngày, giờ đầu và cuối kèm thời lượng, tên buổi, nhóm cơ và
 * danh sách bài tập. Buổi xóa được thì có nút Dời và Xóa.
 */
export function ChiTietBuoi({
  buoi,
  homNay,
  trangThai,
  dangXoa = false,
  onXoa,
  onDoi,
  onDong,
}: {
  /** Các buổi cần xem; `null` thì đóng. */
  buoi: readonly BuoiLichTapDto[] | null;
  /** Hôm nay `yyyy-MM-dd` giờ Việt Nam, để biết buổi nào còn xóa được. */
  homNay: string;
  /** Trạng thái theo đồng hồ của một buổi (đã qua, đang diễn ra, sắp tới, đã đóng). */
  trangThai(buoi: BuoiLichTapDto): TrangThaiBuoi;
  dangXoa?: boolean;
  /** Người dùng bấm Xóa ở một buổi (chưa xác nhận). */
  onXoa?(buoi: BuoiLichTapDto): void;
  /** Người dùng bấm Dời ở một buổi (chọn ngày giờ mới ở bước sau). */
  onDoi?(buoi: BuoiLichTapDto): void;
  onDong(): void;
}) {
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];
  return (
    <Modal visible={buoi !== null} transparent animationType="slide" onRequestClose={onDong}>
      <Pressable
        accessibilityLabel="Đóng"
        onPress={onDong}
        className="flex-1 justify-end bg-black/45"
      >
        <Pressable
          accessibilityLabel="Chi tiết buổi tập"
          className="max-h-[75%] gap-3 rounded-t-3xl border border-border bg-card p-5"
        >
          <View className="flex-row items-center justify-between gap-2">
            <Text accessibilityRole="header" className="text-base font-bold text-card-foreground">
              {buoi && buoi.length > 1 ? `${buoi.length} buổi tập` : 'Buổi tập'}
            </Text>
            <Pressable hitSlop={8} accessibilityLabel="Đóng" onPress={onDong}>
              <Icon name="close" size={22} color={colors.text} />
            </Pressable>
          </View>
          <ScrollView contentContainerClassName="gap-4">
            {(buoi ?? []).map((b) => (
              <View key={b.dong_id} className="gap-1">
                <View className="flex-row items-center justify-between gap-2">
                  <Text className="flex-1 text-base font-semibold text-card-foreground">
                    {tenDayDuCuaBuoi(b)}
                  </Text>
                  <Text
                    className={cn(
                      'text-sm font-medium',
                      trangThai(b) === 'da_qua' || trangThai(b) === 'da_dong'
                        ? 'text-muted-foreground'
                        : 'text-primary',
                    )}
                  >
                    {CHU_TRANG_THAI[trangThai(b)]}
                  </Text>
                </View>
                <Text className="text-sm text-card-foreground">{nhanNgayCoThu(b.ngay)}</Text>
                <Text className="text-sm text-card-foreground">
                  {`${b.gio_bat_dau} – ${b.gio_ket_thuc} · ${b.thoi_luong_phut} phút`}
                </Text>
                <Text className="text-sm text-card-foreground">{b.ten_buoi}</Text>
                {b.nhom_co ? (
                  <Text variant="muted" className="text-sm">
                    {b.nhom_co}
                  </Text>
                ) : null}
                {b.bai_tap.length > 0 ? (
                  <View className="mt-1 gap-1 border-t border-border pt-2">
                    <Text className="text-sm font-semibold text-card-foreground">{`Bài tập (${b.bai_tap.length})`}</Text>
                    {b.bai_tap.map((bai, i) => (
                      <View key={`${i}-${bai.ten}`} className="flex-row justify-between gap-3">
                        <Text className="flex-1 text-sm text-card-foreground">{`${i + 1}. ${bai.ten}`}</Text>
                        <Text variant="muted" className="text-sm">
                          {bai.so_lan ? `${bai.so_set} set × ${bai.so_lan}` : `${bai.so_set} set`}
                        </Text>
                      </View>
                    ))}
                  </View>
                ) : null}
                {xoaDuoc(b, homNay) && (onDoi || onXoa) ? (
                  <View className="mt-1 flex-row gap-2">
                    {onDoi ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={dangXoa}
                        accessibilityLabel={`Dời buổi ${b.ten_buoi}`}
                        onPress={() => onDoi(b)}
                      >
                        <Text>Dời</Text>
                      </Button>
                    ) : null}
                    {onXoa ? (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={dangXoa}
                        accessibilityLabel={`Xóa buổi ${b.ten_buoi}`}
                        onPress={() => onXoa(b)}
                      >
                        <Text className="text-destructive">Xóa</Text>
                      </Button>
                    ) : null}
                  </View>
                ) : null}
              </View>
            ))}
          </ScrollView>
        </Pressable>
      </Pressable>
    </Modal>
  );
}
