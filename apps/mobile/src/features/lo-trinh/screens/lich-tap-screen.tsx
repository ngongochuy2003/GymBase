import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, View } from 'react-native';
import { useColorScheme } from 'nativewind';
import Animated, { FadeIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { ScrollView } from '@/components/ui/scroll';
import { Text } from '@/components/ui/text';
import { Icon } from '@/shared/icons';
import { palette } from '@/shared/theme/palette';
import { ApiError } from '@/core/api/api-error';
import { useSession } from '@/core/auth/session';
import type { BuoiLichTapDto } from '../api/lo-trinh-api';
import { ChonKieuXem, soNgayCuaKieu, type KieuXem } from '../components/lich-tap/chon-kieu-xem';
import { DauMan } from '../components/form/dau-man';
import { BangDoiBuoi } from '../components/lich-tap/bang-doi-buoi';
import { ChiTietBuoi, tenDayDuCuaBuoi } from '../components/lich-tap/chi-tiet-buoi';
import { useThongBaoNgan } from '../components/lich-tap/thong-bao-ngan';
import { DanhSachBuoi } from '../components/lich-tap/danh-sach-buoi';
import { LuoiThang } from '../components/lich-tap/luoi-thang';
import { LuoiTuan } from '../components/lich-tap/luoi-tuan';
import { ThanhPhanDoan } from '../components/thanh-phan-doan';
import { useLichTap, useTaiSanLichTap } from '../hooks/use-lich-tap';
import { useDoiBuoiTap, type DichDoiBuoi } from '../hooks/use-doi-buoi-tap';
import { useXoaBuoiTap } from '../hooks/use-xoa-buoi-tap';
import { luoiThang, ngaySauKhiDoiThang, trangThaiBuoi } from '../utils/lich-thang';
import { tuanCuaNgay } from '../utils/lich-tuan';
import { congNgay, doiThang, gioHienTaiVietNam, homNayVietNam, nhanNgayCoThu } from '../utils/ngay';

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
  const [thu = '', ngayThang = ''] = nhanNgayCoThu(ngay)
    .replace(/\/\d{4}$/, '')
    .split(', ');
  return `${ngay === homNay ? 'Hôm nay' : thu}, ${ngayThang}`;
}

type TabLich = 'thang' | 'tuan';
const CAC_TAB = [
  { gia: 'thang', nhan: 'Tháng' },
  { gia: 'tuan', nhan: 'Tuần' },
] as const;

/** "Tuần 14/12 – 20/12" khi xem cả tuần, "14/12 – 16/12" khi xem 3 ngày. */
const nhanKhung = (khung: readonly string[]) => {
  const dm = (ngay: string) => `${ngay.slice(8, 10)}/${ngay.slice(5, 7)}`;
  const doan = `${dm(khung[0]!)} – ${dm(khung[khung.length - 1]!)}`;
  return khung.length === 7 ? `Tuần ${doan}` : doan;
};

function NutMuiTen({
  nhan,
  huong,
  onPress,
}: {
  nhan: string;
  huong: 'left' | 'right';
  onPress(): void;
}) {
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={nhan} hitSlop={8} onPress={onPress}>
      <Icon name={`chevron-${huong}`} size={30} color={colors.text} />
    </Pressable>
  );
}

function NutHomNay({ onPress }: { onPress(): void }) {
  const { colorScheme } = useColorScheme();
  const colors = palette[colorScheme === 'dark' ? 'dark' : 'light'];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Hôm nay"
      hitSlop={8}
      onPress={onPress}
      className="h-11 w-11 items-center justify-center rounded-full border border-border bg-card"
    >
      <Icon name="calendar-today" size={26} color={colors.text} />
    </Pressable>
  );
}

