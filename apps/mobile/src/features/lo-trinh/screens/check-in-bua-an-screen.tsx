import { useRef, useState, type ComponentRef } from 'react';
import { Alert, Image, Pressable, View } from 'react-native';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { ScrollView } from '@/components/ui/scroll';
import * as ImagePicker from 'expo-image-picker';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { cn } from '@/lib/utils';
import { TextField } from '@/shared/components/ui';
import { LOI_LAY_TEP, layTepTuMay } from '@/shared/file/lay-tep-tu-may';
import { Icon } from '@/shared/icons';
import { baoThieuQuyen } from '@/shared/quyen/bao-thieu-quyen';
import { useTheme } from '@/shared/theme/theme';
import { BaoChiXem, docLyDoChiXem, type LyDoChiXem } from '../components/bao-chi-xem';
import { DauManCheckIn, GiaiThichPt, TheBuaAn } from '../components/check-in-bua-an';
import { KhungThe } from '../components/khung-the';
import { TrangThaiTai } from '../components/trang-thai-tai';
import { useFormCheckInBuaAn, useLuuCheckIn, type FormCheckIn } from '../hooks/use-check-in';
import { useGuiMotLan } from '@/shared/hooks/use-gui-mot-lan';
import { useHoiBoThayDoi } from '@/shared/hooks/use-hoi-bo-thay-doi';
import type { KeHoachBuaAn, TrangThaiBuaAn } from '../types';

/** Số ảnh bữa ăn tối đa (HV-04). */
export const TOI_DA_ANH = 3;
/** Độ dài tối đa của ghi chú gửi PT (N6). */
export const TOI_DA_KY_TU_GHI_CHU = 300;

/** Lựa chọn trạng thái bữa ăn (N3: chỉ hai giá trị). Chọn rồi thì ô đổi sang màu đặc. */
const LUA_CHON: readonly {
  gia: TrangThaiBuaAn;
  nhan: string;
  icon: string;
  nenChon: string;
  chuChon: string;
}[] = [
  {
    gia: 'da_an',
    nhan: 'Đã ăn',
    icon: 'check-circle',
    nenChon: 'bg-primary',
    chuChon: 'text-primary-foreground',
  },
  {
    gia: 'bo_bua',
    nhan: 'Bỏ bữa',
    icon: 'close-circle',
    nenChon: 'bg-destructive',
    chuChon: 'text-destructive-foreground',
  },
];

const O_ANH = 'aspect-square flex-1';

/**
 * Check-in bữa ăn (HV-04): chọn Đã ăn hoặc Bỏ bữa (bắt buộc), thêm tối đa 3 ảnh, ghi chú gửi PT, rồi gửi. Mở từ nút
 * "Check-in ngay" ở nhiệm vụ hôm nay (`loTrinhId`, `nhiemVuId`), và từ "Chỉnh sửa check-in" ở HV-05 (`checkInId`, khi đó
 * điền sẵn dữ liệu đã gửi).
 */
export function CheckInBuaAnScreen(props: {
  loTrinhId?: string;
  nhiemVuId?: string;
  checkInId?: string;
  /** Chưa tới khung hoặc đã bỏ lỡ: chỉ xem, không gửi (N69). */
  chiXem?: string;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { du, ...tai } = useFormCheckInBuaAn(props);

  if (du) return <FormBuaAn du={du} lyDoChiXem={docLyDoChiXem(props.chiXem)} />;
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauManCheckIn tieuDe="Check-in bữa ăn" phuDe="" onQuayLai={() => router.back()} />
      <TrangThaiTai {...tai} chuKhongCo="Không tìm thấy bữa ăn cần check-in." />
    </View>
  );
}

