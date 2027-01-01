import { useState } from 'react';
import { Pressable, View } from 'react-native';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { ScrollView } from '@/components/ui/scroll';
import { TextInput } from '@/components/ui/font-text';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { Icon } from '@/shared/icons';
import { useGuiMotLan } from '@/shared/hooks/use-gui-mot-lan';
import { useHoiBoThayDoi } from '@/shared/hooks/use-hoi-bo-thay-doi';
import { useTheme } from '@/shared/theme/theme';
import { DauManCheckIn, GiaiThichPt } from '../components/check-in-bua-an';
import { ChonMotAnh } from '../components/chon-mot-anh';
import { ChonQuyenXemAnh } from '../components/chon-quyen-xem-anh';
import { DaGhi, TheNhiemVuGhi } from '../components/ghi-chi-so';
import { KhungThe } from '../components/khung-the';
import { TrangThaiTai } from '../components/trang-thai-tai';
import type { NhiemVuChiSoDto } from '../api/lo-trinh-api';
import type { QuyenXemAnh } from '../types';
import { useCanNangHoSo } from '../hooks/use-can-nang-ho-so';
import { useChonMotAnh } from '../hooks/use-chon-mot-anh';
import { useGhiChiSo, useNhiemVuChiSo } from '../hooks/use-chi-so';
import { gioVietNam } from '../utils/ngay';
import {
  CAN_NANG_TOI_DA,
  CAN_NANG_TOI_THIEU,
  chinhCanNang,
  docCanNang,
  soThapPhan,
} from '../utils/tien-do';

/** Mỗi lần bấm − hoặc + đổi bấy nhiêu kg. */
const BUOC_KG = 0.1;
/** Mốc để bấm − và + khi chưa biết cân nặng nào; không điền sẵn vào ô. */
const GOC_KHI_TRONG = 60;
/** Chỉ cho gõ tối đa 3 chữ số và 1 chữ số thập phân, dấu phẩy hoặc dấu chấm. */
const DANG_HOP_LE = /^\d{0,3}([.,]\d?)?$/;

function NutChinh({ icon, nhan, onPress }: { icon: string; nhan: string; onPress(): void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={nhan}
      hitSlop={8}
      onPress={onPress}
      className="size-12 items-center justify-center rounded-full border border-input bg-card active:opacity-75"
    >
      <Icon name={icon} size={22} color={colors.text} />
    </Pressable>
  );
}

/**
 * Ghi cân nặng (HV-08a): nhập số kg (gõ hoặc bấm − và +), xem chênh lệch so với lần cân trước và khoảng còn lại tới mục
 * tiêu, rồi lưu. Ghi trực tiếp, không gửi PT duyệt (N16): PT xem trong tiến độ. Đã ghi rồi thì mở lại với số đã ghi để sửa.
 */
export function GhiCanNangScreen({
  loTrinhId,
  nhiemVuId,
}: {
  loTrinhId?: string;
  nhiemVuId?: string;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { du, ...tai } = useNhiemVuChiSo(loTrinhId, nhiemVuId, 'can_nang');

  if (du) return <FormCanNang loTrinhId={loTrinhId!} du={du} />;
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauManCheckIn tieuDe="Ghi cân nặng" phuDe="" onQuayLai={() => router.back()} />
      <TrangThaiTai {...tai} chuKhongCo="Không tìm thấy nhiệm vụ cân nặng." />
    </View>
  );
}

