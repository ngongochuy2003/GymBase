import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { ScrollView } from '@/components/ui/scroll';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { TextField } from '@/shared/components/ui';
import { Icon } from '@/shared/icons';
import { useTheme } from '@/shared/theme/theme';
import { BaoChiXem, docLyDoChiXem, type LyDoChiXem } from '../components/bao-chi-xem';
import { DauManCheckIn } from '../components/check-in-bua-an';
import { DanhSachBaiTap, TheBuoiTap } from '../components/check-in-buoi-tap';
import { ChonMotAnh } from '../components/chon-mot-anh';
import { KhungThe } from '../components/khung-the';
import { TrangThaiTai } from '../components/trang-thai-tai';
import { useChonMotAnh } from '../hooks/use-chon-mot-anh';
import { useFormCheckInBuoiTap, useLuuCheckIn, type FormCheckIn } from '../hooks/use-check-in';
import { useGuiMotLan } from '@/shared/hooks/use-gui-mot-lan';
import { useHoiBoThayDoi } from '@/shared/hooks/use-hoi-bo-thay-doi';
import type { KeHoachBuoiTap, TrangThaiBuoiTap } from '../types';

/** Độ dài tối đa của ghi chú gửi PT (N6, cùng giới hạn với check-in bữa ăn). */
export const TOI_DA_KY_TU_GHI_CHU = 300;
/** Số ảnh buổi tập tối đa (HV-06: một ảnh, tùy chọn). */
export const TOI_DA_ANH = 1;
/** Ba lựa chọn trạng thái buổi tập. Chọn rồi thì ô đổi sang màu đặc theo sắc thái của kết quả. */
const LUA_CHON: readonly {
  gia: TrangThaiBuoiTap;
  nhan: string;
  icon: string;
  nenChon: string;
  chuChon: string;
}[] = [
  {
    gia: 'da_tap',
    nhan: 'Đã tập',
    icon: 'check-circle',
    nenChon: 'bg-primary',
    chuChon: 'text-primary-foreground',
  },
  {
    gia: 'tap_mot_phan',
    nhan: 'Tập một phần',
    icon: 'circle-half',
    nenChon: 'bg-warning',
    chuChon: 'text-primary-foreground',
  },
  {
    gia: 'nghi_tap',
    nhan: 'Nghỉ tập',
    icon: 'close-circle',
    nenChon: 'bg-destructive',
    chuChon: 'text-destructive-foreground',
  },
];

/**
 * Check-in buổi tập (HV-06): tick từng bài đã tập, chọn Đã tập, Tập một phần hoặc Nghỉ tập, ghi chú cho PT, một ảnh
 * tùy chọn rồi "Hoàn thành buổi tập". Mở từ nút "Check-in ngay" ở nhiệm vụ hôm nay (`loTrinhId`, `nhiemVuId`), và từ
 * "Chỉnh sửa check-in" ở màn chi tiết (`checkInId`, khi đó điền sẵn dữ liệu đã gửi).
 */
export function CheckInBuoiTapScreen(props: {
  loTrinhId?: string;
  nhiemVuId?: string;
  checkInId?: string;
  /** Chưa tới khung hoặc đã bỏ lỡ: chỉ xem, không gửi (N69). */
  chiXem?: string;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { du, ...tai } = useFormCheckInBuoiTap(props);

  if (du) return <FormBuoiTap du={du} lyDoChiXem={docLyDoChiXem(props.chiXem)} />;
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauManCheckIn tieuDe="Check-in buổi tập" phuDe="" onQuayLai={() => router.back()} />
      <TrangThaiTai {...tai} chuKhongCo="Không tìm thấy buổi tập cần check-in." />
    </View>
  );
}