function FormBuaAn({ du, lyDoChiXem }: { du: FormCheckIn<KeHoachBuaAn>; lyDoChiXem?: LyDoChiXem }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const { daGui, keHoach } = du;
  const luu = useLuuCheckIn(du);
  const [trangThaiBua, setTrangThaiBua] = useState<TrangThaiBuaAn | null>(
    (daGui?.ket_qua as TrangThaiBuaAn | undefined) ?? null,
  );
  const [anh, setAnh] = useState<string[]>(daGui?.anh.map((a) => a.url) ?? []);
  const [ghiChu, setGhiChu] = useState(daGui?.ghi_chu ?? '');
  const [loiTrangThai, setLoiTrangThai] = useState<string>();
  const [loiAnh, setLoiAnh] = useState<string>();
  // Đổi so với lúc mở form (trống, hoặc dữ liệu đã gửi khi sửa) thì thoát phải hỏi. Giữ bản lúc mở vì URL ảnh được ký mới
  // mỗi lần tải lại.
  const [banDau] = useState({ trangThaiBua, anh, ghiChu });
  const coThayDoi =
    trangThaiBua !== banDau.trangThaiBua ||
    ghiChu !== banDau.ghiChu ||
    anh.join('|') !== banDau.anh.join('|');
  const { thoat, thoatSauKhiLuu } = useHoiBoThayDoi(coThayDoi);

  const themAnh = async (nguon: 'camera' | 'thu_vien') => {
    setLoiAnh(undefined);
    if (anh.length >= TOI_DA_ANH) return;
    const quyen =
      nguon === 'camera'
        ? await ImagePicker.requestCameraPermissionsAsync()
        : await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!quyen.granted) {
      const loi =
        nguon === 'camera'
          ? 'GymBase cần quyền camera để chụp ảnh bữa ăn.'
          : 'GymBase cần quyền truy cập thư viện ảnh để chọn ảnh bữa ăn.';
      setLoiAnh(loi);
      if (quyen.canAskAgain === false) baoThieuQuyen('Cần quyền truy cập', loi);
      return;
    }
    const ketQua = await layTepTuMay(() =>
      nguon === 'camera'
        ? ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 })
        : ImagePicker.launchImageLibraryAsync({
            mediaTypes: ['images'],
            allowsMultipleSelection: true,
            selectionLimit: TOI_DA_ANH - anh.length,
            quality: 0.8,
          }),
    );
    if (!ketQua) setLoiAnh(LOI_LAY_TEP);
    if (!ketQua || ketQua.canceled) return;
    setAnh((truoc) => [...truoc, ...ketQua.assets.map((a) => a.uri)].slice(0, TOI_DA_ANH));
  };

  /** Còn đúng một chỗ trống thì chỉ có một ô "Thêm ảnh", bấm vào hỏi chụp hay chọn từ thư viện. */
  const hoiNguonAnh = () =>
    Alert.alert('Thêm ảnh bữa ăn', undefined, [
      { text: 'Chụp ảnh', onPress: () => void themAnh('camera') },
      { text: 'Chọn từ thư viện', onPress: () => void themAnh('thu_vien') },
      { text: 'Hủy', style: 'cancel' },
    ]);

  const cuon = useRef<ComponentRef<typeof ScrollView>>(null);
  const guiMotLan = useGuiMotLan();
  const gui = () => {
    if (!trangThaiBua) {
      setLoiTrangThai('Vui lòng chọn trạng thái bữa ăn.');
      // Nút gửi ở cuối form, ô trạng thái ở đầu: cuộn lên để thấy câu báo.
      cuon.current?.scrollTo({ y: 0, animated: true });
      return;
    }
    const ten = keHoach.ten.toLowerCase();
    guiMotLan((moLai) =>
      luu.mutate(
        {
          ketQua: trangThaiBua,
          ghiChu,
          anh,
          baiTapXong: [],
          thongBao: {
            choDuyet: `Đã gửi check-in ${ten}. PT sẽ xem sớm.`,
            daDuyet: `Đã lưu check-in ${ten}`,
          },
        },
        { onSuccess: thoatSauKhiLuu, onError: moLai },
      ),
    );
  };

  const dangSua = Boolean(daGui);
  // Chỉ hạ chữ đầu: tên bữa do PT đặt có thể có tên riêng.
  const tenBua = keHoach.ten.charAt(0).toLowerCase() + keHoach.ten.slice(1);
  // Lộ trình tự tạo không có PT: check-in chỉ là lưu cho mình.
  const nhanGhiChu = du.tuTao ? 'Ghi chú' : 'Ghi chú gửi PT';
  const nhanGui = du.tuTao
    ? dangSua
      ? 'Lưu thay đổi'
      : 'Lưu check-in'
    : dangSua
      ? 'Gửi lại cho PT'
      : 'Gửi PT đánh giá';
  const conTrong = TOI_DA_ANH - anh.length;

  return (
    <KeyboardAvoider className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauManCheckIn
        tieuDe={`${dangSua ? 'Sửa check-in' : 'Check-in'} ${tenBua}`}
        phuDe={`Lộ trình: ${du.tenLoTrinh}`}
        onQuayLai={thoat}
      />
      <ScrollView
        ref={cuon}
        className="flex-1"
        contentContainerClassName="w-full max-w-[680px] gap-4 self-center px-4"
        contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}
        keyboardShouldPersistTaps="handled"
      >
        {lyDoChiXem ? <BaoChiXem lyDo={lyDoChiXem} /> : null}
        <TheBuaAn keHoach={keHoach} />

        <KhungThe icon="meal" tieuDe="Trạng thái bữa ăn">
          <View accessibilityRole="radiogroup" className="flex-row gap-3">
            {LUA_CHON.map((lc) => {
              const dangChon = trangThaiBua === lc.gia;
              return (
                <Pressable
                  key={lc.gia}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: dangChon }}
                  accessibilityLabel={lc.nhan}
                  onPress={() => {
                    setTrangThaiBua(lc.gia);
                    setLoiTrangThai(undefined);
                  }}
                  className={cn(
                    'flex-1 flex-row items-center justify-center gap-2 rounded-xl py-3.5',
                    dangChon ? lc.nenChon : 'bg-secondary',
                  )}
                >
                  <Icon
                    name={lc.icon}
                    size={22}
                    color={dangChon ? colors.onPrimary : colors.muted}
                  />
                  <Text
                    className={cn('font-bold', dangChon ? lc.chuChon : 'text-muted-foreground')}
                  >
                    {lc.nhan}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          {loiTrangThai ? (
            <Text accessibilityRole="alert" variant="destructive" className="text-sm">
              {loiTrangThai}
            </Text>
          ) : null}
        </KhungThe>

        <KhungThe
          icon="image"
          tieuDe="Ảnh bữa ăn"
          chuPhu={`Đã thêm ${anh.length}/${TOI_DA_ANH} ảnh`}
        >
          <View className="flex-row gap-3">
            {anh.map((uri) => (
              <View key={uri} className={cn(O_ANH, 'overflow-hidden rounded-xl bg-secondary')}>
                <Image
                  source={{ uri }}
                  accessibilityLabel="Ảnh bữa ăn đã thêm"
                  resizeMode="cover"
                  className="size-full"
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Xóa ảnh"
                  hitSlop={8}
                  onPress={() => setAnh((truoc) => truoc.filter((u) => u !== uri))}
                  className="absolute right-1.5 top-1.5 size-6 items-center justify-center rounded-full bg-background/90"
                >
                  <Icon name="close" size={14} color={colors.text} />
                </Pressable>
              </View>
            ))}
            {conTrong >= 2 ? (
              <>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Chụp ảnh"
                  onPress={() => void themAnh('camera')}
                  className={cn(
                    O_ANH,
                    'items-center justify-center gap-2 rounded-xl border border-dashed border-input px-2',
                  )}
                >
                  <Icon name="camera" size={26} color={colors.text} />
                  <Text className="text-center text-sm">Chụp ảnh</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel="Chọn từ thư viện"
                  onPress={() => void themAnh('thu_vien')}
                  className={cn(
                    O_ANH,
                    'items-center justify-center gap-2 rounded-xl border border-dashed border-input px-2',
                  )}
                >
                  <Icon name="image" size={26} color={colors.text} />
                  <Text className="text-center text-sm">Chọn từ thư viện</Text>
                </Pressable>
              </>
            ) : null}
            {conTrong === 1 ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Thêm ảnh"
                onPress={hoiNguonAnh}
                className={cn(
                  O_ANH,
                  'items-center justify-center gap-2 rounded-xl border border-dashed border-input px-2',
                )}
              >
                <Icon name="camera" size={26} color={colors.text} />
                <Text className="text-center text-sm">Thêm ảnh</Text>
              </Pressable>
            ) : null}
            {/* Giữ ô ảnh đã thêm không giãn ra khi còn ít chỗ trống. */}
            {Array.from({ length: Math.max(0, conTrong - 2) }, (_, i) => (
              <View key={`trong-${i}`} className={O_ANH} />
            ))}
          </View>
          {loiAnh ? (
            <Text accessibilityRole="alert" variant="destructive" className="text-sm">
              {loiAnh}
            </Text>
          ) : null}
        </KhungThe>

        <KhungThe icon="edit" tieuDe={nhanGhiChu} tieuDePhu="(không bắt buộc)">
          <View>
            <TextField
              hideLabel
              multiline
              label={nhanGhiChu}
              placeholder="Ví dụ: Mình dùng 150g ức gà, 1 bát cơm và nhiều rau hơn kế hoạch một chút."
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
            <Icon name={du.tuTao ? 'check' : 'send'} size={20} color={colors.onPrimary} />
            <Text>{nhanGui}</Text>
          </Button>
        )}

        {du.tuTao ? null : <GiaiThichPt />}
      </ScrollView>
    </KeyboardAvoider>
  );
}
