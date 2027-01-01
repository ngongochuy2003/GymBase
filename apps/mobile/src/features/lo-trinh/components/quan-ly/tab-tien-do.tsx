import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { useTienDo } from '../../hooks/use-tien-do';
import type { ChiTietQuanLy } from '../../types';
import { thanhVienCoTienDo } from '../../utils/nhiem-vu-nhom';
import { NoiDungTienDo } from '../noi-dung-tien-do';
import { AnhDaiDien } from '../anh-nguoi';
import { TrangThaiTai } from '../trang-thai-tai';

/**
 * Tab Tiến độ của chi tiết lộ trình PT (PT-03): cùng nội dung với tiến độ của học viên (`NoiDungTienDo`) nhưng cho
 * một thành viên, xem được cả sau khi lộ trình đóng. Lộ trình nhóm có hàng chip chọn thành viên vì cân nặng và ảnh là
 * của từng người. Server chỉ trả ảnh học viên cho PT xem, kèm số ảnh bị ẩn (N33).
 */
export function TabTienDo({ chiTiet }: { chiTiet: ChiTietQuanLy }) {
  const nguoi = thanhVienCoTienDo(chiTiet.thanhVien);
  const laNhom = chiTiet.loTrinh.loai === 'nhom';
  const [chon, setChon] = useState(nguoi[0]?.id);
  const thanhVien = nguoi.find((t) => t.id === chon) ?? nguoi[0];
  const { du, dangTai, loi, thuLai } = useTienDo(
    chiTiet.loTrinh.id,
    thanhVien?.id,
    Boolean(thanhVien),
  );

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
          <NoiDungTienDo
            du={du}
            loTrinhId={chiTiet.loTrinh.id}
            hocVienId={thanhVien.id}
            daDong={chiTiet.loTrinh.trangThai !== 'dang_hoat_dong'}
          />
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
