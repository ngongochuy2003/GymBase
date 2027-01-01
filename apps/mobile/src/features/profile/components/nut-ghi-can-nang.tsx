import { useRouter } from 'expo-router';
import { Pressable } from 'react-native';
import { Text } from '@/components/ui/font-text';
import { useLoTrinhCuaToi, useNhiemVuNhieuNgay } from '@/features/lo-trinh';
import { moMan } from '@/shared/navigation';

/**
 * Lối vào màn ghi cân nặng. Màn đó ghi cho một nhiệm vụ của hôm nay trong lộ trình đang chạy, nên hôm nay không có
 * nhiệm vụ cân nặng thì nói rõ thay vì mở một màn trống.
 */
export function NutGhiCanNang() {
  const router = useRouter();
  const { dangChayIds, loi } = useLoTrinhCuaToi();
  const cacLoTrinh = useNhiemVuNhieuNgay(dangChayIds, 1);
  if (loi || !cacLoTrinh) return null;

  const canNang = cacLoTrinh.flatMap(({ loTrinhId, cacNgay }) =>
    (cacNgay[0]?.nhiem_vu ?? [])
      .filter((nv) => nv.loai === 'can_nang')
      .map((nv) => ({ loTrinhId, nhiemVuId: nv.id, chuaGhi: nv.trang_thai === 'trong_khung' })),
  );
  // Nhiều lộ trình cùng có thì ưu tiên nhiệm vụ chưa ghi.
  const chon = canNang.find((nv) => nv.chuaGhi) ?? canNang[0];
  if (!chon) {
    return (
      <Text className="mt-1 text-xs text-muted-foreground">
        Hôm nay bạn không có nhiệm vụ ghi cân nặng trong lộ trình nào. Bạn có thể cập nhật cân nặng
        ở màn Chỉnh sửa hồ sơ.
      </Text>
    );
  }
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() =>
        moMan(router, {
          pathname: '/ghi-can-nang',
          params: { loTrinhId: chon.loTrinhId, nhiemVuId: chon.nhiemVuId },
        })
      }
      className="mt-1 items-center rounded-xl bg-primary py-2.5"
    >
      <Text className="text-center text-xs font-semibold text-primary-foreground">
        Ghi chỉ số cân nặng mới
      </Text>
    </Pressable>
  );
}
