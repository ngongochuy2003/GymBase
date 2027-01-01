import { useState, type ComponentProps, type PropsWithChildren } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Animated, Modal, Pressable, View } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { taoCuChiAnh } from '@/shared/ui-kit/cu-chi-anh';
import { RemoteImage } from '@/shared/ui-kit/remote-image';

const DAY_KHUNG = { width: '100%', height: '100%' } as const;

function NutTron({
  icon,
  nhan,
  onPress,
}: {
  icon: ComponentProps<typeof Ionicons>['name'];
  nhan: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nhan}
      hitSlop={8}
      onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-full bg-black/60"
    >
      <Ionicons name={icon} size={24} color="white" />
    </Pressable>
  );
}

/** Khung xem tệp toàn màn hình nền đen, có nút đóng. */
export function KhungXemTep({
  visible,
  onDong,
  nhanDong,
  children,
}: PropsWithChildren<{ visible: boolean; onDong: () => void; nhanDong: string }>) {
  return (
    <Modal visible={visible} transparent statusBarTranslucent animationType="fade" onRequestClose={onDong}>
      <StatusBar style="light" />
      <View className="flex-1 justify-center bg-black">
        {children}
        <NutDong nhan={nhanDong} onPress={onDong} />
      </View>
    </Modal>
  );
}

function NutDong({ nhan, onPress }: { nhan: string; onPress: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View className="absolute right-4" style={{ top: insets.top + 8 }}>
      <NutTron icon="close" nhan={nhan} onPress={onPress} />
    </View>
  );
}

/** Ảnh toàn màn hình: chụm hoặc chạm đúp để phóng, kéo để xem phần khác. */
export function XemAnh({
  visible,
  onDong,
  uri,
  fileId,
}: {
  visible: boolean;
  onDong: () => void;
  uri?: string;
  fileId?: string;
}) {
  return (
    <KhungXemTep visible={visible} onDong={onDong} nhanDong="Đóng ảnh">
      <AnhPhongDuoc uri={uri} fileId={fileId} />
    </KhungXemTep>
  );
}

function AnhPhongDuoc({ uri, fileId }: { uri?: string; fileId?: string }) {
  const insets = useSafeAreaInsets();
  const [cuChi] = useState(() => taoCuChiAnh());
  return (
    <View className="flex-1 overflow-hidden">
      <View
        className="flex-1"
        testID="vung-phong-anh"
        onLayout={(e) => cuChi.datKhung(e.nativeEvent.layout.width, e.nativeEvent.layout.height)}
        {...cuChi.bamGiu}
      >
        <Animated.View testID="anh-phong-to" style={[DAY_KHUNG, cuChi.kieu]}>
          <RemoteImage
            uri={uri}
            media={fileId ? { fileId } : undefined}
            resizeMode="contain"
            className="rounded-none bg-transparent dark:bg-transparent"
            style={DAY_KHUNG}
          />
        </Animated.View>
      </View>
      <View className="absolute right-4 flex-row gap-3" style={{ bottom: insets.bottom + 16 }}>
        <NutTron icon="remove" nhan="Thu nhỏ ảnh" onPress={() => cuChi.doiNac(-1)} />
        <NutTron icon="add" nhan="Phóng to ảnh" onPress={() => cuChi.doiNac(1)} />
      </View>
    </View>
  );
}
