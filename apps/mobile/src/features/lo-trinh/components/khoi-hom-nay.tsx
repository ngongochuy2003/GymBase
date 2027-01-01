import { useEffect } from 'react';
import { Pressable, View } from 'react-native';
import { useRouter } from 'expo-router';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { moMan } from '@/shared/navigation';
import { Icon } from '@/shared/icons';
import { systemReduceMotion } from '@/shared/motion';
import { useTheme } from '@/shared/theme/theme';
import type { LoaiNhiemVu, NhiemVuHomNay, TrangThaiNhiemVu } from '../types';
import { nhanNgayDayDu } from '../utils/ngay';
import { NhanDuyet } from './quan-ly/thanh-phan';

const ICON_NHIEM_VU: Record<LoaiNhiemVu, string> = {
  bua_an: 'meal',
  buoi_tap: 'dumbbell',
  can_nang: 'scale',
  anh_co_the: 'camera',
};

/**
 * Nút "Check-in ngay" / "Ghi ngay": một vòng sáng cùng màu nút nở ra rồi mờ dần, lặp chậm để kéo mắt tới việc cần làm mà
 * không giật. Bật "giảm chuyển động" của hệ thống thì chỉ còn nút tĩnh.
 */
function NutCheckInNgay({ nhan }: { nhan: string }) {
  const { colors } = useTheme();
  const nhip = useSharedValue(0);
  useEffect(() => {
    nhip.value = withRepeat(
      withTiming(1, {
        duration: 1600,
        easing: Easing.out(Easing.quad),
        reduceMotion: systemReduceMotion(),
      }),
      -1,
      false,
      undefined,
      systemReduceMotion(),
    );
  }, [nhip]);
  const vong = useAnimatedStyle(() => ({
    opacity: 0.45 * (1 - nhip.value),
    // Nút rộng nên chiều ngang nở ít hơn, để vòng sáng không vượt lề của dòng.
    transform: [{ scaleX: 1 + 0.12 * nhip.value }, { scaleY: 1 + 0.35 * nhip.value }],
  }));
  return (
    <View className="items-center justify-center">
      <Animated.View
        pointerEvents="none"
        style={[
          { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, borderRadius: 999 },
          { backgroundColor: colors.primary },
          vong,
        ]}
      />
      <View className="rounded-full bg-primary px-4 py-2">
        <Text className="text-sm font-bold text-primary-foreground">{nhan}</Text>
      </View>
    </View>
  );
}

function DauTrangThai({ trangThai }: { trangThai: TrangThaiNhiemVu }) {
  const { colors } = useTheme();
  if (trangThai === 'da_check') {
    return (
      <View className="h-8 w-8 items-center justify-center rounded-full bg-primary">
        <Icon name="check" size={18} color={colors.onPrimary} />
      </View>
    );
  }
  if (trangThai === 'khong_hoan_thanh') {
    return (
      <View className="h-8 w-8 items-center justify-center rounded-full bg-destructive">
        <Icon name="close" size={18} color={colors.onPrimary} />
      </View>
    );
  }
  return <View className="h-8 w-8 rounded-full border-2 border-border" />;
}

