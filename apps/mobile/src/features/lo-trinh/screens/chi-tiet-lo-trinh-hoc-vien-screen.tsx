import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { ApiError } from '@/core/api/api-error';
import { useSession } from '@/core/auth/session';
import { cn } from '@/lib/utils';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';
import { DauLoTrinh } from '../components/quan-ly/dau-lo-trinh';
import { ThanhTab } from '../components/thanh-tab';
import { HopThoaiDongLoTrinh, MenuLoTrinh } from '../components/quan-ly/hop-thoai-dong-lo-trinh';
import { TabHomNay } from '../components/quan-ly/tab-hom-nay';
import { NoiDungLoTrinh } from '../components/thong-tin-lo-trinh';
import { TabTienDo } from '../components/quan-ly/tab-tien-do';
import { useThongBaoDanhGia, xoaThongBaoDanhGia } from '../data/danh-gia-check-in-store';
import { useToastSuaKeHoach } from '../hooks/use-toast-sua-ke-hoach';
import { useNhanTin } from '../hooks/use-nhan-tin';
import { useChiTietQuanLyApi, useDongLoTrinh } from '../hooks/use-chi-tiet-quan-ly';
import { useLoiMoi } from '../hooks/use-lo-trinh-cua-toi';
import { soNguoiDuocBaoKhiDong } from '../utils/nhiem-vu-nhom';

type Tab = 'hom_nay' | 'tien_do' | 'ke_hoach';

const CAC_TAB: readonly { gia: Tab; nhan: string }[] = [
  { gia: 'hom_nay', nhan: 'Hôm nay' },
  { gia: 'tien_do', nhan: 'Tiến độ' },
  { gia: 'ke_hoach', nhan: 'Kế hoạch' },
];

/** Nút trên thanh hành động dưới cùng. */
function NutHanhDong({
  icon,
  nhan,
  onPress,
  tat = false,
}: {
  icon: string;
  nhan: string;
  onPress(): void;
  tat?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nhan}
      accessibilityState={{ disabled: tat }}
      disabled={tat}
      onPress={onPress}
      className={cn(
        'min-w-0 flex-1 flex-row items-center justify-center gap-1.5 rounded-xl border border-border bg-card px-2 py-3',
        tat && 'opacity-40',
      )}
    >
      <Icon name={icon} size={18} color={colors.text} />
      <Text className="text-sm font-medium" numberOfLines={1}>
        {nhan}
      </Text>
    </Pressable>
  );
}

/**
 * PT-03 Chi tiết lộ trình học viên (góc nhìn PT), cho cả lộ trình đơn lẫn nhóm. Đầu màn là tên, người tham gia, PT và tuần
 * hiện tại; bốn tab Hôm nay, Kế hoạch, Tiến độ, Check-in; thanh hành động dưới cùng. Menu `...` có "Đóng lộ trình" (N28);
 * lộ trình đã đóng chỉ xem: khóa sửa kế hoạch và ẩn mục đóng. Mở từ "Xem chi tiết" ở PT-01.
 */