function FormBuoiTap({
  du,
  lyDoChiXem,
}: {
  du: FormCheckIn<KeHoachBuoiTap>;
  lyDoChiXem?: LyDoChiXem;
}) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { daGui, keHoach } = du;
  const luu = useLuuCheckIn(du);
  const [trangThaiBuoi, setTrangThaiBuoi] = useState<TrangThaiBuoiTap>(
    (daGui?.ket_qua as TrangThaiBuoiTap | undefined) ?? 'da_tap',
  );
  const [baiTapXong, setBaiTapXong] = useState<string[]>(daGui?.bai_tap_xong_ids ?? []);
  const [ghiChu, setGhiChu] = useState(daGui?.ghi_chu ?? '');
  const {
    anh,
    loi: loiAnh,
    chup,
    thuVien,
    xoa,
  } = useChonMotAnh(daGui?.anh[0]?.url, 'ảnh buổi tập');

  // Đổi so với lúc mở form (mặc định "Đã tập", hoặc dữ liệu đã gửi khi sửa) thì thoát phải hỏi. Giữ bản lúc mở vì URL ảnh
  // được ký mới mỗi lần tải lại.
  const [banDau] = useState({ trangThaiBuoi, baiTapXong, ghiChu, anh });
  const coThayDoi =
    trangThaiBuoi !== banDau.trangThaiBuoi ||
    ghiChu !== banDau.ghiChu ||
    [...baiTapXong].sort().join('|') !== [...banDau.baiTapXong].sort().join('|') ||
    anh !== banDau.anh;
  const { thoat, thoatSauKhiLuu } = useHoiBoThayDoi(coThayDoi);

  const doiTick = (id: string) =>
    setBaiTapXong((truoc) => (truoc.includes(id) ? truoc.filter((b) => b !== id) : [...truoc, id]));

  const guiMotLan = useGuiMotLan();
  const gui = () =>
    guiMotLan((moLai) =>
      luu.mutate(
        {
          ketQua: trangThaiBuoi,
          ghiChu,
          anh: anh ? [anh] : [],
          // Nghỉ tập thì không có bài nào được tính, dù đã lỡ tick trước khi đổi trạng thái.
          baiTapXong: trangThaiBuoi === 'nghi_tap' ? [] : baiTapXong,
          thongBao: {
            choDuyet: 'Đã gửi check-in buổi tập. PT sẽ xem sớm.',
            daDuyet: 'Đã lưu check-in buổi tập',
          },
        },
        { onSuccess: thoatSauKhiLuu, onError: moLai },
      ),
    );

  const dangSua = Boolean(daGui);
  // Lộ trình tự tạo không có PT: check-in chỉ là lưu cho mình.
  const nhanGhiChu = du.tuTao ? 'Ghi chú' : 'Ghi chú gửi PT';
  const nhanGuiLai = du.tuTao ? 'Lưu thay đổi' : 'Gửi lại cho PT';
  const nhanGui = dangSua ? nhanGuiLai : 'Hoàn thành buổi tập';
  const soAnh = anh ? 1 : 0;

  return (
    <KeyboardAvoider className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauManCheckIn
        tieuDe={dangSua ? 'Sửa check-in buổi tập' : 'Check-in buổi tập'}
        phuDe={`Lộ trình: ${du.tenLoTrinh}`}
        onQuayLai={thoat}
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="w-full max-w-[680px] gap-4 self-center px-4"
        contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}
        keyboardShouldPersistTaps="handled"
      >
        {lyDoChiXem ? <BaoChiXem lyDo={lyDoChiXem} /> : null}
        <TheBuoiTap keHoach={keHoach} />

        <Text accessibilityRole="header" className="text-xl font-bold">
          Bài tập hôm nay
        </Text>
        <DanhSachBaiTap baiTap={keHoach.baiTap} daXong={baiTapXong} onDoi={doiTick} />

        <Text accessibilityRole="header" className="text-xl font-bold">
          Trạng thái buổi tập
        </Text>
        {/* Ô rộng theo chữ; máy hẹp hoặc cỡ chữ lớn thì xuống dòng thay vì ép chữ sát viền. */}
        <View accessibilityRole="radiogroup" className="flex-row flex-wrap gap-2">
          {LUA_CHON.map((lc) => {
            const dangChon = trangThaiBuoi === lc.gia;
            return (
              <Pressable
                key={lc.gia}
                accessibilityRole="radio"
                accessibilityState={{ checked: dangChon }}
                accessibilityLabel={lc.nhan}
                onPress={() => setTrangThaiBuoi(lc.gia)}
                className={cn(
                  'grow flex-row items-center justify-center gap-1.5 rounded-full border px-3 py-3',
                  dangChon ? cn('border-transparent', lc.nenChon) : 'border-border bg-card',
                )}
              >
                <Icon name={lc.icon} size={18} color={dangChon ? colors.onPrimary : colors.muted} />
                <Text
                  className={cn(
                    'text-sm font-medium',
                    dangChon ? lc.chuChon : 'text-muted-foreground',
                  )}
                  numberOfLines={1}
                >
                  {lc.nhan}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <KhungThe icon="edit" tieuDe={nhanGhiChu} tieuDePhu="(không bắt buộc)">
          <View>
            <TextField
              hideLabel
              multiline
              label={nhanGhiChu}
              placeholder="Ví dụ: Cảm giác ổn, tăng nhẹ mức tạ ở bài đầu."
              value={ghiChu}
              onChangeText={setGhiChu}
              maxLength={TOI_DA_KY_TU_GHI_CHU}
              textAlignVertical="top"
              containerClassName="min-h-[110px] pb-8"
            />
            <Text variant="muted" className="absolute bottom-2 right-3 text-xs">
              {ghiChu.length}/{TOI_DA_KY_TU_GHI_CHU}
            </Text>
          </View>
        </KhungThe>

        <KhungThe
          icon="image"
          tieuDe="Ảnh buổi tập"
          tieuDePhu="(tùy chọn)"
          chuPhu={`Đã thêm ${soAnh}/${TOI_DA_ANH} ảnh`}
        >
          <ChonMotAnh
            anh={anh}
            nhanAnh="Ảnh buổi tập đã thêm"
            onChup={chup}
            onThuVien={thuVien}
            onXoa={xoa}
          />
          {loiAnh ? (
            <Text accessibilityRole="alert" variant="destructive" className="text-sm">
              {loiAnh}
            </Text>
          ) : null}
        </KhungThe>

        {luu.error ? (
          <Text accessibilityRole="alert" className="text-center text-sm text-destructive">
            {luu.error.message}
          </Text>
        ) : null}

        {lyDoChiXem ? null : (
          <Button
            shape="pill"
            disabled={luu.isPending}
            accessibilityLabel={nhanGui}
            onPress={gui}
            className="min-h-[56px]"
          >
            <Text>{nhanGui}</Text>
          </Button>
        )}
      </ScrollView>
    </KeyboardAvoider>
  );
}