function FormCanNang({ loTrinhId, du }: { loTrinhId: string; du: NhiemVuChiSoDto }) {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const luuChiSo = useGhiChiSo(loTrinhId, du);
  const homNay = du.hom_nay;
  const lanTruoc =
    du.lan_truoc?.can_nang_kg != null
      ? { kg: du.lan_truoc.can_nang_kg, tuan: du.lan_truoc.tuan }
      : undefined;
  const mucTieu = du.can_nang_muc_tieu
    ? { tu: du.can_nang_muc_tieu.bat_dau, den: du.can_nang_muc_tieu.muc_tieu, donVi: 'kg' }
    : undefined;
  const daBiet = homNay?.can_nang_kg ?? lanTruoc?.kg ?? mucTieu?.tu;
  const canNangHoSo = useCanNangHoSo(daBiet === undefined);
  const dienSan = daBiet ?? canNangHoSo;
  const goc = dienSan ?? GOC_KHI_TRONG;
  const chuDienSan = dienSan === undefined ? '' : soThapPhan(dienSan);
  // `null` là chưa sửa: ô theo số điền sẵn, kể cả khi hồ sơ tải xong sau.
  const [daNhap, setDaNhap] = useState<string | null>(null);
  const nhap = daNhap ?? chuDienSan;
  const [loi, setLoi] = useState<string>();
  // URL ảnh đã lưu được ký mới mỗi lần tải lại nên so với bản lúc mở form.
  const [lucMo] = useState({
    anh: homNay?.anh?.url,
    quyenXem: homNay?.che_do_xem_anh ?? ('rieng_tu' as QuyenXemAnh),
  });
  const { anh, loi: loiAnh, chup, thuVien, xoa } = useChonMotAnh(lucMo.anh, 'ảnh cân nặng');

  const [quyenXem, setQuyenXem] = useState<QuyenXemAnh>(lucMo.quyenXem);
  const { thoat, thoatSauKhiLuu } = useHoiBoThayDoi(
    nhap !== chuDienSan || anh !== lucMo.anh || quyenXem !== lucMo.quyenXem,
  );

  const kg = docCanNang(nhap);

  const doiChu = (chu: string) => {
    if (!DANG_HOP_LE.test(chu)) return;
    setDaNhap(chu);
    setLoi(undefined);
  };
  const chinh = (buoc: number) => {
    setDaNhap(chinhCanNang(nhap, buoc, goc));
    setLoi(undefined);
  };

  const guiMotLan = useGuiMotLan();
  const luu = () => {
    if (kg === null) {
      setLoi(`Vui lòng nhập cân nặng từ ${CAN_NANG_TOI_THIEU} đến ${CAN_NANG_TOI_DA} kg.`);
      return;
    }
    guiMotLan((moLai) =>
      luuChiSo.mutate(
        {
          can_nang_kg: kg,
          anh,
          // Chế độ xem chỉ có nghĩa khi có ảnh.
          ...(anh ? { che_do_xem_anh: quyenXem } : {}),
          thongBao: `Đã ghi cân nặng ${soThapPhan(kg)} kg`,
        },
        { onSuccess: thoatSauKhiLuu, onError: moLai },
      ),
    );
  };

  /** Dòng so với lần cân trước; chưa có lần nào thì báo đây là lần đầu. */
  const dongSoSanh = (() => {
    if (!lanTruoc) return 'Đây là lần cân đầu tiên của lộ trình.';
    if (kg === null) return null;
    const lech = Math.round((kg - lanTruoc.kg) * 10) / 10;
    const sau = `so với lần cân trước (${soThapPhan(lanTruoc.kg)} kg, Tuần ${lanTruoc.tuan})`;
    if (lech === 0) return `Không đổi ${sau}`;
    return `${lech > 0 ? 'Tăng' : 'Giảm'} ${soThapPhan(Math.abs(lech))} kg ${sau}`;
  })();

  /** Dòng tới mục tiêu: còn bao nhiêu kg, hoặc đã đạt (đúng cho cả tăng cân lẫn giảm cân). */
  const dongMucTieu = (() => {
    if (kg === null || !mucTieu) return null;
    const tang = mucTieu.den >= mucTieu.tu;
    const daDat = tang ? kg >= mucTieu.den : kg <= mucTieu.den;
    if (daDat) return `Bạn đã đạt mục tiêu ${soThapPhan(mucTieu.den)} ${mucTieu.donVi}`;
    return `Còn ${soThapPhan(Math.abs(mucTieu.den - kg))} ${mucTieu.donVi} tới mục tiêu ${soThapPhan(mucTieu.den)} ${mucTieu.donVi}`;
  })();

  return (
    <KeyboardAvoider className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauManCheckIn
        tieuDe="Ghi cân nặng"
        phuDe={`Lộ trình: ${du.ten_lo_trinh}`}
        onQuayLai={thoat}
      />
      <ScrollView
        className="flex-1"
        contentContainerClassName="w-full max-w-[680px] gap-4 self-center px-4"
        contentContainerStyle={{ paddingBottom: 24 + insets.bottom }}
        keyboardShouldPersistTaps="handled"
      >
        <TheNhiemVuGhi
          icon="scale"
          tieuDe={`${du.tieu_de} – Tuần ${du.tuan}`}
          moTa="Cập nhật định kỳ"
        />

        {homNay ? (
          <DaGhi
            gioGhi={gioVietNam(homNay.ghi_luc)}
            noiDung={`${soThapPhan(homNay.can_nang_kg ?? goc)} kg • bạn có thể sửa lại bên dưới`}
          />
        ) : null}

        <KhungThe icon="scale" tieuDe="Cân nặng hôm nay">
          <View className="flex-row items-center justify-between gap-3">
            <NutChinh
              icon="minus"
              nhan={`Giảm ${soThapPhan(BUOC_KG)} kg`}
              onPress={() => chinh(-BUOC_KG)}
            />
            <View className="flex-1 flex-row items-end justify-center gap-1">
              <TextInput
                accessibilityLabel="Cân nặng (kg)"
                value={nhap}
                placeholder="0,0"
                placeholderTextColor={colors.muted}
                onChangeText={doiChu}
                keyboardType="decimal-pad"
                selectTextOnFocus
                maxLength={5}
                className="min-w-[96px] p-0 text-center text-5xl font-bold text-foreground"
                style={{ lineHeight: undefined }}
              />
              <Text variant="muted" className="pb-2 text-lg font-medium">
                kg
              </Text>
            </View>
            <NutChinh
              icon="plus"
              nhan={`Tăng ${soThapPhan(BUOC_KG)} kg`}
              onPress={() => chinh(BUOC_KG)}
            />
          </View>
          {loi ? (
            <Text accessibilityRole="alert" variant="destructive" className="text-center text-sm">
              {loi}
            </Text>
          ) : (
            <View className="gap-0.5">
              {dongSoSanh ? (
                <Text variant="muted" className="text-center text-sm">
                  {dongSoSanh}
                </Text>
              ) : null}
              {dongMucTieu ? (
                <Text className="text-center text-sm font-medium text-primary">{dongMucTieu}</Text>
              ) : null}
            </View>
          )}
        </KhungThe>

        <KhungThe
          icon="camera"
          tieuDe="Ảnh cân nặng"
          tieuDePhu="(tùy chọn)"
          chuPhu={`Đã thêm ${anh ? 1 : 0}/1 ảnh`}
        >
          <ChonMotAnh
            anh={anh}
            nhanAnh="Ảnh cân nặng đã thêm"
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

        {anh && !du.tu_tao ? <ChonQuyenXemAnh gia={quyenXem} onDoi={setQuyenXem} /> : null}

        {luuChiSo.error ? (
          <Text accessibilityRole="alert" className="text-center text-sm text-destructive">
            {luuChiSo.error.message}
          </Text>
        ) : null}

        <Button
          disabled={luuChiSo.isPending}
          shape="pill"
          accessibilityLabel={homNay ? 'Cập nhật cân nặng' : 'Lưu cân nặng'}
          onPress={luu}
          className="min-h-[56px]"
        >
          <Text>{homNay ? 'Cập nhật cân nặng' : 'Lưu cân nặng'}</Text>
        </Button>

        <GiaiThichPt
          tieuDe={du.tu_tao ? 'Lưu vào tiến độ của bạn' : 'PT xem trong tiến độ'}
          // TODO(ROUTE): dòng giải thích hồ sơ và công khai chỉ số chưa có trong bản thiết kế HV-08a.
          noiDung={`Cân nặng được ghi thẳng vào tiến độ của bạn${
            du.tu_tao ? '' : ', không cần PT duyệt. Ảnh cân nặng chỉ PT xem khi bạn chọn Cho PT xem'
          }. Lần ghi này cũng cập nhật cân nặng ở hồ sơ; nếu bạn bật công khai chỉ số, cân nặng này hiện theo hồ sơ.`}
        />
      </ScrollView>
    </KeyboardAvoider>
  );
}