/**
 * Lịch tập từ mọi lộ trình mình quản lý, kể cả lộ trình tự tạo. Tab Tháng: lưới tháng với chấm số buổi và danh sách buổi của ngày đang
 * chọn. Tab Tuần: lưới giờ 7 ngày. Hai tab dùng chung ngày đang chọn. Mở vào hôm nay; sang tháng khác thì giữ số ngày,
 * tháng ngắn hơn lấy ngày cuối tháng.
 */
export function LichTapScreen() {
  const insets = useSafeAreaInsets();
  const bayGio = useBayGioVietNam();
  const homNay = bayGio.ngay;
  const [tab, setTab] = useState<TabLich>('thang');
  const [ngayChon, setNgayChon] = useState(homNay);
  const [chiTiet, setChiTiet] = useState<readonly BuoiLichTapDto[] | null>(null);
  const [lenhCuon, setLenhCuon] = useState(0);
  const [kieuXem, setKieuXem] = useState<KieuXem>('ca_tuan');
  // Hướng chuyển khung gần nhất (1 là sang sau): lưới trượt vào từ phía tương ứng.
  const [huongChuyen, setHuongChuyen] = useState<-1 | 1>(1);

  const nam = Number(ngayChon.slice(0, 4));
  const soThang = Number(ngayChon.slice(5, 7));
  const thang = { nam, thang: soThang };
  const cacNgay = useMemo(() => luoiThang({ nam, thang: soThang }), [nam, soThang]);
  // Cả tuần: T2–CN chứa ngày chọn. 3 ngày: ngày chọn và hai ngày sau, nên lưới luôn bắt đầu từ ngày đang xem.
  const soNgay = soNgayCuaKieu(kieuXem);
  const tuan = useMemo(
    () =>
      soNgay === 7
        ? tuanCuaNgay(ngayChon)
        : Array.from({ length: soNgay }, (_, i) => congNgay(ngayChon, i)),
    [ngayChon, soNgay],
  );
  const khung = tab === 'thang' ? cacNgay : tuan;
  const lich = useLichTap(khung[0]!, khung[khung.length - 1]!);
  useTaiSanLichTap(
    tab === 'tuan'
      ? [-1, 1].map((buoc) => [
          congNgay(tuan[0]!, buoc * soNgay),
          congNgay(tuan[tuan.length - 1]!, buoc * soNgay),
        ])
      : [],
  );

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
  // Buổi của lộ trình tự tạo có người tập là chính mình, không tính là học viên.
  const toiId = useSession().user?.id;
  const soHocVien = new Set(
    buoiCuaNgay.flatMap((b) => b.hoc_vien.map((h) => h.tai_khoan_id)).filter((id) => id !== toiId),
  ).size;

  // `buoc` là số tháng lệch so với tháng đang xem (-1 là tháng trước, 1 là tháng sau).
  const sangThang = (buoc: number) =>
    setNgayChon(ngaySauKhiDoiThang(ngayChon, doiThang(thang, buoc)));
  const sangKhung = (buoc: -1 | 1) => {
    setHuongChuyen(buoc);
    setNgayChon(congNgay(ngayChon, buoc * soNgay));
  };
  const veHomNay = () => {
    if (ngayChon !== homNay) setHuongChuyen(ngayChon < homNay ? 1 : -1);
    setNgayChon(homNay);
    setLenhCuon((n) => n + 1);
  };

  const [doi, setDoi] = useState<BuoiLichTapDto | null>(null);
  const thongBao = useThongBaoNgan();
  const xoa = useXoaBuoiTap();
  const doiBuoi = useDoiBuoiTap();
  // Lỗi 409: lịch đã được tải lại, nên đóng các bảng đang giữ phiên bản cũ.
  const baoLoi = (loi: Error, tieuDe: string) => {
    if (loi instanceof ApiError && loi.status === 409) {
      setChiTiet(null);
      setDoi(null);
      Alert.alert(
        'Lịch vừa được sửa ở nơi khác',
        'Lịch đã được tải lại, hãy kiểm tra rồi thử lại.',
      );
    } else {
      Alert.alert(tieuDe, loi instanceof ApiError ? loi.message : 'Vui lòng thử lại.');
    }
  };
  /** Dời `b` sang `dich`; `hoanTac` là lần dời ngược nên không có Hoàn tác tiếp. */
  const thucHienDoi = (b: BuoiLichTapDto, dich: DichDoiBuoi, hoanTac: boolean) =>
    doiBuoi.mutate(
      { buoi: b, dich },
      {
        onSuccess: (daDoi) => {
          setDoi(null);
          if (hoanTac) {
            thongBao.hien('Đã hoàn tác');
            return;
          }
          const veCu = { ...b, dong_id: daDoi.dong_id, phien_ban: daDoi.phien_ban };
          const chiDoiThoiLuong = dich.ngay === b.ngay && dich.gio === b.gio_bat_dau;
          thongBao.hien(
            chiDoiThoiLuong
              ? `Đã đổi thời lượng ${tenDayDuCuaBuoi(b)} thành ${dich.thoiLuongPhut} phút`
              : `Đã dời ${tenDayDuCuaBuoi(b)} sang ${nhanNgayCoThu(dich.ngay).replace(/\/\d{4}$/, '')} lúc ${dich.gio}`,
            () =>
              thucHienDoi(
                veCu,
                {
                  ngay: b.ngay,
                  gio: b.gio_bat_dau,
                  ...(dich.thoiLuongPhut ? { thoiLuongPhut: b.thoi_luong_phut } : {}),
                  hoanTac: true,
                },
                true,
              ),
          );
        },
        onError: (loi) => baoLoi(loi, hoanTac ? 'Không hoàn tác được' : 'Không dời được buổi tập'),
      },
    );
  const xoaBuoi = (b: BuoiLichTapDto) =>
    xoa.mutate(b, {
      // Đóng cả bảng: các buổi còn lại của lộ trình mang phiên bản cũ, xóa tiếp sẽ bị 409 oan.
      onSuccess: () => {
        setChiTiet(null);
        thongBao.hien(
          `Đã xóa buổi ${b.ten_buoi} ngày ${nhanNgayCoThu(b.ngay).replace(/\/\d{4}$/, '')}`,
        );
      },
      onError: (loi) => baoLoi(loi, 'Không xóa được buổi tập'),
    });
  const hoiXoaBuoi = (b: BuoiLichTapDto) =>
    Alert.alert(
      'Xóa buổi tập?',
      `${tenDayDuCuaBuoi(b)} · ${b.ten_buoi}\n${nhanNgayCoThu(b.ngay)} · ${b.gio_bat_dau} – ${b.gio_ket_thuc}`,
      [
        { text: 'Hủy', style: 'cancel' },
        { text: 'Xóa', style: 'destructive', onPress: () => xoaBuoi(b) },
      ],
    );
  const trangThai = (b: BuoiLichTapDto) => trangThaiBuoi(b, bayGio);
  const thongBaoLoi = (
    <View className="items-center gap-3 p-6">
      <Text variant="muted">Không tải được lịch.</Text>
      <Button variant="outline" accessibilityLabel="Thử lại" onPress={lich.thuLai}>
        <Text>Thử lại</Text>
      </Button>
    </View>
  );

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauMan tieuDe="Lịch tập" />
      <View className="px-4 pb-3">
        <ThanhPhanDoan<TabLich> cac={CAC_TAB} chon={tab} onChon={setTab} />
      </View>

      {tab === 'tuan' ? (
        <Animated.View key="tuan" entering={FadeIn.duration(220)} className="flex-1 px-2">
          <View className="flex-row items-center justify-between gap-2 px-2 pb-2">
            <ChonKieuXem kieu={kieuXem} onChon={setKieuXem} />
            <View className="flex-1 flex-row items-center justify-center gap-3">
              <NutMuiTen
                nhan={soNgay === 7 ? 'Tuần trước' : '3 ngày trước'}
                huong="left"
                onPress={() => sangKhung(-1)}
              />
              <Text
                accessibilityRole="header"
                className="shrink text-center text-lg font-bold text-foreground"
              >
                {nhanKhung(tuan)}
              </Text>
              <NutMuiTen
                nhan={soNgay === 7 ? 'Tuần sau' : '3 ngày sau'}
                huong="right"
                onPress={() => sangKhung(1)}
              />
            </View>
            <NutHomNay onPress={veHomNay} />
          </View>
          {/* Luôn giữ một dòng, để lúc đang tải lưới không bị xê dịch. */}
          <Text variant="muted" className="pb-1 text-center text-sm">
            {lich.dangTai ? 'Đang tải…' : lich.buoi ? `${lich.buoi.length} buổi tập` : ' '}
          </Text>
          {lich.loi ? (
            thongBaoLoi
          ) : (
            <LuoiTuan
                cacNgay={tuan}
                homNay={homNay}
                buoi={lich.buoi ?? []}
                trangThai={trangThai}
                gioCuon={Number(bayGio.gio.slice(0, 2))}
                lenhCuon={lenhCuon}
                huongChuyen={huongChuyen}
                dangLuu={doiBuoi.isPending || xoa.isPending}
                onVuot={sangKhung}
                onMoChiTiet={setChiTiet}
                onDoi={(b, dich) => thucHienDoi(b, dich, false)}
                onBaoLoi={(thongBaoLoi) => thongBao.hien(thongBaoLoi)}
              />
          )}
        </Animated.View>
      ) : (
        <Animated.View key="thang" entering={FadeIn.duration(220)} className="flex-1">
          <ScrollView contentContainerClassName="gap-4 px-4 pb-8">
            <View className="flex-row items-center gap-2">
              {/* Chừa chỗ bằng nút Hôm nay để tên tháng nằm giữa. */}
              <View className="w-11" />
              <View className="flex-1 flex-row items-center justify-between">
                <NutMuiTen nhan="Tháng trước" huong="left" onPress={() => sangThang(-1)} />
                <Text accessibilityRole="header" className="text-xl font-bold text-foreground">
                  {`Tháng ${thang.thang}, ${thang.nam}`}
                </Text>
                <NutMuiTen nhan="Tháng sau" huong="right" onPress={() => sangThang(1)} />
              </View>
              <NutHomNay onPress={veHomNay} />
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
                <Text variant="muted">{`${new Set(buoiCuaNgay.map((b) => b.dong_id)).size} buổi tập${soHocVien > 0 ? ` · ${soHocVien} học viên` : ''}`}</Text>
              ) : null}
            </View>

            {lich.dangTai ? (
              <View className="items-center p-6">
                <Text variant="muted">Đang tải…</Text>
              </View>
            ) : lich.loi ? (
              thongBaoLoi
            ) : buoiCuaNgay.length === 0 ? (
              <View className="items-center p-6">
                <Text variant="muted">Chưa có lịch tập</Text>
              </View>
            ) : (
              <Animated.View key={ngayChon} entering={FadeIn.duration(180)}>
                <DanhSachBuoi buoi={buoiCuaNgay} trangThai={trangThai} onMoChiTiet={setChiTiet} />
              </Animated.View>
            )}
          </ScrollView>
        </Animated.View>
      )}
      <ChiTietBuoi
        buoi={chiTiet}
        homNay={homNay}
        trangThai={trangThai}
        dangXoa={xoa.isPending}
        onXoa={hoiXoaBuoi}
        onDoi={(b) => {
          setChiTiet(null);
          setDoi(b);
        }}
        onDong={() => setChiTiet(null)}
      />
      <BangDoiBuoi
        buoi={doi}
        homNay={homNay}
        dangDoi={doiBuoi.isPending}
        onDoi={(dich) => doi && thucHienDoi(doi, dich, false)}
        onDong={() => setDoi(null)}
      />
      {thongBao.thanh}
    </View>
  );
}
