import { useEffect } from 'react';
import { Keyboard, Modal, Platform, View } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/font-text';
import { nhanTrangThaiMan } from '../logic/hien-thi';
import { layBoDieuKhienCuocGoi, useCuocGoi } from '../runtime';
import { AvatarCuocGoi } from './avatar-cuoc-goi';
import { NutTron } from './nut-tron';

/**
 * Màn gọi đến khi app đang mở trên Android. Thông báo cuộc gọi của hệ thống không chắc hiện ra: nhiều hãng (OPPO, realme,
 * Xiaomi...) tắt sẵn biểu ngữ của app mới cài, chỉ để lại một biểu tượng nhỏ. Là Modal để nổi trên cả các bảng đang mở.
 * iOS luôn có màn CallKit nên không cần.
 */
export function ManGoiDen() {
  const trangThai = useCuocGoi();
  const bo = layBoDieuKhienCuocGoi();
  const dangDen = Platform.OS === 'android' && trangThai.pha === 'do_chuong_den';

  useEffect(() => {
    if (dangDen) Keyboard.dismiss();
  }, [dangDen]);

  if (!dangDen) return null;
  const ten = trangThai.tenDoiPhuong?.trim();
  return (
    // Back không từ chối cuộc gọi: chỉ hai nút bên dưới mới trả lời người gọi.
    <Modal visible statusBarTranslucent navigationBarTranslucent animationType="fade" onRequestClose={() => undefined}>
      <SafeAreaProvider>
        <SafeAreaView className="flex-1 justify-between bg-background">
          <View className="items-center gap-2 px-6 pt-10">
            <AvatarCuocGoi ten={ten} />
            <Text className="text-xl font-bold text-foreground" numberOfLines={1}>
              {ten || 'Không rõ người gọi'}
            </Text>
            <Text className="text-sm text-muted-foreground" accessibilityLiveRegion="assertive">
              {nhanTrangThaiMan(trangThai)}
            </Text>
            <Text className="text-xs text-muted-foreground">
              {trangThai.loai === 'video' ? 'Gọi video' : 'Gọi thoại'}
            </Text>
          </View>
          <View className="flex-row items-start justify-around px-6 pb-10">
            <View className="items-center gap-2">
              <NutTron icon="close" nhan="Từ chối" sacThai="nguyHiem" onPress={() => void bo.tuChoi()} />
              <Text className="text-sm text-foreground">Từ chối</Text>
            </View>
            <View className="items-center gap-2">
              <NutTron
                icon={trangThai.loai === 'video' ? 'videocam' : 'call'}
                nhan="Nghe"
                sacThai="chinh"
                onPress={() => void bo.nghe()}
              />
              <Text className="text-sm text-foreground">Nghe</Text>
            </View>
          </View>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
