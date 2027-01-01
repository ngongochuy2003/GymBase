import { useState } from 'react';
import { Image, Pressable, View } from 'react-native';
import { ScrollView } from '@/components/ui/scroll';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { moMan } from '@/shared/navigation';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';
import { thanhTrangThaiDuyet, type LichSuDto, type LocLichSu } from '../api/lo-trinh-api';
import { DauManCheckIn } from '../components/check-in-bua-an';
import { ChipLoc } from '../components/chip-loc';
import { NhanDuyet, VienNhan } from '../components/quan-ly/thanh-phan';
import { TrangThaiTai } from '../components/trang-thai-tai';
import { useLoTrinhChiTiet } from '../hooks/use-lo-trinh-cua-toi';
import { useLichSu } from '../hooks/use-tien-do';
import type { LoaiCheckIn } from '../types';
import { laKhongXemDuoc } from '../utils/loi-xem';
import { ngayNganGon } from '../utils/ngay';
import { nhanBuoiTap } from '../utils/nhiem-vu';

type LocLoai = 'tat_ca' | LoaiCheckIn;
type LocKetQua = 'tat_ca' | NonNullable<LocLichSu['ket_qua']>;
type Dong = LichSuDto['data'][number];

const LOAI: readonly { gia: LocLoai; nhan: string }[] = [
  { gia: 'tat_ca', nhan: 'Tất cả' },
  { gia: 'bua_an', nhan: 'Bữa ăn' },
  { gia: 'buoi_tap', nhan: 'Buổi tập' },
];
const KET_QUA: readonly { gia: LocKetQua; nhan: string }[] = [
  { gia: 'tat_ca', nhan: 'Mọi kết quả' },
  { gia: 'da_check', nhan: 'Đã check' },
  { gia: 'bo_lo', nhan: 'Bỏ lỡ' },
];

const tieuDe = (d: Dong) =>
  `${d.loai === 'bua_an' ? d.tieu_de : nhanBuoiTap(d.tieu_de)} – ${d.gio}`;

