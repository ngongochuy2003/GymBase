import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useDanhMuc } from '@/shared/hooks/use-danh-muc';
import { useTienDo } from '../../hooks/use-tien-do';
import type { ChiTietQuanLy, LoaiCheckIn } from '../../types';
import { thanhVienCoTienDo } from '../../utils/nhiem-vu-nhom';
import { KhoiAnhMoc, KhoiCanNang, KhoiChiSo, KhoiMucTieu } from '../chi-tiet-tien-do';
import { AnhDaiDien } from '../anh-nguoi';
import { KhungThe } from '../khung-the';
import { TrangThaiTai } from '../trang-thai-tai';

/**
 * Tab Tiến độ của chi tiết lộ trình PT (PT-03): cùng các khối với tiến độ của học viên (HV-07, tab Tổng quan) nhưng cho
 * một thành viên, xem được cả sau khi lộ trình đóng. Lộ trình nhóm có hàng chip chọn thành viên vì cân nặng và ảnh là
 * của từng người. Server chỉ trả ảnh học viên cho PT xem, kèm số ảnh bị ẩn (N33).
 */
export function TabTienDo({
  chiTiet,
  homNay,
  onXemCheckIn,
}: {
  chiTiet: ChiTietQuanLy;
  homNay: Date;
  /** Bấm ô chỉ số thì sang tab Check-in lọc theo loại (N42). */
  onXemCheckIn?(loai: LoaiCheckIn): void;
}) {
  const nguoi = thanhVienCoTienDo(chiTiet.thanhVien);
  const laNhom = chiTiet.loTrinh.loai === 'nhom';
  const [chon, setChon] = useState(nguoi[0]?.id);
  const thanhVien = nguoi.find((t) => t.id === chon) ?? nguoi[0];
  const { du, dangTai, loi, thuLai } = useTienDo(
    chiTiet.loTrinh.id,
    thanhVien?.id,
    Boolean(thanhVien),
  );
  const danhMuc = useDanhMuc(['muc_tieu_tap_luyen']);

  if (!thanhVien) {
    return (
      <Text variant="muted" className="px-1 text-sm">
        Chưa có học viên nào tham gia nên chưa có tiến độ.
      </Text>
    );
  }

  return (
    <View className="gap-4">
      {laNhom ? (
        <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
          {nguoi.map((t) => {
            const dangChon = t.id === thanhVien.id;
            return (
              <Pressable
                key={t.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: dangChon }}
                accessibilityLabel={`Tiến độ của ${t.ten}`}
                onPress={() => setChon(t.id)}
                className={cn(
                  'flex-row items-center gap-1.5 rounded-full border py-1 pl-1 pr-3',
                  dangChon ? 'border-transparent bg-primary' : 'border-border bg-card',
                )}
              >
                <AnhDaiDien uri={t.anh} ten={t.ten} className="size-6" />
                <Text
                  className={cn(
                    'text-sm font-medium',
                    dangChon ? 'text-primary-foreground' : 'text-foreground',
                  )}
                >
                  {t.ten}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ) : null}

      {du ? (
        // Đổi thành viên thì dựng lại để biểu đồ và số đếm chạy lại từ đầu.
        <View key={thanhVien.id} className="gap-4">
          <KhoiMucTieu
            loTrinh={du}
            tenMucTieu={danhMuc.items('muc_tieu_tap_luyen').find((m) => m.ma === du.maMucTieu)?.ten}
            canNangHienTai={du.canNang.at(-1)?.kg}
            homNay={homNay}
          />
          {du.canNang.length > 0 ? (
            <KhoiCanNang diem={du.canNang} donVi="kg" />
          ) : (
            <KhungThe icon="trend" tieuDe="Cân nặng">
              <Text variant="muted" className="text-sm">
                Chưa có lần cân nào.
              </Text>
            </KhungThe>
          )}
          <KhoiChiSo
            buoiTap={du.buoiTap}
            buaAn={du.buaAn}
            tuanThu={du.tuanThu}
            onMoLichSu={onXemCheckIn}
          />
          {du.anhMoc.length > 0 ? (
            <KhoiAnhMoc anh={du.anhMoc} />
          ) : (
            <KhungThe icon="images" tieuDe="Ảnh cơ thể theo mốc">
              <Text variant="muted" className="text-sm">
                {du.soAnhAn > 0 ? 'Học viên chưa cho PT xem ảnh nào.' : 'Chưa có ảnh cơ thể nào.'}
              </Text>
            </KhungThe>
          )}
          {du.soAnhAn > 0 ? (
            <Text variant="muted" className="px-1 text-xs">
              {du.soAnhAn} ảnh để chế độ Chỉ mình tôi nên không hiện ở đây.
            </Text>
          ) : null}
        </View>
      ) : (
        <TrangThaiTai
          dangTai={dangTai}
          loi={loi}
          thuLai={thuLai}
          chuKhongCo="Chưa xem được tiến độ."
        />
      )}
    </View>
  );
}
