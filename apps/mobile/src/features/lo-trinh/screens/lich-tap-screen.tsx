import { useEffect, useMemo, useState } from 'react';
import { Pressable, View } from 'react-native';
import { useColorScheme } from 'nativewind';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { ScrollView } from '@/components/ui/scroll';
import { Text } from '@/components/ui/text';
import { Icon } from '@/shared/icons';
import { palette } from '@/shared/theme/palette';
import type { BuoiLichTapDto } from '../api/lo-trinh-api';
import { DauMan } from '../components/form/dau-man';
import { DanhSachBuoi } from '../components/lich-tap/danh-sach-buoi';
import { LuoiThang } from '../components/lich-tap/luoi-thang';
import { useLichTap } from '../hooks/use-lich-tap';
import { luoiThang, ngaySauKhiDoiThang, trangThaiBuoi } from '../utils/lich-thang';
import { doiThang, gioHienTaiVietNam, homNayVietNam, nhanNgayCoThu } from '../utils/ngay';

/** Ngày và giờ hiện tại theo giờ Việt Nam, cập nhật mỗi 30 giây để trạng thái buổi tự đổi màu. */
function useBayGioVietNam() {
  const [luc, setLuc] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setLuc(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  return useMemo(
    () => ({
      ngay: homNayVietNam(luc),
      gio: gioHienTaiVietNam(luc),
    }),
    [luc],
  );
}

/** "Hôm nay, 18/12" hoặc "Thứ 6, 18/12". */
function nhanNgayChon(ngay: string, homNay: string): string {
  const [thu = '', ngayThang = ''] = nhanNgayCoThu(ngay).replace(/\/\d{4}$/, '').split(', ');
  return `${ngay === homNay ? 'Hôm nay' : thu}, ${ngayThang}`;
}

/**
 * PT xem lịch tập theo tháng: lưới tháng với chấm số buổi và danh sách buổi của ngày đang chọn, từ mọi lộ trình PT quản lý.
 * Mở vào hôm nay; sang tháng khác thì giữ số ngày, tháng ngắn hơn lấy ngày cuối tháng.
 */
export function LichTapScreen() {
  const insets = useSafeAreaInsets();
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];
  const bayGio = useBayGioVietNam();
  const homNay = bayGio.ngay;
  const [ngayChon, setNgayChon] = useState(homNay);

  const nam = Number(ngayChon.slice(0, 4));
  const soThang = Number(ngayChon.slice(5, 7));
  const thang = { nam, thang: soThang };
  const cacNgay = useMemo(() => luoiThang({ nam, thang: soThang }), [nam, soThang]);
  const lich = useLichTap(cacNgay[0]!, cacNgay[cacNgay.length - 1]!);

  const theoNgay = useMemo(() => {
    const m = new Map<string, BuoiLichTapDto[]>();
    for (const b of lich.buoi ?? []) m.set(b.ngay, [...(m.get(b.ngay) ?? []), b]);
    return m;
  }, [lich.buoi]);
  const soBuoi = useMemo(
    () => new Map([...theoNgay].map(([ngay, ds]) => [ngay, ds.length] as const)),
    [theoNgay],
  );
  const buoiCuaNgay = theoNgay.get(ngayChon) ?? [];
  const soHocVien = new Set(buoiCuaNgay.flatMap((b) => b.hoc_vien.map((h) => h.tai_khoan_id))).size;

  // `buoc` là số tháng lệch so với tháng đang xem (-1 là tháng trước, 1 là tháng sau).
  const sangThang = (buoc: number) =>
    setNgayChon(ngaySauKhiDoiThang(ngayChon, doiThang(thang, buoc)));

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauMan tieuDe="Lịch tập" />
      <ScrollView contentContainerClassName="gap-4 px-4 pb-8">
        <View className="flex-row items-center justify-between">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tháng trước"
            hitSlop={8}
            onPress={() => sangThang(-1)}
          >
            <Icon name="chevron-left" size={24} color={colors.text} />
          </Pressable>
          <Text accessibilityRole="header" className="text-xl font-bold text-foreground">
            {`Tháng ${thang.thang}, ${thang.nam}`}
          </Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Tháng sau"
            hitSlop={8}
            onPress={() => sangThang(1)}
          >
            <Icon name="chevron-right" size={24} color={colors.text} />
          </Pressable>
        </View>

        <LuoiThang
          cacNgay={cacNgay}
          thang={thang.thang}
          ngayChon={ngayChon}
          homNay={homNay}
          soBuoi={soBuoi}
          onChon={setNgayChon}
        />

        <View className="gap-1 border-t border-border pt-4">
          <Text accessibilityRole="header" className="text-xl font-bold text-foreground">
            {nhanNgayChon(ngayChon, homNay)}
          </Text>
          {lich.buoi ? (
            <Text variant="muted">{`${new Set(buoiCuaNgay.map((b) => b.dong_id)).size} buổi tập · ${soHocVien} học viên`}</Text>
          ) : null}
        </View>

        {lich.dangTai ? (
          <View className="items-center p-6">
            <Text variant="muted">Đang tải…</Text>
          </View>
        ) : lich.loi ? (
          <View className="items-center gap-3 p-6">
            <Text variant="muted">Không tải được lịch.</Text>
            <Button variant="outline" accessibilityLabel="Thử lại" onPress={lich.thuLai}>
              <Text>Thử lại</Text>
            </Button>
          </View>
        ) : buoiCuaNgay.length === 0 ? (
          <View className="items-center p-6">
            <Text variant="muted">Chưa có lịch tập</Text>
          </View>
        ) : (
          <DanhSachBuoi buoi={buoiCuaNgay} trangThai={(b) => trangThaiBuoi(b, bayGio)} />
        )}
      </ScrollView>
    </View>
  );
}
