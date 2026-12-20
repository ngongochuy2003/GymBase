import { type ElementRef, useCallback, useEffect, useRef, useState } from 'react';
import type { GestureResponderEvent, LayoutChangeEvent, NativeScrollEvent, NativeSyntheticEvent } from 'react-native';
import { Pressable, View } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import type { BuoiLichTapDto } from '../../api/lo-trinh-api';
import type { TrangThaiBuoi } from '../../utils/lich-thang';
import { cacHangGioChiem, GIO_CUOI_LUOI, GIO_DAU_LUOI, tenNgan } from '../../utils/lich-tuan';
import {
  BUOC_TU_CUON,
  CAO_HANG,
  coTheKeo,
  huongTuCuon,
  laOCu,
  lyDoTuChoi,
  timODich,
  type HinhLuoi,
  type ODich,
} from '../../utils/keo-buoi';
import { nhanNgayCoThu } from '../../utils/ngay';
import { tenDayDuCuaBuoi } from './chi-tiet-buoi';

const THU_NGAN = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN'];
/** Số buổi hiện trong một ô; từ buổi thứ ba trở đi gộp thành "+N". */
const SO_BUOI_TOI_DA_TRONG_O = 2;

const HANG_GIO = Array.from({ length: GIO_CUOI_LUOI - GIO_DAU_LUOI }, (_, i) => GIO_DAU_LUOI + i);
const gioHang = (gio: number) => `${String(gio).padStart(2, '0')}:00`;
const dinhDang = (iso: string) => iso.split('-').reverse().join('/');

const MAU_TRANG_THAI: Record<TrangThaiBuoi, { nen: string; chu: string; chu_trang_thai: string }> = {
  da_qua: { nen: 'bg-muted', chu: 'text-muted-foreground', chu_trang_thai: 'Đã qua' },
  dang_dien_ra: { nen: 'bg-primary-dark', chu: 'text-primary-foreground', chu_trang_thai: 'Đang diễn ra' },
  sap_toi: { nen: 'bg-primary/20', chu: 'text-foreground', chu_trang_thai: 'Sắp tới' },
};

/** Nhãn ngắn trong ô: tên ngắn học viên, hoặc tên lộ trình nhóm kèm số người còn lại (nhóm một người thì chỉ có tên). */
function nhanTrongO(buoi: BuoiLichTapDto): string {
  const [dau] = buoi.hoc_vien;
  if (buoi.loai_lo_trinh === 'don' && dau) return tenNgan(dau.ten_hien_thi);
  const conLai = buoi.hoc_vien.length - 1;
  return conLai > 0 ? `${buoi.ten_lo_trinh} +${conLai}` : buoi.ten_lo_trinh;
}

/**
 * Lưới tuần: hàng thứ/ngày cố định ở trên, 19 hàng giờ (05:00 đến 24:00) cuộn bên dưới. Buổi hiện ở mọi hàng giờ nó chạm
 * vào; màu theo đồng hồ (xám đã qua, xanh đậm đang diễn ra, xanh nhạt sắp tới). Nhấn giữ một buổi sắp tới rồi kéo sang ô
 * khác để dời: ô đích được tô (xanh hợp lệ, đỏ không hợp lệ), kéo sát mép trên hoặc dưới thì lưới tự cuộn. Thả ngoài lưới,
 * về ô cũ hoặc hủy cử chỉ thì không đổi gì.
 */
