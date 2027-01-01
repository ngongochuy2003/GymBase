import { View } from 'react-native';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';
import { thanhDongCheckIn } from '../../api/lo-trinh-api';
import { useLichSu } from '../../hooks/use-tien-do';
import type { ChiTietQuanLy, LoaiNhiemVu } from '../../types';
import { moTaTienDoNhiemVu, trangThaiNhiemVuNhom } from '../../utils/nhiem-vu-nhom';
import { AnhDaiDien } from '../anh-nguoi';
import { KhungThe } from '../khung-the';
import { DuoiHangCho, type HangChoDuyet } from './duoi-hang-cho';
import { AvatarChong, DongCheckIn, NhanNhiemVuNhom } from './thanh-phan';

const ICON_NHIEM_VU: Record<LoaiNhiemVu, string> = {
  bua_an: 'meal',
  buoi_tap: 'dumbbell',
  can_nang: 'scale',
  anh_co_the: 'camera',
};

const SO_CHECK_IN_GAN_DAY = 3;

/**
 * Tab Hôm nay của chi tiết lộ trình PT (PT-03). Lịch trình hôm nay là của cả lộ trình (nhóm cũng một danh sách): nhãn trạng thái
 * là của cả nhóm, thành viên nào đã check-in thì có ảnh đại diện nhỏ ở dòng đó. Dưới là check-in chờ duyệt (từng người một vì
 * PT duyệt riêng từng bản), hoạt động gần đây và các bản đã đánh giá của những ngày gần nhất.
 */
export function TabHomNay({
  chiTiet,
  onXemCheckIn,
  onDuyetNhanh,
  hangCho,
}: {
  chiTiet: ChiTietQuanLy;
  hangCho: HangChoDuyet;
  onXemCheckIn(checkIn: { id: string }): void;
  /** Mở PT-05 cho lộ trình này (N43); lộ trình đã đóng thì không truyền. */
  onDuyetNhanh?(): void;
}) {
  const { colors } = useTheme();
  const { thanhVien, nhiemVuHomNay, checkIn, hoatDong } = chiTiet;
  const daDanhGia = useLichSu(chiTiet.loTrinh.id, { trang_thai: 'da_danh_gia' });
  const ganDay = daDanhGia.dong
    .filter((d) => d.check_in_id)
    .slice(0, SO_CHECK_IN_GAN_DAY)
    .map(thanhDongCheckIn);
  const laNhom = chiTiet.loTrinh.loai === 'nhom';

  return (
    <View className="gap-4">
      <View className="gap-1">
        <Text accessibilityRole="header" className="px-1 text-xl font-bold">
          Lịch trình hôm nay
        </Text>
        {nhiemVuHomNay.length === 0 ? (
          <Text variant="muted" className="px-1 text-sm">
            {chiTiet.chuaCoCongViec
              ? 'Chưa xem được lịch trình hôm nay.'
              : 'Lộ trình không còn nhiệm vụ hôm nay.'}
          </Text>
        ) : (
          <View>
            {nhiemVuHomNay.map((nv, i) => {
              const trangThai = trangThaiNhiemVuNhom(nv, thanhVien);
              const xong = trangThai === 'da_hoan_thanh';
              const moTa = moTaTienDoNhiemVu(nv, thanhVien, laNhom);
              const daLam = thanhVien.filter((t) => nv.daCheckIn.includes(t.id));
              return (
                <View
                  key={nv.id}
                  accessibilityLabel={moTa ? `${nv.tieuDe}, ${moTa}` : nv.tieuDe}
                  className={cn(
                    'flex-row items-center gap-3 px-1 py-3',
                    i > 0 && 'border-t border-border',
                  )}
                >
                  <View
                    className={cn(
                      'size-11 items-center justify-center rounded-full',
                      xong ? 'bg-primary' : 'bg-secondary',
                    )}
                  >
                    <Icon
                      name={ICON_NHIEM_VU[nv.loai]}
                      size={22}
                      color={xong ? colors.onPrimary : colors.text}
                    />
                  </View>
                  <View className="min-w-0 flex-1">
                    <Text className="text-base font-bold">{nv.tieuDe}</Text>
                    {moTa ? (
                      <Text
                        variant="muted"
                        className="text-sm"
                        numberOfLines={nv.loai === 'buoi_tap' ? undefined : 2}
                      >
                        {moTa}
                      </Text>
                    ) : null}
                  </View>
                  <View className="items-end gap-1.5">
                    <NhanNhiemVuNhom trangThai={trangThai} gio={nv.gio} />
                    {laNhom && daLam.length > 0 ? (
                      <View accessibilityLabel={`${daLam.length} người đã check-in`}>
                        <AvatarChong nguoi={daLam} toiDa={3} />
                      </View>
                    ) : null}
                  </View>
                </View>
              );
            })}
          </View>
        )}
      </View>

      {checkIn.length > 0 ? (
        <KhungThe
          icon="calendar-check"
          tieuDe={`Check-in (${chiTiet.loTrinh.soCheckInChoDuyet})`}
          lienKet={onDuyetNhanh ? { nhan: 'Duyệt nhanh', onPress: onDuyetNhanh } : undefined}
        >
          <View>
            {checkIn.map((c, i) => (
              <View key={c.id} className={cn(i > 0 && 'border-t border-border')}>
                <DongCheckIn checkIn={c} hienTenHocVien={laNhom} onXem={() => onXemCheckIn(c)} />
              </View>
            ))}
          </View>
        </KhungThe>
      ) : null}
      <DuoiHangCho hangCho={hangCho} />

      {hoatDong.length > 0 ? (
        <KhungThe icon="clock" tieuDe="Hoạt động gần đây">
          <View className="gap-2">
            {hoatDong.map((h) => (
              <View key={h.id} className="flex-row items-center gap-3 rounded-xl bg-secondary p-3">
                <AnhDaiDien uri={h.nguoi.anh} ten={h.nguoi.ten} className="size-8" />
                <View className="min-w-0 flex-1">
                  <Text className="text-sm" numberOfLines={4}>
                    {h.noiDung}
                  </Text>
                  <Text variant="muted" className="text-xs">
                    {h.thoiDiem}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </KhungThe>
      ) : null}

      {ganDay.length > 0 ? (
        <KhungThe icon="check-circle" tieuDe="Check-in gần đây">
          <View>
            {ganDay.map((c, i) => (
              <View key={c.id} className={cn(i > 0 && 'border-t border-border')}>
                <DongCheckIn
                  checkIn={c}
                  hienTenHocVien={laNhom}
                  tuTao={chiTiet.loTrinh.tuTao}
                  onMo={() => onXemCheckIn(c)}
                />
              </View>
            ))}
          </View>
        </KhungThe>
      ) : null}
    </View>
  );
}
