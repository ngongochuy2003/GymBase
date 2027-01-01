import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';
import { KhoiHomNay } from '../components/khoi-hom-nay';
import { NoiDungTienDo } from '../components/noi-dung-tien-do';
import { TheLoTrinhCuaToi } from '../components/the-lo-trinh-cua-toi';
import { ThanhTab } from '../components/thanh-tab';
import { NoiDungLoTrinh } from '../components/thong-tin-lo-trinh';
import { TrangThaiTai } from '../components/trang-thai-tai';
import { useLoiMoi } from '../hooks/use-lo-trinh-cua-toi';
import { useNhiemVuHomNayApi } from '../hooks/use-nhiem-vu';
import { useTienDo } from '../hooks/use-tien-do';
import { laKhongXemDuoc } from '../utils/loi-xem';
import { docNgayIso } from '../utils/ngay';
import { thanhNhiemVuHomNay } from '../utils/nhiem-vu';

type Tab = 'hom_nay' | 'tien_do' | 'ke_hoach';

/**
 * Chi tiết lộ trình của học viên. Đầu màn là thẻ lộ trình (ảnh bìa, tên, PT, thời gian, tuần, %); ba tab, mỗi tab trả lời một
 * câu hỏi: "Hôm nay" (làm gì hôm nay: nhiệm vụ, check-in; chỉ lộ trình đang thực hiện), "Tiến độ" (mục tiêu, biểu đồ cân
 * nặng, chỉ số tuân thủ, ảnh cơ thể theo mốc, đánh giá của PT) và "Kế hoạch" (lời nhắn, kế hoạch ăn, lịch tập, theo dõi
 * định kỳ). Mở từ thẻ ở HV-01.
 */
// TODO(ROUTE): thiết kế HV-02 có thêm ảnh bìa, bốn lối tắt và bốn tab (Hôm nay, Kế hoạch, Tiến độ, Ảnh); màn này mới
//   làm phần tổng quan tiến độ theo ảnh mẫu (HV-07, tab Tổng quan).
export function ChiTietLoTrinhScreen({ id }: { id?: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { du, dangTai, loi, thuLai } = useTienDo(id);
  // Thông tin chung và kế hoạch; tải lỗi thì ẩn thẻ đầu và hai tab kia, phần tiến độ vẫn dùng được.
  const { duLieu: thongTin, ...taiThongTin } = useLoiMoi(id);
  const taiLaiHet = () => {
    thuLai();
    if (!thongTin) taiThongTin.thuLai();
  };
  const [tabChon, setTabChon] = useState<Tab | null>(null);
  const dangChay = thongTin?.loTrinh.trangThai === 'dang_hoat_dong';
  // Chưa chọn thì vào "Hôm nay" nếu lộ trình đang thực hiện, không thì "Tiến độ"; chưa có thông tin chung thì chỉ có tiến độ.
  const tab: Tab = !thongTin ? 'tien_do' : (tabChon ?? (dangChay ? 'hom_nay' : 'tien_do'));
  const cacTab: readonly { gia: Tab; nhan: string }[] = [
    ...(dangChay ? [{ gia: 'hom_nay' as const, nhan: 'Hôm nay' }] : []),
    { gia: 'tien_do', nhan: 'Tiến độ' },
    { gia: 'ke_hoach', nhan: 'Kế hoạch' },
  ];
  const { homNay: viec, ...taiViec } = useNhiemVuHomNayApi(dangChay ? id : undefined);
  const nhiemVuHomNay = viec?.nhiem_vu?.map(thanhNhiemVuHomNay) ?? [];
  // Chưa chọn thì theo tuần hiện tại của lộ trình.
  const [tuan, setTuan] = useState<number | null>(null);
  const tienDo = laKhongXemDuoc(loi) ? undefined : du;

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
          Chi tiết lộ trình
        </Text>
      </View>

      {tienDo ? (
        <ScrollView
          className="flex-1"
          contentContainerClassName="w-full max-w-[680px] gap-4 self-center px-4"
          contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}
        >
          {thongTin ? (
            <TheLoTrinhCuaToi loTrinh={thongTin.loTrinh} chiXem />
          ) : (
            <TrangThaiTai {...taiThongTin} chuKhongCo="Không xem được kế hoạch của lộ trình." />
          )}

          {thongTin ? <ThanhTab<Tab> cac={cacTab} chon={tab} onChon={setTabChon} /> : null}

          {thongTin && tab === 'hom_nay' ? (
            viec && nhiemVuHomNay.length > 0 ? (
              <KhoiHomNay
                loTrinhId={thongTin.loTrinh.id}
                nhiemVu={nhiemVuHomNay}
                homNay={docNgayIso(viec.ngay)}
              />
            ) : taiViec.dangTai || taiViec.loi ? (
              <TrangThaiTai {...taiViec} chuKhongCo="Không xem được nhiệm vụ hôm nay." />
            ) : (
              <Text variant="muted" className="text-center text-sm">
                Hôm nay chưa có nhiệm vụ.
              </Text>
            )
          ) : null}

          {thongTin && tab === 'ke_hoach' ? (
            <NoiDungLoTrinh
              duLieu={thongTin}
              gopMucTieu
              thuGon
              tuan={tuan ?? thongTin.loTrinh.tuanHienTai}
              onDoiTuan={setTuan}
            />
          ) : null}

          {tab === 'tien_do' || !thongTin ? (
            <NoiDungTienDo
              du={tienDo}
              loTrinhId={id}
              anTen={Boolean(thongTin)}
              daDong={Boolean(thongTin) && !dangChay}
            />
          ) : null}
        </ScrollView>
      ) : (
        <TrangThaiTai
          dangTai={dangTai}
          loi={loi}
          thuLai={taiLaiHet}
          chuKhongCo="Không tìm thấy lộ trình."
        />
      )}
    </View>
  );
}
