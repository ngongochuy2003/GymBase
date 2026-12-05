import { Pressable, View } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';
import { useDanhMuc } from '@/shared/hooks/use-danh-muc';
import { Icon } from '@/shared/icons';
import { Rise } from '@/shared/motion';
import { useTheme } from '@/shared/theme/theme';
import {
  KhoiAnhMoc,
  KhoiCanNang,
  KhoiChiSo,
  KhoiDanhGiaPt,
  KhoiMucTieu,
} from '../components/chi-tiet-tien-do';
import { TrangThaiTai } from '../components/trang-thai-tai';
import { useTienDo } from '../hooks/use-tien-do';
import { laKhongXemDuoc } from '../utils/loi-xem';

/**
 * Chi tiết lộ trình của học viên: tiến độ mục tiêu, biểu đồ cân nặng, chỉ số tuân thủ, ảnh cơ thể theo mốc và đánh giá
 * của PT. Mở từ thẻ ở HV-01.
 */
// TODO(ROUTE): thiết kế HV-02 có thêm ảnh bìa, bốn lối tắt và bốn tab (Hôm nay, Kế hoạch, Tiến độ, Ảnh); màn này mới
//   làm phần tổng quan tiến độ theo ảnh mẫu (HV-07, tab Tổng quan).
export function ChiTietLoTrinhScreen({ id }: { id?: string }) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { du, dangTai, loi, thuLai } = useTienDo(id);
  const danhMuc = useDanhMuc(['muc_tieu_tap_luyen']);
  const tienDo = laKhongXemDuoc(loi) ? undefined : du;
  const coSoLieu =
    tienDo &&
    (tienDo.canNang.length > 0 ||
      tienDo.buoiTap.tong + tienDo.buaAn.tong > 0 ||
      tienDo.anhMoc.length > 0 ||
      tienDo.danhGia !== undefined);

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
        <Text accessibilityRole="header" className="flex-1 text-2xl font-bold">
          Chi tiết lộ trình
        </Text>
      </View>

      {tienDo ? (
        <ScrollView
          className="flex-1"
          contentContainerClassName="w-full max-w-[680px] gap-4 self-center px-4"
          contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}
        >
          {/* Các khối trồi lên lần lượt (cách nhau 90ms); số đếm và biểu đồ chạy bên trong từng khối. */}
          <Rise>
            <KhoiMucTieu
              loTrinh={tienDo}
              tenMucTieu={
                danhMuc.items('muc_tieu_tap_luyen').find((m) => m.ma === tienDo.maMucTieu)?.ten
              }
              canNangHienTai={tienDo.canNang.at(-1)?.kg}
            />
          </Rise>
          {!coSoLieu ? (
            <Text variant="muted" className="text-center text-sm">
              Chưa có số liệu tiến độ.
            </Text>
          ) : (
            <>
              {tienDo.canNang.length > 0 ? (
                <Rise delay={90}>
                  <KhoiCanNang
                    diem={tienDo.canNang}
                    donVi="kg"
                    onMoChiTiet={() =>
                      router.push({ pathname: '/chi-tiet-can-nang', params: { id } })
                    }
                  />
                </Rise>
              ) : null}
              <Rise delay={180}>
                <KhoiChiSo
                  buoiTap={tienDo.buoiTap}
                  buaAn={tienDo.buaAn}
                  tuanThu={tienDo.tuanThu}
                  onMoLichSu={(loai) =>
                    router.push({ pathname: '/lich-su-check-in', params: { id, loai } })
                  }
                />
              </Rise>
              {tienDo.anhMoc.length > 0 ? (
                <Rise delay={270}>
                  <KhoiAnhMoc
                    anh={tienDo.anhMoc}
                    onXemTatCa={() => router.push({ pathname: '/anh-theo-moc', params: { id } })}
                  />
                </Rise>
              ) : null}
              {tienDo.danhGia ? (
                <Rise delay={360}>
                  <KhoiDanhGiaPt danhGia={tienDo.danhGia} />
                </Rise>
              ) : null}
            </>
          )}
        </ScrollView>
      ) : (
        <TrangThaiTai
          dangTai={dangTai}
          loi={loi}
          thuLai={thuLai}
          chuKhongCo="Không tìm thấy lộ trình."
        />
      )}
    </View>
  );
}
