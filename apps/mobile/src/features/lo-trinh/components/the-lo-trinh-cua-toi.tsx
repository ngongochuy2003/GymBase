import type { ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import Svg, { Defs, LinearGradient, Rect, Stop } from 'react-native-svg';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { moMan } from '@/shared/navigation';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';
import type { TheCuaToi } from '../types';
import { ngayNganGon } from '../utils/ngay';
import { AnhDaiDien, AnhVuong } from './anh-nguoi';
import { NhanTrangThai, NhanTuTao, ThanhTienDo } from './thanh-phan-nho';

/** Lớp tối dần xuống đáy ảnh bìa để tên lộ trình (chữ trắng) không chìm vào ảnh sáng. */
function LopToiDay() {
  return (
    <View pointerEvents="none" className="absolute inset-x-0 bottom-0 h-28">
      <Svg width="100%" height="100%">
        <Defs>
          <LinearGradient id="toi-day-the" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor="black" stopOpacity="0" />
            <Stop offset="1" stopColor="black" stopOpacity="0.7" />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" fill="url(#toi-day-the)" />
      </Svg>
    </View>
  );
}

/** Ảnh bìa phủ hết đầu thẻ, tên lộ trình nằm trên ảnh (chữ trắng, lớp tối ở đáy). `children` đặt chồng lên ảnh (mũi tên). */
export function AnhBiaCoTen({
  uri,
  ten,
  children,
}: {
  uri?: string;
  ten: string;
  children?: ReactNode;
}) {
  return (
    <View className="h-44 w-full">
      <AnhVuong uri={uri} ten={ten} className="size-full" chuClassName="pb-16" />
      <LopToiDay />
      <View className="absolute inset-x-0 bottom-0 flex-row items-end gap-2 px-4 pb-3">
        <Text
          accessibilityRole="header"
          className="flex-1 text-xl font-bold leading-7 text-white"
          numberOfLines={2}
        >
          {ten}
        </Text>
      </View>
      {children}
    </View>
  );
}

/**
 * Thẻ lộ trình của học viên: ảnh bìa phủ hết đầu thẻ, tên nằm trên ảnh (có lớp tối ở đáy), bên dưới là PT, thời gian, tuần
 * hiện tại và thanh tiến độ. Dùng ở sub-tab "Lộ trình của tôi" (HV-01, bấm mở chi tiết, có mũi tên) và đầu màn chi tiết
 * lộ trình (HV-02, `chiXem`: không bấm, không mũi tên).
 */
export function TheLoTrinhCuaToi({
  loTrinh,
  chiXem = false,
}: {
  loTrinh: TheCuaToi;
  chiXem?: boolean;
}) {
  const { colors } = useTheme();
  const router = useRouter();
  const dangChay = loTrinh.trangThai === 'dang_hoat_dong';
  return (
    <Pressable
      accessibilityRole={chiXem ? undefined : 'button'}
      accessibilityLabel={loTrinh.ten}
      disabled={chiXem}
      onPress={() => moMan(router, { pathname: '/chi-tiet-lo-trinh', params: { id: loTrinh.id } })}
      className={cn(
        'overflow-hidden rounded-3xl border border-border bg-card',
        !chiXem && 'active:opacity-90',
      )}
    >
      <AnhBiaCoTen uri={loTrinh.anhBia} ten={loTrinh.ten}>
        {chiXem ? null : (
          <View className="absolute right-3 top-1/2 -mt-5 size-10 items-center justify-center rounded-full bg-black/35">
            <Icon name="chevron-right" size={24} color="white" />
          </View>
        )}
      </AnhBiaCoTen>

      <View className="gap-3 p-4">
        <View className="gap-1.5">
          {loTrinh.pt ? (
            <View className="flex-row items-center gap-1.5">
              <AnhDaiDien uri={loTrinh.pt.anh} ten={loTrinh.pt.ten} className="size-5" />
              <Text className="flex-1 text-sm text-foreground" numberOfLines={1}>
                PT {loTrinh.pt.ten}
              </Text>
            </View>
          ) : null}
          <View className="flex-row items-center gap-1.5">
            <Icon name="calendar" size={16} color={colors.muted} />
            <Text className="flex-1 text-sm text-muted-foreground" numberOfLines={1}>
              {ngayNganGon(loTrinh.ngayBatDau)} – {ngayNganGon(loTrinh.ngayKetThuc)} (
              {loTrinh.tongTuan} tuần)
            </Text>
          </View>
          {loTrinh.tuTao ? (
            <View className="self-start">
              <NhanTuTao />
            </View>
          ) : null}
        </View>

        {dangChay ? null : (
          <View className="gap-1">
            <View className="self-start">
              <NhanTrangThai trangThai={loTrinh.trangThai} />
            </View>
            {loTrinh.lyDoDong ? (
              // TODO(ROUTE): dòng lý do đóng ở thẻ "Đã kết thúc" chưa có trong bản thiết kế HV-01.
              <Text className="text-xs text-muted-foreground" numberOfLines={2}>
                Lý do đóng: {loTrinh.lyDoDong}
              </Text>
            ) : null}
          </View>
        )}

        <View className="gap-1.5">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-foreground">
              {dangChay ? `Tuần ${loTrinh.tuanHienTai}/${loTrinh.tongTuan}` : ' '}
            </Text>
            <Text className="text-sm font-bold text-foreground">
              {`Thời gian đã qua: ${loTrinh.tienDo}%`}
            </Text>
          </View>
          <ThanhTienDo phanTram={loTrinh.tienDo} className="flex-none" />
        </View>
      </View>
    </Pressable>
  );
}
