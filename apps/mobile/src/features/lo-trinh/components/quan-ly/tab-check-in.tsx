import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { thanhDongCheckIn, type LocLichSu } from '../../api/lo-trinh-api';
import { useLichSu } from '../../hooks/use-tien-do';
import type { LoaiCheckIn, TrangThaiDuyet } from '../../types';
import { ChipLoc } from '../chip-loc';
import { KhungThe } from '../khung-the';
import { DongCheckIn } from './thanh-phan';

type Loc = 'tat_ca' | TrangThaiDuyet;
type LocLoai = 'tat_ca' | LoaiCheckIn;

const LOAI: readonly { gia: LocLoai; nhan: string }[] = [
  { gia: 'tat_ca', nhan: 'Mọi loại' },
  { gia: 'bua_an', nhan: 'Bữa ăn' },
  { gia: 'buoi_tap', nhan: 'Buổi tập' },
];

const BO_LOC: readonly {
  gia: Loc;
  nhan: string;
  loc: LocLichSu;
  dem?: 'cho_kiem_tra' | 'dat' | 'can_dieu_chinh';
}[] = [
  // Chỉ bản đã gửi: dòng bỏ lỡ không phải check-in.
  { gia: 'tat_ca', nhan: 'Tất cả', loc: { ket_qua: 'da_check' } },
  { gia: 'cho_duyet', nhan: 'Chờ duyệt', loc: { trang_thai: 'cho_kiem_tra' }, dem: 'cho_kiem_tra' },
  { gia: 'da_duyet', nhan: 'Đã duyệt', loc: { trang_thai: 'dat' }, dem: 'dat' },
  {
    gia: 'can_bo_sung',
    nhan: 'Cần bổ sung',
    loc: { trang_thai: 'can_dieu_chinh' },
    dem: 'can_dieu_chinh',
  },
];

/**
 * Tab Check-in của chi tiết lộ trình PT (PT-03): check-in bữa ăn và buổi tập của mọi thành viên (cân nặng, ảnh cơ thể
 * không qua duyệt nên không có ở đây, N16), mới nhất ở trên, lọc theo loại và trạng thái duyệt. Lộ trình nhóm ghi tên
 * học viên ở mỗi dòng.
 */
export function TabCheckIn({
  loTrinhId,
  laNhom,
  onMo,
  loaiBanDau = 'tat_ca',
}: {
  loTrinhId: string;
  laNhom: boolean;
  onMo(checkIn: { id: string }): void;
  /** Loại lọc sẵn khi mở tab từ ô chỉ số tiến độ (N42). */
  loaiBanDau?: LocLoai;
}) {
  const [loc, setLoc] = useState<Loc>('tat_ca');
  const [loai, setLoai] = useState<LocLoai>(loaiBanDau);
  const lichSu = useLichSu(loTrinhId, {
    loai: loai === 'tat_ca' ? undefined : loai,
    ...BO_LOC.find((b) => b.gia === loc)!.loc,
  });
  const danhSach = lichSu.dong.filter((d) => d.check_in_id).map(thanhDongCheckIn);

  return (
    <View className="gap-4">
      <ChipLoc nhom="loại" luaChon={LOAI} chon={loai} onChon={setLoai} />
      <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
        {BO_LOC.map((b) => {
          const dangChon = loc === b.gia;
          const so = b.dem ? lichSu.soLuong?.[b.dem] : undefined;
          return (
            <Pressable
              key={b.gia}
              accessibilityRole="radio"
              accessibilityState={{ checked: dangChon }}
              accessibilityLabel={`Lọc ${b.nhan}`}
              onPress={() => setLoc(b.gia)}
              className={cn(
                'rounded-full border px-3.5 py-1.5',
                dangChon ? 'border-transparent bg-primary' : 'border-border bg-card',
              )}
            >
              <Text
                className={cn(
                  'text-sm font-medium',
                  dangChon ? 'text-primary-foreground' : 'text-foreground',
                )}
              >
                {so === undefined ? b.nhan : `${b.nhan} (${so})`}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <KhungThe icon="calendar-check" tieuDe="Check-in">
        {!lichSu.coDuLieu ? (
          lichSu.dangTai ? (
            <Text variant="muted" className="text-sm">
              Đang tải…
            </Text>
          ) : (
            <View className="items-center gap-2 py-2">
              <Text accessibilityRole="alert" className="text-sm text-destructive">
                Không tải được check-in.
              </Text>
              <Button
                variant="outline"
                accessibilityLabel="Thử tải lại check-in"
                onPress={lichSu.thuLai}
              >
                <Text>Thử lại</Text>
              </Button>
            </View>
          )
        ) : danhSach.length === 0 ? (
          <Text variant="muted" className="text-sm">
            Không có check-in nào ở mục này.
          </Text>
        ) : (
          <View>
            {danhSach.map((c, i) => (
              <View key={c.id} className={cn(i > 0 && 'border-t border-border')}>
                <DongCheckIn checkIn={c} hienTenHocVien={laNhom} onMo={() => onMo(c)} />
              </View>
            ))}
          </View>
        )}
      </KhungThe>
      {lichSu.conTrangSau ? (
        <Button
          variant="outline"
          accessibilityLabel="Xem thêm check-in"
          disabled={lichSu.dangTaiThem}
          onPress={lichSu.taiThem}
        >
          <Text>Xem thêm</Text>
        </Button>
      ) : null}
    </View>
  );
}
