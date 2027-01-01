import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Text } from '@/components/ui/text';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';
import { cn } from '@/lib/utils';
import type { ChiTietQuanLy, NguoiLoTrinh, ThanhVienLoTrinh, TrangThaiThamGia } from '../../types';
import { thanhVienConTrongNhom, thanhVienDangThamGia } from '../../utils/nhiem-vu-nhom';
import { AnhDaiDien } from '../anh-nguoi';
import { AnhBiaCoTen } from '../the-lo-trinh-cua-toi';
import { NhanTrangThai, NhanTuTao, ThanhTienDo } from '../thanh-phan-nho';
import { NhanThamGia } from './thanh-phan';

/** Thông báo khi lộ trình đã đóng: chỉ xem, kèm lý do nếu PT nhập (N28). */
function DaiLoTrinhDong({ chiTiet }: { chiTiet: ChiTietQuanLy }) {
  const { colors } = useTheme();
  const { trangThai, lyDoDong, tuTao } = chiTiet.loTrinh;
  const thatBai = trangThai === 'that_bai';
  return (
    <View className="gap-1 rounded-xl bg-secondary p-3">
      <View className="flex-row items-center gap-2">
        <Icon name="lock" size={16} color={colors.muted} />
        <Text className="flex-1 text-sm font-bold">
          {thatBai ? 'Lộ trình đã đóng: thất bại' : 'Lộ trình đã hoàn thành'}
        </Text>
      </View>
      <Text variant="muted" className="text-sm leading-5">
        {lyDoDong ? `Lý do: ${lyDoDong}. ` : ''}
        {`Lộ trình đã đóng chỉ để xem, không sửa kế hoạch hay ${tuTao ? 'check-in thêm' : 'duyệt thêm check-in'}.`}
      </Text>
    </View>
  );
}

/** Chữ đọc cho người dùng trình đọc màn hình và để kiểm thử: vòng màu của avatar không đủ cho người mù màu. */
const CHU_THAM_GIA: Partial<Record<TrangThaiThamGia, string>> = {
  tham_gia: 'đang tham gia',
  cho_chap_nhan: 'chờ chấp nhận',
};

/** Màu vòng quanh avatar: xanh đang tham gia, vàng chờ chấp nhận, còn lại viền mờ. */
const VONG_THAM_GIA: Partial<Record<TrangThaiThamGia, string>> = {
  tham_gia: 'border-success',
  cho_chap_nhan: 'border-warning',
};

/** Avatar có vòng màu theo lượt tham gia; `vong` tắt thì vòng trong suốt (giữ nguyên kích thước). */
function AvatarCoVong({
  nguoi,
  thamGia,
  vong = true,
  kichThuoc = 'size-10',
}: {
  nguoi: NguoiLoTrinh;
  thamGia?: TrangThaiThamGia;
  vong?: boolean;
  kichThuoc?: string;
}) {
  const mau = vong && thamGia ? (VONG_THAM_GIA[thamGia] ?? 'border-border') : 'border-transparent';
  const chu = vong && thamGia ? CHU_THAM_GIA[thamGia] : undefined;
  return (
    <View
      accessible={Boolean(chu)}
      accessibilityLabel={chu ? `${nguoi.ten}, ${chu}` : undefined}
      className={cn('rounded-full border-2 p-0.5', mau)}
    >
      <AnhDaiDien uri={nguoi.anh} ten={nguoi.ten} className={kichThuoc} />
    </View>
  );
}

/** Các avatar nhóm xếp chồng, mỗi người một vòng màu theo lượt tham gia; nhiều hơn `toiDa` thì ô cuối hiện "+n". */
function ChongCoVong({
  thanhVien,
  vong,
  toiDa = 3,
}: {
  thanhVien: readonly ThanhVienLoTrinh[];
  vong: boolean;
  toiDa?: number;
}) {
  const hien = thanhVien.slice(0, toiDa);
  const them = thanhVien.length - hien.length;
  return (
    <View className="flex-row items-center">
      {hien.map((n, i) => (
        <View key={n.id} className={cn(i > 0 && '-ml-3')}>
          <AvatarCoVong nguoi={n} thamGia={n.thamGia} vong={vong} kichThuoc="size-9" />
        </View>
      ))}
      {them > 0 ? (
        <View className="-ml-3 size-[46px] items-center justify-center rounded-full border-2 border-card bg-secondary">
          <Text className="text-xs font-bold text-foreground">+{them}</Text>
        </View>
      ) : null}
    </View>
  );
}

/**
 * Đầu màn chi tiết lộ trình của PT, cùng kiểu thẻ với học viên: ảnh bìa phủ đầu thẻ, tên nằm trên ảnh; bên dưới là học viên
 * (hoặc nhóm) và PT phụ trách, tuần hiện tại kèm thanh tiến độ. Lượt tham gia của học viên là vòng màu quanh avatar (xanh
 * đang tham gia, vàng chờ chấp nhận) nên mỗi bên chỉ hai dòng. Lộ trình nhóm bấm vào dòng nhóm để mở danh sách thành viên kèm
 * nhãn trạng thái. Lộ trình đã đóng hiện thêm nhãn trạng thái và thông báo chỉ xem.
 */