export function ChiTietLoTrinhHocVienScreen({ id }: { id?: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { user } = useSession();
  const { duLieu: chiTiet, hangCho, dangTai, loi, thuLai } = useChiTietQuanLyApi(id);
  const [tab, setTab] = useState<Tab>('hom_nay');
  const [moMenu, setMoMenu] = useState(false);
  const [moDong, setMoDong] = useState(false);
  const dongLoTrinh = useDongLoTrinh(id);
  const nhanTin = useNhanTin();
  // Kế hoạch giống học viên: lời nhắn, mô tả, bữa ăn và buổi tập (chọn tuần), theo dõi định kỳ.
  const { duLieu: thongTin } = useLoiMoi(id);
  const [tuan, setTuan] = useState<number | null>(null);
  const thongBao = useThongBaoDanhGia(id);
  const toast = useToastSuaKeHoach(id);

  const moCheckIn = (c: { id: string }) =>
    router.push({
      pathname: '/danh-gia-check-in',
      params: { loTrinhId: id, checkInId: c.id },
    });

  const dangChay = chiTiet?.loTrinh.trangThai === 'dang_hoat_dong';
  const laNhom = chiTiet?.loTrinh.loai === 'nhom';
  // Lộ trình đơn nhắn thẳng học viên; lộ trình tự tạo chỉ có chính mình nên không có ai để nhắn.
  const nguoiNhan = chiTiet?.thanhVien.find((t) => t.id !== user?.id);

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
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
          Chi tiết lộ trình học viên
        </Text>
        {chiTiet && dangChay ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tùy chọn lộ trình"
            hitSlop={8}
            onPress={() => setMoMenu(true)}
          >
            <Icon name="more" size={24} color={colors.text} />
          </Pressable>
        ) : null}
      </View>

      {chiTiet ? (
        <>
          <ScrollView
            className="flex-1"
            contentContainerClassName="w-full max-w-[680px] gap-4 self-center px-4"
            contentContainerStyle={{ paddingBottom: 24 }}
          >
            {thongBao ? (
              <View
                accessibilityRole="alert"
                className="flex-row items-center gap-2 rounded-xl bg-success/15 px-3 py-3"
              >
                <Icon name="check-circle" size={20} color={colors.primary} />
                <Text className="flex-1 text-sm font-medium">{thongBao}</Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Đóng thông báo"
                  hitSlop={8}
                  onPress={xoaThongBaoDanhGia}
                >
                  <Icon name="close" size={18} color={colors.muted} />
                </Pressable>
              </View>
            ) : null}
            <DauLoTrinh chiTiet={chiTiet} />

            <ThanhTab<Tab> cac={CAC_TAB} chon={tab} onChon={setTab} />

            {tab === 'hom_nay' ? (
              <TabHomNay
                chiTiet={chiTiet}
                hangCho={hangCho}
                onXemCheckIn={moCheckIn}
                onDuyetNhanh={
                  dangChay
                    ? () => router.push({ pathname: '/duyet-nhanh', params: { loTrinhId: id } })
                    : undefined
                }
              />
            ) : null}
            {tab === 'ke_hoach' && thongTin ? (
              <NoiDungLoTrinh
                duLieu={thongTin}
                gopMucTieu
                thuGon
                tuan={tuan ?? chiTiet.tuanHienTai}
                onDoiTuan={setTuan}
              />
            ) : null}
            {tab === 'tien_do' ? <TabTienDo chiTiet={chiTiet} /> : null}
          </ScrollView>

          <View
            className="flex-row gap-2 border-t border-border bg-background px-4 pt-3"
            style={{ paddingBottom: 12 + insets.bottom }}
          >
            <NutHanhDong
              icon="edit"
              nhan="Chỉnh sửa kế hoạch"
              tat={!dangChay}
              onPress={() => router.push({ pathname: '/sua-lo-trinh', params: { id: id! } })}
            />
            <NutHanhDong
              icon="message"
              nhan="Nhắn tin"
              tat={!laNhom && !nguoiNhan}
              onPress={() => {
                if (laNhom) void nhanTin.voiNhom(id!);
                else if (nguoiNhan) nhanTin.voiNguoi(nguoiNhan.id);
              }}
            />
          </View>

          <MenuLoTrinh
            hien={moMenu}
            onDong={() => setMoMenu(false)}
            onDongLoTrinh={() => {
              setMoMenu(false);
              setMoDong(true);
            }}
          />
          <HopThoaiDongLoTrinh
            hien={moDong}
            tenLoTrinh={chiTiet.loTrinh.ten}
            soDuocBao={soNguoiDuocBaoKhiDong(chiTiet.thanhVien, user?.id)}
            dangGui={dongLoTrinh.isPending}
            loi={dongLoTrinh.error?.message}
            onHuy={() => {
              setMoDong(false);
              dongLoTrinh.reset();
            }}
            onXacNhan={(dong) => dongLoTrinh.mutate(dong, { onSuccess: () => setMoDong(false) })}
          />
        </>
      ) : (
        <View className="items-center gap-3 p-8">
          {dangTai ? (
            <Text variant="muted">Đang tải…</Text>
          ) : !loi || (loi instanceof ApiError && (loi.status === 403 || loi.status === 404)) ? (
            <Text variant="muted">Không tìm thấy lộ trình.</Text>
          ) : (
            <>
              <Text variant="muted">Không tải được lộ trình.</Text>
              <Button variant="outline" accessibilityLabel="Thử lại" onPress={thuLai}>
                <Text>Thử lại</Text>
              </Button>
            </>
          )}
        </View>
      )}
      {toast}
    </View>
  );
}
