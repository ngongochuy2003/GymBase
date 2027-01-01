import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { cn } from '@/lib/utils';
import { moMan } from '@/shared/navigation';
import { MainHeader } from '@/shared/components/main-header';
import { MainTabBar } from '@/shared/components/main-tab-bar';
import { Icon } from '@/shared/icons';
import { useThongBaoHeader } from '@/shared/notifications';
import { useTheme } from '@/shared/theme/theme';
import { BoLocQuanLy } from '../components/bo-loc-quan-ly';
import { KhoiHomNay } from '../components/khoi-hom-nay';
import { ThanhPhanDoan } from '../components/thanh-phan-doan';
import { TheLoiMoi } from '../components/the-loi-moi';
import { TheLoTrinhCuaToi } from '../components/the-lo-trinh-cua-toi';
import { TheLoTrinhQuanLy } from '../components/the-lo-trinh-quan-ly';
import { useQuyenHan } from '@/shared/hooks/use-quyen-han';
import { useLoTrinhCuaToi } from '../hooks/use-lo-trinh-cua-toi';
import { useLoTrinhQuanLy } from '../hooks/use-lo-trinh-quan-ly';
import { useNhiemVuHomNayApi } from '../hooks/use-nhiem-vu';
import { useThoiDiemHomNay } from '../hooks/use-thoi-diem-hom-nay';
import { useToastCheckIn } from '../hooks/use-toast-check-in';
import type { ThangLoc, TrangThaiLoTrinh } from '../types';
import { docNgayIso, homNayVietNam, thangHienTai } from '../utils/ngay';
import { thanhNhiemVuHomNay } from '../utils/nhiem-vu';

type SubTab = 'cua_toi' | 'quan_ly';

const SUB_TABS: { gia: SubTab; nhan: string; icon: string }[] = [
  { gia: 'cua_toi', nhan: 'Lộ trình của tôi', icon: 'route-mine' },
  { gia: 'quan_ly', nhan: 'Lộ trình tôi quản lý', icon: 'route-manage' },
];

function TieuDeNhom({ children }: { children: string }) {
  return <Text className="px-1 pt-2 text-lg font-bold text-foreground">{children}</Text>;
}

/** Khối trống có hành động: icon trong vòng nền nhạt, tiêu đề, mô tả và một nút để đi tiếp (chính hoặc viền). */
function TrangThaiTrong({
  icon,
  tieuDe,
  moTa,
  nut,
}: {
  icon: string;
  tieuDe: string;
  moTa: string;
  nut?: { nhan: string; icon?: string; vien?: boolean; onPress(): void };
}) {
  const { colors } = useTheme();
  return (
    <View className="items-center gap-3 rounded-3xl border border-border bg-card px-6 py-8">
      <View className="size-16 items-center justify-center rounded-full bg-secondary">
        <Icon name={icon} size={32} color={colors.primary} />
      </View>
      <Text className="text-center text-lg font-bold text-foreground">{tieuDe}</Text>
      <Text className="text-center text-sm leading-5 text-muted-foreground">{moTa}</Text>
      {nut ? (
        <Button
          shape="pill"
          variant={nut.vien ? 'outline' : 'default'}
          accessibilityLabel={nut.nhan}
          onPress={nut.onPress}
          className="mt-1 min-h-0 gap-2 px-6 py-2.5"
        >
          {nut.icon ? (
            <Icon name={nut.icon} size={20} color={nut.vien ? colors.text : colors.onPrimary} />
          ) : null}
          <Text>{nut.nhan}</Text>
        </Button>
      ) : null}
    </View>
  );
}

function ONumThongKe({
  giaTri,
  nhan,
  icon,
  onPress,
}: {
  giaTri: number;
  nhan: string;
  icon: string;
  /** Có thì ô bấm được. */
  onPress?(): void;
}) {
  const { colors } = useTheme();
  const Khung = onPress ? Pressable : View;
  return (
    <Khung
      {...(onPress
        ? { accessibilityRole: 'button' as const, accessibilityLabel: `${giaTri} ${nhan}`, onPress }
        : {})}
      className={cn(
        'flex-1 rounded-2xl border bg-card px-2.5 py-3',
        onPress ? 'border-primary active:opacity-75' : 'border-border',
      )}
    >
      {/* Nhãn nằm dưới icon để có đủ bề ngang: ba ô chia một hàng, đặt cạnh icon thì cỡ chữ lớn làm nhãn bị cắt. */}
      <View className="flex-row items-center gap-2">
        <Icon name={icon} size={26} color={colors.text} />
        <Text className="text-[22px] font-bold leading-7 text-foreground">{giaTri}</Text>
      </View>
      <Text className="text-xs text-muted-foreground">{nhan}</Text>
      {/* Viền màu chính và mũi tên để biết ô này bấm được, khác hai ô chỉ hiển thị. */}
      {onPress ? (
        <View className="absolute right-1.5 top-1.5">
          <Icon name="chevron-right" size={16} color={colors.primary} />
        </View>
      ) : null}
    </Khung>
  );
}

