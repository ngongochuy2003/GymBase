import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import type { BuoiLichTapDto } from '../../api/lo-trinh-api';
import type { TrangThaiBuoi } from '../../utils/lich-thang';
import { AnhDaiDien } from '../anh-nguoi';

const CHU_TRANG_THAI: Record<TrangThaiBuoi, string> = {
  da_qua: 'Đã qua',
  dang_dien_ra: 'Đang diễn ra',
  sap_toi: 'Sắp tới',
  da_dong: 'Đã đóng',
};

/** Lộ trình nhóm hiện tên lộ trình kèm số học viên (kể cả khi chỉ còn một người); lộ trình đơn hiện tên học viên. */
function nguoiCuaBuoi(buoi: BuoiLichTapDto) {
  const [dau] = buoi.hoc_vien;
  if (buoi.loai_lo_trinh === 'don' && buoi.hoc_vien.length === 1 && dau) {
    return { ten: dau.ten_hien_thi, phu: buoi.ten_buoi, anh: dau.anh_dai_dien_url ?? undefined };
  }
  const nguoi = buoi.hoc_vien.length > 0 ? `${buoi.hoc_vien.length} học viên` : 'Chưa có học viên';
  return { ten: buoi.ten_lo_trinh, phu: `${buoi.ten_buoi} · ${nguoi}`, anh: undefined };
}

/** Các buổi của một ngày, theo thứ tự đã xếp sẵn; lộ trình đã đóng thì mờ đi. */
export function DanhSachBuoi({
  buoi,
  trangThai,
  onMoChiTiet,
}: {
  buoi: readonly BuoiLichTapDto[];
  trangThai(b: BuoiLichTapDto): TrangThaiBuoi;
  /** Chạm một buổi để xem chi tiết. */
  onMoChiTiet(buoi: readonly BuoiLichTapDto[]): void;
}) {
  return (
    <View>
      {buoi.map((b) => {
        const { ten, phu, anh } = nguoiCuaBuoi(b);
        const tt = trangThai(b);
        const daDong =
          b.trang_thai_lo_trinh === 'hoan_thanh' || b.trang_thai_lo_trinh === 'that_bai';
        return (
          <Pressable
            key={b.dong_id}
            accessibilityRole="button"
            onPress={() => onMoChiTiet([b])}
            accessibilityLabel={`Buổi ${b.gio_bat_dau} – ${b.gio_ket_thuc}, ${ten}`}
            className={cn(
              'flex-row items-center gap-3 rounded-xl px-3 py-3',
              tt === 'dang_dien_ra' && 'bg-secondary',
              daDong && 'opacity-60',
            )}
          >
            <View className="w-20">
              <Text className="text-sm text-foreground">{b.gio_bat_dau} –</Text>
              <Text className="text-sm text-foreground">{b.gio_ket_thuc}</Text>
            </View>
            <AnhDaiDien uri={anh} ten={ten} className="h-11 w-11" />
            <View className="flex-1">
              <Text className="text-base font-semibold text-foreground">{ten}</Text>
              <Text variant="muted" className="text-sm">
                {phu}
              </Text>
            </View>
            <Text
              className={cn(
                'text-sm',
                tt === 'sap_toi' || tt === 'dang_dien_ra'
                  ? 'text-primary'
                  : 'text-muted-foreground',
              )}
            >
              {CHU_TRANG_THAI[tt]}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}