export function DauLoTrinh({ chiTiet }: { chiTiet: ChiTietQuanLy }) {
  const { colors } = useTheme();
  const [moThanhVien, setMoThanhVien] = useState(false);
  const { loTrinh, pt, thanhVien } = chiTiet;
  const laNhom = loTrinh.loai === 'nhom';
  const dangChay = loTrinh.trangThai === 'dang_hoat_dong';
  const dau = thanhVien[0];
  const soDangThamGia = thanhVienDangThamGia(thanhVien).length;
  const conTrongNhom = thanhVienConTrongNhom(thanhVien);
  // Lộ trình tự tạo: người tham gia là chính chủ, không có lượt tham gia để tô màu.
  const coVong = !loTrinh.tuTao;

  return (
    <View className="overflow-hidden rounded-3xl border border-border bg-card">
      <AnhBiaCoTen uri={loTrinh.anhBia} ten={loTrinh.ten} />

      <View className="gap-3 p-4">
        {loTrinh.tuTao || !dangChay ? (
          <View className="flex-row flex-wrap items-center gap-2">
            {loTrinh.tuTao ? <NhanTuTao /> : null}
            {!dangChay ? <NhanTrangThai trangThai={loTrinh.trangThai} /> : null}
          </View>
        ) : null}

        {/* Nhóm có chồng avatar rộng nên PT xuống dòng riêng, không thì cả hai bên đều cắt gần hết chữ. */}
        <View className={laNhom ? 'gap-3' : 'flex-row items-center gap-3'}>
          {laNhom ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Thành viên, nhóm ${conTrongNhom.length} người`}
              accessibilityState={{ expanded: moThanhVien }}
              onPress={() => setMoThanhVien((m) => !m)}
              className="flex-row items-center gap-2"
            >
              <ChongCoVong thanhVien={conTrongNhom} vong={coVong} />
              <View className="min-w-0 flex-1">
                <Text className="font-bold" numberOfLines={1}>
                  Nhóm {conTrongNhom.length} người
                </Text>
                <Text variant="muted" className="text-xs" numberOfLines={1}>
                  {soDangThamGia} đang tham gia
                </Text>
              </View>
              <Icon
                name={moThanhVien ? 'chevron-up' : 'chevron-down'}
                size={18}
                color={colors.muted}
              />
            </Pressable>
          ) : (
            <View className="min-w-0 flex-1 flex-row items-center gap-2">
              {dau ? <AvatarCoVong nguoi={dau} thamGia={dau.thamGia} vong={coVong} /> : null}
              <View className="min-w-0 flex-1">
                <Text className="font-bold" numberOfLines={3}>
                  {dau?.ten}
                </Text>
                <Text variant="muted" className="text-xs">
                  {loTrinh.tuTao ? 'Người tập' : 'Học viên'}
                </Text>
              </View>
            </View>
          )}
          {pt ? (
            <>
              <View className={laNhom ? 'h-px bg-border' : 'h-8 w-px bg-border'} />
              <View className={cn('min-w-0 flex-row items-center gap-2', !laNhom && 'flex-1')}>
                <AvatarCoVong nguoi={pt} vong={false} />
                <View className="min-w-0 flex-1">
                  <Text className="font-bold" numberOfLines={3}>
                    {pt.ten}
                  </Text>
                  <Text variant="muted" className="text-xs">
                    PT phụ trách
                  </Text>
                </View>
              </View>
            </>
          ) : null}
        </View>

        {laNhom && moThanhVien ? (
          <View className="rounded-xl bg-secondary px-3">
            {thanhVien.map((t, i) => (
              <View
                key={t.id}
                className={
                  i > 0
                    ? 'flex-row items-center gap-3 border-t border-border py-2.5'
                    : 'flex-row items-center gap-3 py-2.5'
                }
              >
                <AnhDaiDien uri={t.anh} ten={t.ten} className="size-8" />
                <Text className="min-w-0 flex-1">
                  {t.ten}
                </Text>
                <NhanThamGia trangThai={t.thamGia} />
              </View>
            ))}
          </View>
        ) : null}

        <View className="gap-1.5">
          <View className="flex-row items-center justify-between">
            <Text className="text-sm text-foreground">
              Tuần {chiTiet.tuanHienTai}/{loTrinh.tongTuan}
            </Text>
            <Text className="text-sm font-bold">{`Thời gian đã qua: ${loTrinh.tienDo}%`}</Text>
          </View>
          <ThanhTienDo phanTram={loTrinh.tienDo} className="flex-none" />
        </View>

        {!dangChay ? <DaiLoTrinhDong chiTiet={chiTiet} /> : null}
      </View>
    </View>
  );
}
