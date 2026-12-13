import { useEffect, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { useKeepAwake } from 'expo-keep-awake';
import { useColorScheme } from 'nativewind';
import { Pressable, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/font-text';
import { laNhomChat, useHoiThoai, useThanhVienNhom } from '@/features/tin-nhan';
import { palette } from '@/shared/theme/palette';
import { LuoiNguoiGoi } from '../components/luoi-nguoi-goi';
import { VideoCuocGoi } from '../components/video-cuoc-goi';
import { dinhDangDongHo, nhanTrangThaiMan } from '../logic/hien-thi';
import { layBoDieuKhienCuocGoi, useCuocGoi } from '../runtime';
import type { PhongLiveKit } from '../services/phong-livekit';

function NutTron({
  icon,
  nhan,
  onPress,
  dangBat = true,
  nguyHiem = false,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  nhan: string;
  onPress: () => void;
  /** Nút bật tắt: `false` là đang tắt (mic tắt, camera tắt) nên đổi sang nền đậm hơn. */
  dangBat?: boolean;
  nguyHiem?: boolean;
}) {
  const mau = palette[useColorScheme().colorScheme === 'dark' ? 'dark' : 'light'];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nhan}
      onPress={onPress}
      className={`h-16 w-16 items-center justify-center rounded-full ${
        nguyHiem ? 'bg-destructive' : dangBat ? 'bg-secondary' : 'bg-primary'
      }`}
    >
      <Ionicons
        name={icon}
        size={26}
        color={nguyHiem ? mau.onPrimary : dangBat ? mau.text : mau.onPrimary}
      />
    </Pressable>
  );
}

/**
 * Màn đang gọi (thoại và video): tên, trạng thái hoặc đồng hồ, bật tắt mic và camera, kết thúc. Màn gọi đến là của hệ điều hành
 * (CallKit, Core-Telecom); người dùng bấm nghe ở đó thì app mở vào màn này khi đã vào phòng.
 */
export function ManGoiScreen() {
  useKeepAwake();
  const trangThai = useCuocGoi();
  const bo = layBoDieuKhienCuocGoi();
  const [bayGio, datBayGio] = useState(() => Date.now());

  useEffect(() => {
    if (trangThai.pha !== 'dang_noi') return;
    const id = setInterval(() => datBayGio(Date.now()), 1000);
    return () => clearInterval(id);
  }, [trangThai.pha]);

  // Cuộc gọi nhóm: tên nhóm và tên từng người lấy từ hội thoại (cache của màn chat), hình là lưới nhiều người.
  const hoiThoai = useHoiThoai(trangThai.cuocTroChuyenId).data;
  const laNhom = laNhomChat(hoiThoai);
  const thanhVien = useThanhVienNhom(trangThai.cuocTroChuyenId, laNhom).data;
  const tenCuoc = (laNhom ? hoiThoai?.ten_nhom : undefined) ?? trangThai.tenDoiPhuong;

  const room = (bo.layPhong() as PhongLiveKit | undefined)?.room;
  const luoiNhom = laNhom && room && trangThai.pha === 'dang_noi';
  const coHinh = !laNhom && trangThai.loai === 'video' && room && trangThai.pha === 'dang_noi';
  const dongHo = dinhDangDongHo(bayGio - (trangThai.noiTuLuc ?? bayGio));
  const dangKetThuc = trangThai.pha === 'ket_thuc';

  return (
    <View className="flex-1 bg-background">
      {coHinh ? <VideoCuocGoi room={room} /> : null}
      <SafeAreaView className="flex-1 justify-between" edges={['top', 'bottom', 'left', 'right']}>
        {luoiNhom ? (
          <View className="flex-1 gap-3 pt-4">
            <View className="items-center gap-1 px-6">
              <Text className="text-lg font-bold text-foreground" numberOfLines={1}>
                {tenCuoc ?? 'Cuộc gọi nhóm'}
              </Text>
              <Text className="text-sm text-muted-foreground" accessibilityLiveRegion="polite">
                {dongHo}
              </Text>
            </View>
            <LuoiNguoiGoi room={room} thanhVien={thanhVien} />
          </View>
        ) : (
          <View className="items-center gap-2 px-6 pt-10">
            <View className="h-24 w-24 items-center justify-center rounded-full bg-secondary">
              <Text className="text-3xl font-bold text-secondary-foreground">
                {tenCuoc?.trim().charAt(0).toUpperCase() || '?'}
              </Text>
            </View>
            <Text className="text-xl font-bold text-foreground" numberOfLines={1}>
              {tenCuoc ?? 'Cuộc gọi'}
            </Text>
            <Text className="text-sm text-muted-foreground" accessibilityLiveRegion="polite">
              {nhanTrangThaiMan(trangThai, dongHo)}
            </Text>
            <Text className="text-xs text-muted-foreground">
              {trangThai.loai === 'video' ? 'Gọi video' : 'Gọi thoại'}
            </Text>
          </View>
        )}

        {dangKetThuc ? null : (
          <View className="flex-row items-center justify-center gap-6 pb-10">
            <NutTron
              icon={trangThai.mic ? 'mic' : 'mic-off'}
              nhan={trangThai.mic ? 'Tắt micro' : 'Bật micro'}
              dangBat={trangThai.mic}
              onPress={() => void bo.datMic(!trangThai.mic)}
            />
            {trangThai.loai === 'video' ? (
              <NutTron
                icon={trangThai.camera ? 'videocam' : 'videocam-off'}
                nhan={trangThai.camera ? 'Tắt camera' : 'Bật camera'}
                dangBat={trangThai.camera}
                onPress={() => void bo.datCamera(!trangThai.camera)}
              />
            ) : null}
            <NutTron
              icon="call"
              nhan={trangThai.pha === 'dang_goi_di' ? 'Hủy cuộc gọi' : 'Kết thúc cuộc gọi'}
              nguyHiem
              onPress={() => void bo.ketThuc()}
            />
          </View>
        )}
      </SafeAreaView>
    </View>
  );
}
