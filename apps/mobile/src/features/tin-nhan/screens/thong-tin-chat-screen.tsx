import { Ionicons } from '@expo/vector-icons';
import { type Href, useRouter } from 'expo-router';
import { Pressable, View } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { Text } from '@/components/ui/font-text';
import { SafeAreaView } from 'react-native-safe-area-context';
import { moMan } from '@/shared/navigation';
import { UserAvatar } from '@/shared/components/user-avatar';
import { useThemeColors } from '@/shared/theme/theme';
import { OThuVien } from '../components/thu-vien-tep';
import { useDatChuong, useHoiThoai, useTepXemTruoc, useThanhVienNhom } from '../hooks/use-tin-nhan';
import { laNhomChat } from '../logic/dong-bo-tin';

export function ThongTinChatScreen({ cuocTroChuyenId }: { cuocTroChuyenId?: string }) {
  const router = useRouter();
  const { colors } = useThemeColors();
  const { data: hoiThoai } = useHoiThoai(cuocTroChuyenId);
  const datChuong = useDatChuong();
  const laNhom = laNhomChat(hoiThoai);
  const thanhViens = useThanhVienNhom(cuocTroChuyenId, laNhom);
  const ten = laNhom ? hoiThoai?.ten_nhom : hoiThoai?.doi_phuong_ten;
  const tep = useTepXemTruoc(cuocTroChuyenId).data ?? [];
  const moTep = () => moMan(router, { pathname: '/tep-chat', params: { id: cuocTroChuyenId } } as unknown as Href);
  const tatChuong = hoiThoai?.tat_thong_bao ?? false;
  const moHoSo = () => {
    if (!hoiThoai?.doi_phuong_id) return;
    moMan(router, { pathname: '/ho-so', params: { taiKhoanId: hoiThoai.doi_phuong_id } } as unknown as Href);
  };
  const doiThongBao = () => {
    if (cuocTroChuyenId) datChuong.mutate({ id: cuocTroChuyenId, tat: !tatChuong });
  };

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom', 'left', 'right']}>
      <View className="flex-row items-center gap-2.5 border-b border-border bg-card px-3 py-2.5">
        <Pressable accessibilityRole="button" accessibilityLabel="Quay lại" hitSlop={8} onPress={() => router.back()} className="h-9 w-9 items-center justify-center rounded-full">
          <Ionicons name="chevron-back" size={24} color={colors.text} />
        </Pressable>
        <Text className="text-lg font-bold text-card-foreground">Thông tin</Text>
      </View>
      <ScrollView className="flex-1" contentContainerClassName="pb-8">
        <View className="items-center bg-card px-4 pb-8 pt-10">
          {laNhom ? (
            <View className="h-28 w-28 items-center justify-center rounded-full bg-secondary">
              <Ionicons name="people" size={44} color={colors.primary} />
            </View>
          ) : (
            <UserAvatar fileId={hoiThoai?.doi_phuong_anh_id} ten={ten ?? undefined} sizeClassName="h-28 w-28" textClassName="text-4xl font-bold text-secondary-foreground" />
          )}
          <Text className="mt-6 text-center text-2xl font-bold text-card-foreground">{ten ?? 'Cuộc trò chuyện'}</Text>
          {laNhom ? <Text className="mt-1 text-sm text-muted-foreground">{hoiThoai?.so_thanh_vien ?? 0} thành viên</Text> : null}
          <View className="mt-8 w-full flex-row justify-around">
            {!laNhom && hoiThoai?.doi_phuong_id ? (
              <Pressable accessibilityRole="button" accessibilityLabel="Xem trang cá nhân" onPress={moHoSo} className="w-32 items-center gap-2">
                <View className="h-14 w-14 items-center justify-center rounded-full bg-secondary">
                  <Ionicons name="person-outline" size={26} color={colors.text} />
                </View>
                <Text className="text-center text-sm text-card-foreground">Xem trang cá nhân</Text>
              </Pressable>
            ) : null}
            <Pressable accessibilityRole="button" accessibilityLabel={tatChuong ? 'Bật thông báo' : 'Tắt thông báo'} disabled={!cuocTroChuyenId || datChuong.isPending} onPress={doiThongBao} className="w-32 items-center gap-2">
              <View className="h-14 w-14 items-center justify-center rounded-full bg-secondary">
                <Ionicons name={tatChuong ? 'notifications-off-outline' : 'notifications-outline'} size={26} color={colors.text} />
              </View>
              <Text className="text-center text-sm text-card-foreground">{tatChuong ? 'Bật thông báo' : 'Tắt thông báo'}</Text>
            </Pressable>
          </View>
        </View>
        <View className="mt-3 bg-card px-4">
          <View className="flex-row items-center gap-4 border-b border-border py-5">
            <Ionicons name={tatChuong ? 'notifications-off-outline' : 'notifications-outline'} size={24} color={colors.muted} />
            <Text className="flex-1 text-base text-card-foreground">Thông báo</Text>
            <Text className="text-sm text-muted-foreground">{tatChuong ? 'Đã tắt' : 'Đang bật'}</Text>
          </View>
          <View className="border-b border-border py-5">
            <Pressable accessibilityRole="button" accessibilityLabel="Xem tất cả ảnh và video" onPress={moTep} className="flex-row items-center gap-4">
              <Ionicons name="images-outline" size={24} color={colors.muted} />
              <Text className="flex-1 text-base text-card-foreground">Ảnh, video</Text>
              <Ionicons name="chevron-forward" size={20} color={colors.muted} />
            </Pressable>
            {tep.length > 0 ? (
              <View className="mt-4 flex-row gap-2">
                {tep.slice(0, 4).map((t) => (
                  <OThuVien key={t.id} tep={t} className="flex-1" />
                ))}
                {Array.from({ length: Math.max(0, 4 - tep.length) }).map((_, i) => (
                  <View key={`trong-${i}`} className="flex-1" />
                ))}
              </View>
            ) : null}
          </View>
          {laNhom ? (
            <View className="gap-4 py-5">
              <View className="flex-row items-center gap-4">
                <Ionicons name="people-outline" size={24} color={colors.muted} />
                <Text className="text-base text-card-foreground">Thành viên ({thanhViens.data?.length ?? hoiThoai?.so_thanh_vien ?? 0})</Text>
              </View>
              {thanhViens.data?.map((thanhVien) => (
                <View key={thanhVien.tai_khoan_id} className="flex-row items-center gap-3 pl-10">
                  <UserAvatar fileId={thanhVien.anh_dai_dien_tep_tin_id} ten={thanhVien.ten_hien_thi} sizeClassName="h-9 w-9" />
                  <Text className="text-sm text-card-foreground">{thanhVien.ten_hien_thi}</Text>
                </View>
              ))}
            </View>
          ) : null}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
