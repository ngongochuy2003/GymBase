import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { useDanhMuc } from '@/shared/hooks/use-danh-muc';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';
import { HopThoaiLoiMoi } from '../components/hop-thoai-loi-moi';
import { NoiDungLoTrinh, TheThongTinLoTrinh } from '../components/thong-tin-lo-trinh';
import { useLoiMoi, useTraLoiLoiMoi, type TraLoiLoiMoi } from '../hooks/use-lo-trinh-cua-toi';
import { laKhongXemDuoc } from '../utils/loi-xem';

/**
 * Chi tiết lời mời tham gia lộ trình (N23): thông tin chung, lời nhắn của PT, mục tiêu, kế hoạch và việc theo dõi định kỳ.
 * Hai nút Từ chối, Tham gia nằm cuối nội dung cuộn (không ghim đáy màn) để học viên xem hết rồi mới trả lời.
 */
export function LoiMoiLoTrinhScreen({ id }: { id?: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { duLieu, dangTai, loi, thuLai } = useLoiMoi(id);
  const gui = useTraLoiLoiMoi(id ?? '');
  const danhMuc = useDanhMuc(['muc_tieu_tap_luyen']);
  const [hoi, setHoi] = useState<TraLoiLoiMoi | null>(null);
  const [tuan, setTuan] = useState(1);

  const dau = (
    <View className="flex-row items-center gap-3 px-4 py-3">
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Quay lại"
        hitSlop={8}
        onPress={() => router.back()}
      >
        <Icon name="back" size={28} color={colors.text} />
      </Pressable>
      <Text accessibilityRole="header" className="flex-1 text-xl font-bold">
        Lời mời tham gia
      </Text>
    </View>
  );

  // Mất quyền xem (lời mời vừa bị hủy) thì bỏ cả dữ liệu cũ còn trong cache.
  if (!duLieu || laKhongXemDuoc(loi)) {
    return (
      <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
        {dau}
        <View className="items-center gap-3 p-8">
          {dangTai ? (
            <Text variant="muted">Đang tải…</Text>
          ) : !loi || laKhongXemDuoc(loi) ? (
            <Text variant="muted">Không tìm thấy lời mời.</Text>
          ) : (
            <>
              <Text variant="muted">Không tải được lời mời.</Text>
              <Button variant="outline" accessibilityLabel="Thử lại" onPress={thuLai}>
                <Text>Thử lại</Text>
              </Button>
            </>
          )}
        </View>
      </View>
    );
  }

  const { loTrinh, trangThaiCuaToi } = duLieu;
  const mucTieu = danhMuc.items('muc_tieu_tap_luyen').find((m) => m.ma === duLieu.mucTieu)?.ten;
  const dangCho = trangThaiCuaToi === 'cho_chap_nhan' && loTrinh.trangThai === 'dang_hoat_dong';
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      {dau}
      <ScrollView
        className="flex-1"
        contentContainerClassName="w-full max-w-[680px] gap-4 self-center px-4"
        contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}
      >
        <TheThongTinLoTrinh loTrinh={loTrinh} />
        <NoiDungLoTrinh duLieu={duLieu} tenMucTieu={mucTieu} tuan={tuan} onDoiTuan={setTuan} />

        {gui.error ? (
          <Text accessibilityRole="alert" className="text-center text-sm text-destructive">
            {gui.error.message}
          </Text>
        ) : null}

        {!dangCho ? (
          <Text variant="muted" className="text-center text-sm">
            {trangThaiCuaToi === 'tham_gia'
              ? 'Bạn đã tham gia lộ trình này.'
              : 'Lời mời này không còn trả lời được.'}
          </Text>
        ) : (
          <View className="flex-row gap-3">
            <Button
              variant="outline"
              shape="pill"
              accessibilityLabel="Từ chối"
              disabled={gui.isPending}
              onPress={() => setHoi('tu_choi')}
              className="flex-2"
            >
              <Text>Từ chối</Text>
            </Button>
            <Button
              shape="pill"
              accessibilityLabel="Tham gia"
              disabled={gui.isPending}
              onPress={() => setHoi('tham_gia')}
              className="flex-1"
            >
              <Text>Tham gia</Text>
            </Button>
          </View>
        )}
      </ScrollView>

      <HopThoaiLoiMoi
        traLoi={hoi}
        tenLoTrinh={loTrinh.ten}
        onHuy={() => setHoi(null)}
        onXacNhan={(chon) => {
          setHoi(null);
          gui.mutate(chon, { onSuccess: () => router.back() });
        }}
      />
    </View>
  );
}