/** Khối "Nhiệm vụ hôm nay" dưới thẻ lộ trình đang thực hiện (HV-01). */
export function KhoiHomNay({
  loTrinhId,
  nhiemVu,
  homNay,
}: {
  loTrinhId: string;
  nhiemVu: NhiemVuHomNay[];
  homNay: Date;
}) {
  const { colors } = useTheme();
  const router = useRouter();

  /** Nhiệm vụ đang trong khung mở form (bữa ăn HV-04, buổi tập HV-06); đã gửi thì mở chi tiết (HV-05). */
  const moNhiemVu = (nv: NhiemVuHomNay) => {
    // Cân nặng và ảnh cơ thể ghi trực tiếp (N16): chưa ghi hay đã ghi đều mở cùng một màn, đã ghi thì điền sẵn để sửa.
    const duongDan = {
      bua_an: { form: '/check-in-bua-an', chiTiet: '/chi-tiet-check-in' },
      buoi_tap: { form: '/check-in-buoi-tap', chiTiet: '/chi-tiet-check-in-buoi-tap' },
      can_nang: { form: '/ghi-can-nang', chiTiet: '/ghi-can-nang' },
      anh_co_the: { form: '/ghi-anh-co-the', chiTiet: '/ghi-anh-co-the' },
    } as const;
    const params = { loTrinhId, nhiemVuId: nv.id };
    if (nv.checkInId && (nv.trangThai === 'da_check' || nv.trangThai === 'khong_hoan_thanh')) {
      moMan(router, { pathname: duongDan[nv.loai].chiTiet, params: { checkInId: nv.checkInId } });
    } else if (nv.trangThai === 'check_in_ngay') {
      moMan(router, { pathname: duongDan[nv.loai].form, params });
    } else if (nv.loai === 'bua_an' || nv.loai === 'buoi_tap') {
      // Chưa tới khung hoặc đã bỏ lỡ (N69): mở form để xem nội dung, không gửi được.
      moMan(router, {
        pathname: duongDan[nv.loai].form,
        params: { ...params, chiXem: nv.boLo ? 'bo_lo' : 'sap_toi' },
      });
    } else {
      moMan(router, { pathname: duongDan[nv.loai].chiTiet, params });
    }
  };

  // Cân nặng và ảnh cơ thể là theo dõi định kỳ (lặp theo tuần), không phải việc ăn tập của ngày: tách khối riêng,
  // không tính vào "x/y hoàn thành" của nhiệm vụ hôm nay.
  const laDinhKy = (nv: NhiemVuHomNay) => nv.loai === 'can_nang' || nv.loai === 'anh_co_the';
  const nhiemVuNgay = nhiemVu.filter((nv) => !laDinhKy(nv));
  const nhiemVuDinhKy = nhiemVu.filter(laDinhKy);

  const dongNhiemVu = (nv: NhiemVuHomNay, i: number, cac: readonly NhiemVuHomNay[]) => {
    const checkInNgay = nv.trangThai === 'check_in_ngay';
    return (
      <Pressable
        key={nv.id}
        accessibilityRole="button"
        accessibilityLabel={`${nv.tieuDe}${nv.moTa ? `, ${nv.moTa}` : ''}${nv.boLo ? ', Bỏ lỡ' : ''}${nv.canBoSung ? ', Cần bổ sung' : ''}`}
        onPress={() => moNhiemVu(nv)}
        className={cn(
          'flex-row items-center gap-3 px-3 py-3',
          checkInNgay
            ? 'rounded-2xl border border-primary bg-card'
            : i > 0 && 'border-t border-border',
          // Hai thẻ có viền đứng liền nhau thì tách ra.
          checkInNgay && cac[i - 1]?.trangThai === 'check_in_ngay' && 'mt-2',
        )}
      >
        <View className="h-12 w-12 items-center justify-center rounded-full bg-secondary">
          <Icon name={ICON_NHIEM_VU[nv.loai]} size={22} color={colors.text} />
        </View>
        <View className="flex-1">
          <Text className="text-base font-bold text-foreground">{nv.tieuDe}</Text>
          {nv.moTa ? (
            // Tên buổi tập hiện đủ như tab Kế hoạch; mô tả bữa ăn có thể rất dài nên gọn một dòng.
            <Text
              className="text-sm text-muted-foreground"
              numberOfLines={nv.loai === 'buoi_tap' ? undefined : 1}
            >
              {nv.moTa}
            </Text>
          ) : null}
        </View>
        {checkInNgay ? (
          <NutCheckInNgay
            nhan={nv.loai === 'bua_an' || nv.loai === 'buoi_tap' ? 'Check-in ngay' : 'Ghi ngay'}
          />
        ) : nv.canBoSung ? (
          <NhanDuyet trangThai="can_bo_sung" />
        ) : (
          <DauTrangThai trangThai={nv.trangThai} />
        )}
      </Pressable>
    );
  };

  const soXong = nhiemVuNgay.filter((nv) => nv.trangThai === 'da_check').length;
  return (
    <View className="gap-4">
      {nhiemVuNgay.length > 0 ? (
        <View className="gap-2">
          <View className="px-1">
            <Text className="text-xl font-bold text-foreground">Nhiệm vụ hôm nay</Text>
            <View className="mt-0.5 flex-row items-center justify-between">
              <Text className="text-sm text-muted-foreground">{nhanNgayDayDu(homNay)}</Text>
              <Text className="text-sm text-muted-foreground">
                {soXong}/{nhiemVuNgay.length} hoàn thành
              </Text>
            </View>
          </View>
          <View>{nhiemVuNgay.map(dongNhiemVu)}</View>
        </View>
      ) : null}
      {nhiemVuDinhKy.length > 0 ? (
        <View className="gap-2">
          <View className="px-1">
            <Text className="text-xl font-bold text-foreground">Theo dõi định kỳ</Text>
            <Text className="mt-0.5 text-sm text-muted-foreground">Cân nặng và ảnh cơ thể</Text>
          </View>
          <View>{nhiemVuDinhKy.map(dongNhiemVu)}</View>
        </View>
      ) : null}
    </View>
  );
}