export function LuoiTuan({
  cacNgay,
  ngayChon,
  homNay,
  buoi,
  trangThai,
  gioCuon,
  lenhCuon,
  onChonNgay,
  onMoChiTiet,
  onDoi,
  onBaoLoi,
}: {
  /** Bảy ngày T2–CN `yyyy-MM-dd`. */
  cacNgay: readonly string[];
  ngayChon: string;
  homNay: string;
  buoi: readonly BuoiLichTapDto[];
  trangThai(b: BuoiLichTapDto): TrangThaiBuoi;
  /** Giờ (0 đến 23) cần cuộn tới khi mở và mỗi khi `lenhCuon` đổi. */
  gioCuon: number;
  lenhCuon: number;
  onChonNgay(ngay: string): void;
  onMoChiTiet(buoi: readonly BuoiLichTapDto[]): void;
  /** Thả buổi vào một ô hợp lệ: dời sang ngày và giờ này. */
  onDoi(buoi: BuoiLichTapDto, dich: ODich): void;
  /** Thả không được (ô không hợp lệ, buổi đã bắt đầu): báo lý do, không dời. */
  onBaoLoi(thongBao: string): void;
}) {
  const cuon = useRef<ElementRef<typeof ScrollView>>(null);
  useEffect(() => {
    const hang = Math.min(Math.max(gioCuon, GIO_DAU_LUOI), GIO_CUOI_LUOI - 1) - GIO_DAU_LUOI;
    cuon.current?.scrollTo({ y: hang * CAO_HANG, animated: false });
    // Chỉ cuộn khi mở lưới hoặc khi bấm "Hôm nay", không cuộn lại mỗi lần đồng hồ nhích.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lenhCuon]);

  const [keo, setKeo] = useState<{ buoi: BuoiLichTapDto; o: ODich | null } | null>(null);
  const keoRef = useRef(keo);
  const hinh = useRef<HinhLuoi>({ rong: 0, cao: 0, cuonY: 0 });
  const goc = useRef({ x: 0, y: 0 });
  const huong = useRef<-1 | 0 | 1>(0);
  // Điểm chạm cuối trong vùng cuộn, để tính lại ô đích khi lưới tự cuộn mà tay đứng yên.
  const diemCuoi = useRef({ x: 0, y: 0 });
  // Đã có cử chỉ kéo (vùng bọc giành được cử chỉ) hay mới chỉ nhấn giữ rồi nhả.
  const daKeo = useRef(false);
  const vungKeo = useRef<ElementRef<typeof View>>(null);
  // Props mới nhất cho các hàm gọi từ cử chỉ và đồng hồ tự cuộn.
  const moi = useRef({ cacNgay, homNay, trangThai, onDoi, onBaoLoi });
  useEffect(() => {
    keoRef.current = keo;
    moi.current = { cacNgay, homNay, trangThai, onDoi, onBaoLoi };
  });

  const ketThucKeo = useCallback(() => {
    huong.current = 0;
    daKeo.current = false;
    setKeo(null);
  }, []);

  const batDauKeo = (b: BuoiLichTapDto) => {
    vungKeo.current?.measureInWindow?.((x: number, y: number) => {
      goc.current = { x, y };
    });
    daKeo.current = false;
    setKeo({ buoi: b, o: null });
  };

  // Nhấn giữ rồi nhả mà không kéo: vùng bọc chưa giành được cử chỉ nên không có sự kiện thả.
  const khiNhaNut = () => {
    if (keoRef.current && !daKeo.current) ketThucKeo();
  };

  const diChuyen = (e: GestureResponderEvent) => {
    const hienTai = keoRef.current;
    if (!hienTai) return;
    const x = e.nativeEvent.pageX - goc.current.x;
    const y = e.nativeEvent.pageY - goc.current.y;
    diemCuoi.current = { x, y };
    huong.current = huongTuCuon(y, hinh.current.cao);
    setKeo({ buoi: hienTai.buoi, o: timODich(x, y, hinh.current, moi.current.cacNgay) });
  };

  const tha = () => {
    const hienTai = keoRef.current;
    ketThucKeo();
    if (!hienTai?.o) return;
    const { buoi: b, o } = hienTai;
    if (laOCu(b, o)) return;
    const { homNay: hom, trangThai: tt, onDoi: doi, onBaoLoi: baoLoi } = moi.current;
    if (!coTheKeo(b, tt(b), hom)) {
      baoLoi('Buổi tập đã bắt đầu');
      return;
    }
    const lyDo = lyDoTuChoi(b, o, hom);
    if (lyDo) baoLoi(lyDo);
    else doi(b, o);
  };

  // Kéo sát mép thì cuộn đều tay cho tới khi rời mép hoặc thả.
  const dangKeo = keo !== null;
  useEffect(() => {
    if (!dangKeo) return undefined;
    const id = setInterval(() => {
      if (huong.current === 0) return;
      const toiDa = Math.max((GIO_CUOI_LUOI - GIO_DAU_LUOI) * CAO_HANG - hinh.current.cao, 0);
      const y = Math.min(Math.max(hinh.current.cuonY + huong.current * BUOC_TU_CUON, 0), toiDa);
      if (y === hinh.current.cuonY) return;
      // Cập nhật ngay, không đợi onScroll: ô đích phải theo vị trí cuộn mới dù tay đứng yên.
      hinh.current = { ...hinh.current, cuonY: y };
      cuon.current?.scrollTo({ y, animated: false });
      const hienTai = keoRef.current;
      if (hienTai) {
        const { x: dx, y: dy } = diemCuoi.current;
        setKeo({ buoi: hienTai.buoi, o: timODich(dx, dy, hinh.current, moi.current.cacNgay) });
      }
    }, 32);
    return () => clearInterval(id);
  }, [dangKeo]);

  const khiCuon = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    hinh.current = { ...hinh.current, cuonY: e.nativeEvent.contentOffset.y };
  };
  const khiBoCuc = (e: LayoutChangeEvent) => {
    hinh.current = { ...hinh.current, rong: e.nativeEvent.layout.width, cao: e.nativeEvent.layout.height };
  };

  const lyDoDich = keo?.o ? lyDoTuChoi(keo.buoi, keo.o, homNay) : null;
  const theoO = new Map<string, BuoiLichTapDto[]>();
  for (const b of buoi) {
    for (const gio of cacHangGioChiem(b.gio_bat_dau, b.gio_ket_thuc)) {
      const khoa = `${b.ngay} ${gio}`;
      theoO.set(khoa, [...(theoO.get(khoa) ?? []), b]);
    }
  }

  return (
    <View className="flex-1">
      <View className="flex-row border-b border-border pb-1">
        <View className="w-12" />
        {cacNgay.map((ngay, i) => {
          const chon = ngay === ngayChon;
          return (
            <Pressable
              key={ngay}
              accessibilityRole="button"
              accessibilityLabel={`Cột ngày ${dinhDang(ngay)}`}
              accessibilityState={{ selected: chon }}
              onPress={() => onChonNgay(ngay)}
              className="flex-1 items-center gap-0.5 py-1"
            >
              <Text className="text-xs text-muted-foreground">{THU_NGAN[i]}</Text>
              <View
                className={cn(
                  'h-8 w-8 items-center justify-center rounded-full',
                  chon ? 'bg-primary' : ngay === homNay && 'border border-primary',
                )}
              >
                <Text className={cn('text-sm font-semibold', chon ? 'text-primary-foreground' : 'text-foreground')}>
                  {Number(ngay.slice(8, 10))}
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {keo ? (
        <View
          accessibilityRole="alert"
          accessibilityLabel="Đích kéo"
          className="absolute inset-x-2 top-14 z-10 rounded-xl bg-foreground px-3 py-2"
        >
          <Text className="text-sm text-background">
            {keo.o
              ? `${tenDayDuCuaBuoi(keo.buoi)} · ${nhanNgayCoThu(keo.o.ngay).replace(/\/\d{4}$/, '')} · ${keo.o.gio}`
              : `${tenDayDuCuaBuoi(keo.buoi)} · thả vào một ô để dời`}
          </Text>
        </View>
      ) : null}
      <View
        ref={vungKeo}
        testID="vung-keo"
        className="flex-1"
        onLayout={khiBoCuc}
        onMoveShouldSetResponderCapture={() => {
          if (keoRef.current) daKeo.current = true;
          return keoRef.current !== null;
        }}
        onResponderTerminationRequest={() => false}
        onResponderMove={diChuyen}
        onResponderRelease={tha}
        onResponderTerminate={ketThucKeo}
      >
      <ScrollView ref={cuon} scrollEnabled={!keo} scrollEventThrottle={16} onScroll={khiCuon}>
        {HANG_GIO.map((gio) => (
          <View
            key={gio}
            accessibilityLabel={`Hàng giờ ${gioHang(gio)}`}
            className="h-14 flex-row border-b border-border"
          >
            <Text className="w-12 pr-1 pt-1 text-right text-xs text-muted-foreground">{gioHang(gio)}</Text>
            {cacNgay.map((ngay) => {
              const trongO = theoO.get(`${ngay} ${gio}`) ?? [];
              const hien = trongO.slice(0, SO_BUOI_TOI_DA_TRONG_O);
              const con = trongO.length - hien.length;
              const laODich = keo?.o?.ngay === ngay && keo.o.gio === gioHang(gio);
              const hopLe = laODich && lyDoDich === null;
              return (
                <View
                  key={ngay}
                  accessibilityLabel={`Ô ${dinhDang(ngay)} ${gioHang(gio)}`}
                  accessibilityState={laODich ? { selected: true } : undefined}
                  accessibilityHint={laODich ? (hopLe ? 'Ô đích hợp lệ' : 'Ô đích không hợp lệ') : undefined}
                  className={cn(
                    'flex-1 gap-0.5 border-l border-border p-0.5',
                    laODich && (hopLe ? 'bg-primary/25' : 'bg-destructive/25'),
                  )}
                >
                  {hien.map((b) => {
                    const tt = trangThai(b);
                    const mau = MAU_TRANG_THAI[tt];
                    return (
                      <Pressable
                        key={b.dong_id}
                        accessibilityRole="button"
                        accessibilityLabel={`Buổi ${b.gio_bat_dau} – ${b.gio_ket_thuc}, ${tenDayDuCuaBuoi(b)}, ${mau.chu_trang_thai}`}
                        onPress={() => onMoChiTiet([b])}
                        onLongPress={coTheKeo(b, tt, homNay) ? () => batDauKeo(b) : undefined}
                        onPressOut={khiNhaNut}
                        delayLongPress={350}
                        className={cn(
                          'flex-1 justify-center rounded px-0.5',
                          mau.nen,
                          keo?.buoi.dong_id === b.dong_id && 'opacity-40',
                        )}
                      >
                        <Text numberOfLines={2} className={cn('text-xs font-medium', mau.chu)}>
                          {nhanTrongO(b)}
                        </Text>
                      </Pressable>
                    );
                  })}
                  {con > 0 ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel={`Còn ${con} buổi nữa lúc ${gioHang(gio)} ngày ${dinhDang(ngay)}`}
                      onPress={() => onMoChiTiet(trongO)}
                      className="items-center rounded bg-secondary"
                    >
                      <Text className="text-xs text-foreground">{`+${con}`}</Text>
                    </Pressable>
                  ) : null}
                </View>
              );
            })}
          </View>
        ))}
      </ScrollView>
      </View>
    </View>
  );
}
