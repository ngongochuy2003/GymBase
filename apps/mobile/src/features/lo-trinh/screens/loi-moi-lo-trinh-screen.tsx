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
import { AnhDaiDien, AnhVuong } from '../components/anh-nguoi';
import { HopThoaiLoiMoi } from '../components/hop-thoai-loi-moi';
import { KhungThe } from '../components/khung-the';
import { TabKeHoach } from '../components/quan-ly/tab-ke-hoach';
import { useLoiMoi, useTraLoiLoiMoi, type TraLoiLoiMoi } from '../hooks/use-lo-trinh-cua-toi';
import { laKhongXemDuoc } from '../utils/loi-xem';
import { ngayNganGon } from '../utils/ngay';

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
      <Text accessibilityRole="header" className="flex-1 text-2xl font-bold">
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
        <View className="gap-3 rounded-2xl border border-border bg-card p-4">
          <AnhVuong uri={loTrinh.anhBia} ten={loTrinh.ten} className="h-40 w-full rounded-xl" />
          <Text className="text-xl font-bold">{loTrinh.ten}</Text>
          {loTrinh.pt ? (
            <View className="flex-row items-center gap-2">
              <AnhDaiDien uri={loTrinh.pt.anh} ten={loTrinh.pt.ten} className="size-8" />
              <Text className="flex-1 text-sm">PT {loTrinh.pt.ten}</Text>
            </View>
          ) : null}
          <Text variant="muted" className="text-sm">
            {ngayNganGon(loTrinh.ngayBatDau)} – {ngayNganGon(loTrinh.ngayKetThuc)} (
            {loTrinh.tongTuan} tuần) • {loTrinh.loai === 'nhom' ? 'Lộ trình nhóm' : 'Lộ trình đơn'}
          </Text>
        </View>

        {duLieu.loiNhan ? (
          <KhungThe icon="message" tieuDe="Lời nhắn từ PT">
            <Text className="text-sm leading-5">{duLieu.loiNhan}</Text>
          </KhungThe>
        ) : null}

        {mucTieu || duLieu.ghiChu ? (
          <KhungThe icon="target" tieuDe="Mục tiêu">
            {mucTieu ? <Text className="text-base">{mucTieu}</Text> : null}
            {duLieu.ghiChu ? <Text className="text-sm leading-5">{duLieu.ghiChu}</Text> : null}
          </KhungThe>
        ) : null}

        <TabKeHoach
          chiTiet={{ keHoach: duLieu.keHoach, tuanHienTai: tuan }}
          chonTuan={{ soTuan: loTrinh.tongTuan, onDoiTuan: setTuan }}
        />

        <KhungThe icon="scale" tieuDe="Theo dõi định kỳ">
          {duLieu.canMoiTuan ? (
            <Text className="text-sm leading-5">Cân nặng: {duLieu.canMoiTuan} lần mỗi tuần</Text>
          ) : null}
          {duLieu.chuKyAnhTuan ? (
            <Text className="text-sm leading-5">
              Ảnh cơ thể: {duLieu.chuKyAnhTuan} tuần một lần
            </Text>
          ) : null}
          {!duLieu.canMoiTuan && !duLieu.chuKyAnhTuan ? (
            <Text className="text-sm leading-5">Không theo dõi định kỳ.</Text>
          ) : null}
        </KhungThe>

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