export function LoTrinhScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const thongBao = useThongBaoHeader();
  const { colors } = useTheme();
  const homNay = useThoiDiemHomNay();
  const cuaToi = useLoTrinhCuaToi();
  const { loiMoi, dangChay, daKetThuc } = cuaToi;
  const toast = useToastCheckIn();
  const [subTab, setSubTab] = useState<SubTab>('cua_toi');
  const [trangThai, setTrangThai] = useState<TrangThaiLoTrinh>('dang_hoat_dong');
  const [thang, setThang] = useState<ThangLoc>(() => thangHienTai(new Date(homNayVietNam())));
  const quanLy = useLoTrinhQuanLy(trangThai, thang);
  const thangNay = thangHienTai(new Date(homNayVietNam()));
  const locMacDinh =
    trangThai === 'dang_hoat_dong' && thang.nam === thangNay.nam && thang.thang === thangNay.thang;
  // Quyền đọc riêng để ba ô không nhấp nháy khi đổi bộ lọc; số liệu vẫn theo `thong_ke` của server.
  const laPtDaXacMinh = useQuyenHan().data?.la_pt_da_xac_minh;

  // Khối nhiệm vụ chỉ của lộ trình đang thực hiện đầu tiên (luong-man-hinh.md, HV-01).
  const viec = useNhiemVuHomNayApi(dangChay[0]?.id).homNay;
  const nhiemVuHomNay = viec?.nhiem_vu.map(thanhNhiemVuHomNay) ?? [];

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <MainHeader
        badgeThongBao={thongBao.coChuaDoc}
        onSearch={() => moMan(router, '/tim-kiem')}
        onNotifications={thongBao.moThongBao}
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="w-full max-w-[680px] gap-4 self-center px-4 pb-8 pt-2"
        keyboardShouldPersistTaps="handled"
      >
        <ThanhPhanDoan<SubTab> cac={SUB_TABS} chon={subTab} onChon={setSubTab} />

        <Animated.View key={subTab} entering={FadeInDown.duration(250)} className="gap-4">
          {subTab === 'cua_toi' && cuaToi.dangTai ? (
            <Text className="px-1 text-sm text-muted-foreground">Đang tải…</Text>
          ) : subTab === 'cua_toi' && cuaToi.loi ? (
            <View className="items-center gap-3 py-6">
              <Text accessibilityRole="alert" className="text-sm text-destructive">
                Không tải được lộ trình của bạn.
              </Text>
              <Button variant="outline" accessibilityLabel="Thử lại" onPress={cuaToi.thuLai}>
                <Text>Thử lại</Text>
              </Button>
            </View>
          ) : subTab === 'cua_toi' ? (
            <>
              {loiMoi.map((lo) => (
                <TheLoiMoi key={lo.id} loTrinh={lo} />
              ))}
              {dangChay.length > 0 ? (
                <>
                  {dangChay.map((lo) => (
                    <TheLoTrinhCuaToi key={lo.id} loTrinh={lo} />
                  ))}
                  {dangChay[0] && viec && nhiemVuHomNay.length > 0 ? (
                    <KhoiHomNay
                      loTrinhId={dangChay[0].id}
                      nhiemVu={nhiemVuHomNay}
                      homNay={docNgayIso(viec.ngay)}
                    />
                  ) : null}
                </>
              ) : (
                <TrangThaiTrong
                  icon="route-mine"
                  tieuDe={
                    loiMoi.length === 0 && daKetThuc.length === 0
                      ? 'Bắt đầu hành trình của bạn'
                      : 'Bạn chưa có lộ trình đang chạy'
                  }
                  moTa={
                    loiMoi.length === 0 && daKetThuc.length === 0
                      ? 'PT sẽ mời bạn vào lộ trình. Bạn chấp nhận là kế hoạch ăn tập hiện ngay tại đây.'
                      : 'Lộ trình mới sẽ hiện ở đây khi bạn chấp nhận lời mời hoặc tự tạo.'
                  }
                  nut={{
                    nhan: daKetThuc.length > 0 ? 'Tự tạo lộ trình mới' : 'Tự tạo lộ trình',
                    icon: 'plus',
                    onPress: () => moMan(router, '/tao-lo-trinh'),
                  }}
                />
              )}
              {daKetThuc.length > 0 ? (
                <>
                  <TieuDeNhom>{`Đã kết thúc (${daKetThuc.length})`}</TieuDeNhom>
                  {daKetThuc.map((lo) => (
                    <TheLoTrinhCuaToi key={lo.id} loTrinh={lo} />
                  ))}
                </>
              ) : null}
            </>
          ) : (
            <>
              {laPtDaXacMinh !== false && quanLy.thongKe ? (
                <View className="flex-row gap-3">
                  <ONumThongKe
                    giaTri={quanLy.thongKe.so_hoc_vien}
                    nhan="học viên"
                    icon="route-manage"
                  />
                  <ONumThongKe
                    giaTri={quanLy.thongKe.so_check_in_cho_duyet}
                    nhan="check‑in cần duyệt"
                    icon="clipboard-check"
                    onPress={() => moMan(router, '/duyet-nhanh')}
                  />
                  <ONumThongKe
                    giaTri={quanLy.thongKe.so_buoi_tap_hom_nay}
                    nhan="lịch tập hôm nay"
                    icon="calendar"
                    onPress={() => moMan(router, '/lich-tap')}
                  />
                </View>
              ) : null}
              <Button
                shape="pill"
                accessibilityLabel="Tạo lộ trình"
                onPress={() => moMan(router, '/tao-lo-trinh')}
                className="min-h-0 gap-2 border-0 px-0 py-2.5"
              >
                <Icon name="plus" size={20} color={colors.onPrimary} />
                <Text>Tạo lộ trình</Text>
              </Button>
              <BoLocQuanLy
                trangThai={trangThai}
                thang={thang}
                onDoiTrangThai={setTrangThai}
                onDoiThang={setThang}
              />
              {quanLy.dangTai ? (
                <Text className="px-1 text-sm text-muted-foreground">Đang tải…</Text>
              ) : quanLy.loi && quanLy.danhSach.length === 0 ? (
                <View className="items-center gap-3 py-6">
                  <Text accessibilityRole="alert" className="text-sm text-destructive">
                    Không tải được danh sách lộ trình.
                  </Text>
                  <Button variant="outline" accessibilityLabel="Thử lại" onPress={quanLy.thuLai}>
                    <Text>Thử lại</Text>
                  </Button>
                </View>
              ) : (
                <>
                  <Text className="px-1 text-sm text-muted-foreground">{`${quanLy.tong} lộ trình`}</Text>
                  {quanLy.danhSach.length > 0 ? (
                    quanLy.danhSach.map((lo) => (
                      <TheLoTrinhQuanLy key={lo.id} loTrinh={lo} homNay={homNay} />
                    ))
                  ) : (
                    <TrangThaiTrong
                      icon="route-manage"
                      tieuDe={
                        locMacDinh
                          ? 'Chưa có lộ trình nào đang chạy'
                          : 'Không có lộ trình nào ở bộ lọc này'
                      }
                      moTa={
                        locMacDinh
                          ? laPtDaXacMinh === false
                            ? 'Đặt bữa ăn và lịch tập cho chính bạn để bắt đầu. Muốn tạo cho học viên, bạn cần là PT đã xác minh.'
                            : 'Chọn học viên trong danh sách bạn bè, đặt bữa ăn và lịch tập để bắt đầu.'
                          : 'Thử đổi trạng thái hoặc tháng để xem các lộ trình khác.'
                      }
                      nut={
                        locMacDinh
                          ? {
                              nhan: 'Tạo lộ trình',
                              icon: 'plus',
                              onPress: () => moMan(router, '/tao-lo-trinh'),
                            }
                          : {
                              nhan: 'Xóa bộ lọc',
                              vien: true,
                              onPress: () => {
                                setTrangThai('dang_hoat_dong');
                                setThang(thangHienTai(new Date(homNayVietNam())));
                              },
                            }
                      }
                    />
                  )}
                  {quanLy.conTrangSau ? (
                    <Button
                      variant="outline"
                      accessibilityLabel="Xem thêm lộ trình"
                      disabled={quanLy.dangTaiThem}
                      onPress={quanLy.taiThem}
                    >
                      <Text>Xem thêm</Text>
                    </Button>
                  ) : null}
                </>
              )}
            </>
          )}
        </Animated.View>
      </ScrollView>
      <MainTabBar activeId="route" />
      {toast}
    </View>
  );
}
