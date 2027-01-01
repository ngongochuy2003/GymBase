import { useState, type ReactNode } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';
import type { BuoiTapTuan, ChiTietQuanLy } from '../../types';
import { tenBua, xepTheoGio } from '../../utils/bua-an';
import { buoiTapCuaTuan, tenThu } from '../../utils/lich-tap';
import { ChonTuan } from '../chon-tuan';
import { KhungThe } from '../khung-the';
import { NutHuongDan } from '../nut-huong-dan';

/** Dòng bấm để mở ra, đóng lại: tiêu đề và giờ luôn thấy, `chiTiet` chỉ hiện khi mở. */
function DongGon({
  tieuDe,
  gio,
  chiTiet,
  coVien,
}: {
  tieuDe: string;
  gio: string;
  chiTiet: ReactNode;
  coVien: boolean;
}) {
  const { colors } = useTheme();
  const [mo, setMo] = useState(false);
  return (
    <View className={cn(coVien && 'border-t border-border')}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={tieuDe}
        accessibilityState={{ expanded: mo }}
        onPress={() => setMo((m) => !m)}
        className="flex-row items-center gap-2 py-3"
      >
        <Text className="flex-1 text-base font-bold" numberOfLines={mo ? undefined : 2}>
          {tieuDe}
        </Text>
        <Text variant="muted" className="text-sm">
          {gio}
        </Text>
        <Icon name={mo ? 'chevron-up' : 'chevron-down'} size={18} color={colors.muted} />
      </Pressable>
      {mo ? <View className="gap-1 pb-3">{chiTiet}</View> : null}
    </View>
  );
}

/** Nhóm cơ, thời lượng và các bài tập của một buổi tập. */
function ChiTietBuoiTap({ buoi }: { buoi: BuoiTapTuan }) {
  return (
    <>
      <Text variant="muted" className="text-sm">
        {[buoi.nhomCo, buoi.thoiLuongPhut ? `${buoi.thoiLuongPhut} phút` : undefined]
          .filter(Boolean)
          .join(' • ') || 'Chưa đặt nhóm cơ'}
      </Text>
      {buoi.baiTap && buoi.baiTap.length > 0 ? (
        <View className="mt-1 gap-0.5">
          {buoi.baiTap.map((bt) => (
            <View key={bt.id}>
              <Text className="text-sm leading-5">
                • {bt.ten} — {bt.soSet} set × {bt.soLan}
              </Text>
              <View className="pl-3">
                <NutHuongDan tenBai={bt.ten} link={bt.link} />
              </View>
            </View>
          ))}
        </View>
      ) : (
        <Text className="text-sm text-warning-strong">Chưa đặt bài tập</Text>
      )}
    </>
  );
}

/**
 * Tab Kế hoạch của chi tiết lộ trình PT (PT-03), cũng dùng ở màn lời mời và chi tiết lộ trình của học viên; chỉ xem: các bữa
 * ăn đang bật (giờ, kcal, món) và lịch tập của tuần hiện tại (thứ, giờ, nhóm cơ, bài tập). Sửa kế hoạch ở nút "Chỉnh sửa kế
 * hoạch" cuối màn.
 */
export function TabKeHoach({
  chiTiet,
  chonTuan,
  thuGon = false,
}: {
  chiTiet: Pick<ChiTietQuanLy, 'keHoach' | 'tuanHienTai'>;
  /** Có thì khối Lịch tập thêm hàng chip để xem tuần khác; `tuanHienTai` là tuần đang chọn. */
  chonTuan?: { soTuan: number; onDoiTuan(tuan: number): void };
  /** Mỗi bữa ăn, buổi tập là một dòng gọn (tên, giờ), bấm để xem món hoặc bài tập. */
  thuGon?: boolean;
}) {
  const { keHoach, tuanHienTai } = chiTiet;
  const buaAn = xepTheoGio(keHoach.buaAn.filter((b) => b.bat));
  const buoiTap = [...buoiTapCuaTuan(keHoach.lichTap, tuanHienTai)].sort((a, b) => a.thu - b.thu);

  return (
    <View className="gap-4">
      <KhungThe icon="meal" tieuDe="Kế hoạch dinh dưỡng" chuPhu={`${buaAn.length} bữa mỗi ngày`}>
        {buaAn.length === 0 ? (
          <Text variant="muted" className="text-sm">
            Chưa bật bữa ăn nào.
          </Text>
        ) : (
          <View>
            {buaAn.map((b, i) =>
              thuGon ? (
                <DongGon
                  key={b.id}
                  coVien={i > 0}
                  tieuDe={tenBua(b)}
                  gio={`${b.gio}${b.kcal ? ` • ~${b.kcal} kcal` : ''}`}
                  chiTiet={
                    <Text variant="muted" className="text-sm leading-5">
                      {b.moTa || 'Chưa đặt món'}
                    </Text>
                  }
                />
              ) : (
                <View key={b.id} className={cn('gap-0.5 py-3', i > 0 && 'border-t border-border')}>
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="min-w-0 flex-1 text-base font-bold">{tenBua(b)}</Text>
                    <Text variant="muted" className="text-sm">
                      {b.gio}
                      {b.kcal ? ` • ~${b.kcal} kcal` : ''}
                    </Text>
                  </View>
                  <Text variant="muted" className="text-sm leading-5">
                    {b.moTa || 'Chưa đặt món'}
                  </Text>
                </View>
              ),
            )}
          </View>
        )}
      </KhungThe>

      <KhungThe icon="dumbbell" tieuDe="Lịch tập" tieuDePhu={`(Tuần ${tuanHienTai})`}>
        {chonTuan ? (
          <ChonTuan
            lich={keHoach.lichTap}
            soTuan={chonTuan.soTuan}
            tuanChon={tuanHienTai}
            onDoiTuan={chonTuan.onDoiTuan}
          />
        ) : null}
        {buoiTap.length === 0 ? (
          <Text variant="muted" className="text-sm">
            Tuần này không có buổi tập.
          </Text>
        ) : (
          <View>
            {buoiTap.map((b, i) =>
              thuGon ? (
                <DongGon
                  key={b.thu}
                  coVien={i > 0}
                  tieuDe={`${tenThu(b.thu)} • ${b.ten}`}
                  gio={b.gio}
                  chiTiet={<ChiTietBuoiTap buoi={b} />}
                />
              ) : (
                <View key={b.thu} className={cn('gap-1 py-3', i > 0 && 'border-t border-border')}>
                  <View className="flex-row items-center justify-between gap-2">
                    <Text className="min-w-0 flex-1 text-base font-bold">
                      {tenThu(b.thu)} • {b.ten}
                    </Text>
                    <Text variant="muted" className="text-sm">
                      {b.gio}
                    </Text>
                  </View>
                  <ChiTietBuoiTap buoi={b} />
                </View>
              ),
            )}
          </View>
        )}
      </KhungThe>
    </View>
  );
}
