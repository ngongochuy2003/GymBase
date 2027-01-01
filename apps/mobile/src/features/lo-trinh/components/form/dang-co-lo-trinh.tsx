import { View } from 'react-native';
import { useRouter } from 'expo-router';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useNhanTin } from '../../hooks/use-nhan-tin';
import type { TheCuaToi } from '../../types';

/** Thay form tạo khi người chỉ tự tạo được cho mình đang có lộ trình chưa kết thúc: nói lý do và lối sang lộ trình đó. */
export function DangCoLoTrinh({ loTrinh }: { loTrinh: TheCuaToi }) {
  const router = useRouter();
  const nhanTin = useNhanTin();
  return (
    <View className="items-center gap-4 px-6 py-8">
      <Text accessibilityRole="alert" className="text-center text-base text-foreground">
        {`Bạn đang có lộ trình “${loTrinh.ten}” chưa kết thúc.`}
      </Text>
      <Text className="text-center text-sm text-muted-foreground">
        {loTrinh.tuTao
          ? 'Mỗi người chỉ tham gia một lộ trình tại một thời điểm. Hãy kết thúc lộ trình này trước khi tạo lộ trình mới cho mình.'
          : 'Mỗi người chỉ tham gia một lộ trình tại một thời điểm. Lộ trình này do PT quản lý nên chỉ PT kết thúc được, hãy nhắn PT nếu bạn muốn dừng sớm.'}
      </Text>
      <Button
        shape="pill"
        accessibilityLabel="Xem lộ trình đang có"
        onPress={() =>
          // Lộ trình tự tạo đóng được ở màn quản lý.
          router.replace({
            pathname: loTrinh.tuTao ? '/chi-tiet-hoc-vien' : '/chi-tiet-lo-trinh',
            params: { id: loTrinh.id },
          })
        }
      >
        <Text>Xem lộ trình đang có</Text>
      </Button>
      {loTrinh.tuTao ? null : (
        <Button
          variant="outline"
          shape="pill"
          accessibilityLabel="Nhắn PT"
          onPress={() => void nhanTin.voiPt(loTrinh.id)}
        >
          <Text>Nhắn PT</Text>
        </Button>
      )}
    </View>
  );
}