function DongLichSu({ dong, tuTao, onMo }: { dong: Dong; tuTao?: boolean; onMo?(): void }) {
  const { colors } = useTheme();
  const moTa =
    dong.loai === 'bua_an'
      ? (dong.mo_ta ?? (dong.kcal === null ? '' : `≈ ${dong.kcal} kcal`))
      : (dong.nhom_co ?? '');
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${tieuDe(dong)} ngày ${ngayNganGon(dong.ngay)}`}
      accessibilityState={{ disabled: !onMo }}
      disabled={!onMo}
      onPress={onMo}
      className="flex-row items-center gap-3 rounded-2xl border border-border bg-card p-3"
    >
      {dong.anh_url ? (
        <Image source={{ uri: dong.anh_url }} className="size-12 rounded-lg bg-secondary" />
      ) : (
        <View className="size-12 items-center justify-center rounded-lg bg-secondary">
          <Icon name={dong.loai === 'bua_an' ? 'meal' : 'dumbbell'} size={22} color={colors.text} />
        </View>
      )}
      <View className="min-w-0 flex-1">
        <Text className="text-base font-bold">{tieuDe(dong)}</Text>
        {moTa ? (
          <Text variant="muted" className="text-sm" numberOfLines={1}>
            {moTa}
          </Text>
        ) : null}
      </View>
      {dong.trang_thai === 'bo_lo' ? (
        <VienNhan nhan="Bỏ lỡ" nen="bg-destructive/15" chu="text-destructive-strong" />
      ) : (
        <NhanDuyet trangThai={thanhTrangThaiDuyet(dong.trang_thai)} tuTao={tuTao} />
      )}
    </Pressable>
  );
}

/**
 * HV-07c Lịch sử check-in (N42): bữa ăn và buổi tập theo ngày, mới nhất ở trên, gồm cả mục bỏ lỡ; lọc ở server, tải dần.
 * Mở từ hai ô chỉ số ở chi tiết lộ trình, lọc sẵn theo ô đã bấm. Mục có check-in thì bấm để xem chi tiết.
 */
export function LichSuCheckInScreen({
  id,
  loai,
  hocVienId,
}: {
  id?: string;
  loai?: string;
  hocVienId?: string;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const [locLoai, setLocLoai] = useState<LocLoai>(
    loai === 'bua_an' || loai === 'buoi_tap' ? loai : 'tat_ca',
  );
  const [locKetQua, setLocKetQua] = useState<LocKetQua>('tat_ca');
  const loTrinh = useLoTrinhChiTiet(id);
  const lichSu = useLichSu(id, {
    hoc_vien_id: hocVienId,
    loai: locLoai === 'tat_ca' ? undefined : locLoai,
    ket_qua: locKetQua === 'tat_ca' ? undefined : locKetQua,
  });

  const so = lichSu.soLuong;
  const tong = so ? so.cho_kiem_tra + so.dat + so.can_dieu_chinh + so.bo_lo : 0;
  const cacNgay = [...new Set(lichSu.dong.map((d) => d.ngay))];
  const khongXemDuoc = !id || laKhongXemDuoc(lichSu.loi);

  const mo = (d: Dong) =>
    moMan(router, {
      pathname: d.loai === 'bua_an' ? '/chi-tiet-check-in' : '/chi-tiet-check-in-buoi-tap',
      params: { checkInId: d.check_in_id! },
    });

  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauManCheckIn
        tieuDe="Lịch sử check-in"
        phuDe={loTrinh.data?.ten_lo_trinh ?? ''}
        onQuayLai={() => router.back()}
      />
      {khongXemDuoc ? (
        <TrangThaiTai
          dangTai={false}
          loi={lichSu.loi}
          thuLai={lichSu.thuLai}
          chuKhongCo="Không tìm thấy lộ trình."
        />
      ) : (
        <ScrollView
          className="flex-1"
          contentContainerClassName="w-full max-w-[680px] gap-3 self-center px-4"
          contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}
        >
          {so ? (
            <Text className="text-base font-bold">
              Đã check {tong - so.bo_lo}/{tong}
            </Text>
          ) : null}
          <ChipLoc nhom="loại" luaChon={LOAI} chon={locLoai} onChon={setLocLoai} />
          <ChipLoc nhom="kết quả" luaChon={KET_QUA} chon={locKetQua} onChon={setLocKetQua} />
          {!lichSu.coDuLieu ? (
            <TrangThaiTai
              dangTai={lichSu.dangTai}
              loi={lichSu.loi}
              thuLai={lichSu.thuLai}
              chuKhongCo="Chưa tải được lịch sử."
            />
          ) : lichSu.dong.length === 0 ? (
            <Text variant="muted" className="text-center text-sm">
              Chưa có check-in nào ở mục này.
            </Text>
          ) : (
            cacNgay.map((ngay) => {
              const trongNgay = lichSu.dong.filter((d) => d.ngay === ngay);
              return (
                <View key={ngay} className="gap-2">
                  <Text variant="muted" className="pt-2 text-sm font-medium">
                    {ngayNganGon(ngay)} • Tuần {trongNgay[0]?.tuan}
                  </Text>
                  {trongNgay.map((d) => (
                    <DongLichSu
                      key={`${d.lich_nhiem_vu_id}-${d.hoc_vien.tai_khoan_id}`}
                      dong={d}
                      tuTao={loTrinh.data?.tu_tao}
                      onMo={d.check_in_id ? () => mo(d) : undefined}
                    />
                  ))}
                </View>
              );
            })
          )}
          {lichSu.conTrangSau ? (
            <Button
              variant="outline"
              accessibilityLabel="Xem thêm lịch sử"
              disabled={lichSu.dangTaiThem}
              onPress={lichSu.taiThem}
            >
              <Text>Xem thêm</Text>
            </Button>
          ) : null}
        </ScrollView>
      )}
    </View>
  );
}
