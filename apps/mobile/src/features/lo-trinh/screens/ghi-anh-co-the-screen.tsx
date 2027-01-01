import { useState } from 'react';
import { View } from 'react-native';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { ScrollView } from '@/components/ui/scroll';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';
import { TextField } from '@/shared/components/ui';
import { useGuiMotLan } from '@/shared/hooks/use-gui-mot-lan';
import { useHoiBoThayDoi } from '@/shared/hooks/use-hoi-bo-thay-doi';
import { DauManCheckIn, GiaiThichPt } from '../components/check-in-bua-an';
import { ChonQuyenXemAnh } from '../components/chon-quyen-xem-anh';
import { DaGhi, TheNhiemVuGhi } from '../components/ghi-chi-so';
import { KhungThe } from '../components/khung-the';
import { SoSanhAnh } from '../components/so-sanh-anh';
import { TrangThaiTai } from '../components/trang-thai-tai';
import type { NhiemVuChiSoDto } from '../api/lo-trinh-api';
import { useChonMotAnh } from '../hooks/use-chon-mot-anh';
import { useGhiChiSo, useNhiemVuChiSo } from '../hooks/use-chi-so';
import type { QuyenXemAnh } from '../types';
import { gioVietNam } from '../utils/ngay';

/** Độ dài tối đa của ghi chú (cùng giới hạn N6 với các ghi chú khác). */
const TOI_DA_KY_TU_GHI_CHU = 300;

/**
 * Ghi ảnh cơ thể (HV-08b): ảnh mốc trước đặt cạnh ảnh mới để chụp cùng góc; chụp hoặc chọn một ảnh, chọn ai xem được (N33),
 * rồi lưu. Ghi trực tiếp, không gửi PT duyệt (N16). Đã ghi rồi thì mở lại với ảnh đã lưu để thay hoặc đổi chế độ xem.
 */
export function GhiAnhCoTheScreen({
  loTrinhId,
  nhiemVuId,
}: {
  loTrinhId?: string;
  nhiemVuId?: string;
}) {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { du, ...tai } = useNhiemVuChiSo(loTrinhId, nhiemVuId, 'anh_co_the');

  if (du) return <FormAnhCoThe loTrinhId={loTrinhId!} du={du} />;
  return (
    <View className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauManCheckIn tieuDe="Ghi ảnh cơ thể" phuDe="" onQuayLai={() => router.back()} />
      <TrangThaiTai {...tai} chuKhongCo="Không tìm thấy nhiệm vụ ảnh cơ thể." />
    </View>
  );
}

function FormAnhCoThe({ loTrinhId, du }: { loTrinhId: string; du: NhiemVuChiSoDto }) {
  const insets = useSafeAreaInsets();
  const luuChiSo = useGhiChiSo(loTrinhId, du);
  const homNay = du.hom_nay;
  const anhMocTruoc = du.lan_truoc?.anh
    ? {
        tuan: du.lan_truoc.tuan,
        uri: du.lan_truoc.anh.url,
        quyenXem: du.lan_truoc.che_do_xem_anh,
      }
    : undefined;
  // URL ảnh đã lưu được ký mới mỗi lần tải lại nên so với bản lúc mở form.
  const [lucMo] = useState({
    anh: homNay?.anh?.url,
    quyenXem: homNay?.che_do_xem_anh ?? ('rieng_tu' as QuyenXemAnh),
    ghiChu: homNay?.ghi_chu ?? '',
  });
  const { anh, loi: loiAnh, chup, thuVien, xoa } = useChonMotAnh(lucMo.anh, 'ảnh cơ thể');
  const [quyenXem, setQuyenXem] = useState<QuyenXemAnh>(lucMo.quyenXem);
  const [ghiChu, setGhiChu] = useState(lucMo.ghiChu);
  const { thoat, thoatSauKhiLuu } = useHoiBoThayDoi(
    anh !== lucMo.anh || quyenXem !== lucMo.quyenXem || ghiChu.trim() !== lucMo.ghiChu.trim(),
  );
  const [thieuAnh, setThieuAnh] = useState(false);

  const guiMotLan = useGuiMotLan();
  const luu = () => {
    if (!anh) {
      setThieuAnh(true);
      return;
    }
    guiMotLan((moLai) =>
      luuChiSo.mutate(
        { anh, ghi_chu: ghiChu.trim(), che_do_xem_anh: quyenXem, thongBao: 'Đã lưu ảnh cơ thể' },
        { onSuccess: thoatSauKhiLuu, onError: moLai },
      ),
    );
  };

  return (
    <KeyboardAvoider className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauManCheckIn
        tieuDe="Ghi ảnh cơ thể"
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
          icon="camera"
          tieuDe={`${du.tieu_de} – Tuần ${du.tuan}`}
          moTa="So sánh tiến độ"
        />

        {homNay ? (
          <DaGhi
            gioGhi={gioVietNam(homNay.ghi_luc)}
            noiDung={
              du.tu_tao
                ? 'Bạn có thể thay ảnh bên dưới.'
                : 'Bạn có thể thay ảnh hoặc đổi chế độ xem bên dưới.'
            }
          />
        ) : null}

        <KhungThe icon="camera" tieuDe="Ảnh cơ thể" chuPhu={`Đã thêm ${anh ? 1 : 0}/1 ảnh`}>
          <SoSanhAnh
            anhMocTruoc={anhMocTruoc}
            tuanMoi={du.tuan}
            anh={anh}
            nhanAnh="Ảnh cơ thể đã thêm"
            onChup={chup}
            onThuVien={thuVien}
            onXoa={xoa}
          />
          <Text variant="muted" className="text-sm leading-5">
            Chụp cùng góc, cùng ánh sáng và cùng khoảng cách với ảnh mốc trước để so sánh tiến độ dễ
            hơn.
          </Text>
          {loiAnh ? (
            <Text accessibilityRole="alert" variant="destructive" className="text-sm">
              {loiAnh}
            </Text>
          ) : null}
          {thieuAnh && !anh ? (
            <Text accessibilityRole="alert" variant="destructive" className="text-sm">
              Vui lòng chọn một ảnh cơ thể.
            </Text>
          ) : null}
        </KhungThe>

        <KhungThe icon="edit" tieuDe="Ghi chú" tieuDePhu="(không bắt buộc)">
          <View>
            <TextField
              hideLabel
              multiline
              label="Ghi chú ảnh cơ thể"
              placeholder="Ví dụ: Chụp buổi sáng, sau khi ngủ dậy."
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

        {du.tu_tao ? null : <ChonQuyenXemAnh gia={quyenXem} onDoi={setQuyenXem} />}

        {luuChiSo.error ? (
          <Text accessibilityRole="alert" className="text-center text-sm text-destructive">
            {luuChiSo.error.message}
          </Text>
        ) : null}

        <Button
          disabled={luuChiSo.isPending}
          shape="pill"
          accessibilityLabel={homNay ? 'Cập nhật ảnh cơ thể' : 'Lưu ảnh cơ thể'}
          onPress={luu}
          className="min-h-[56px]"
        >
          <Text>{homNay ? 'Cập nhật ảnh cơ thể' : 'Lưu ảnh cơ thể'}</Text>
        </Button>

        {du.tu_tao ? null : (
          <GiaiThichPt
            tieuDe="PT xem trong tiến độ"
            noiDung="Ảnh được ghi thẳng vào tiến độ của bạn, không cần PT duyệt. Chế độ xem do bạn chọn ở trên."
          />
        )}
      </ScrollView>
    </KeyboardAvoider>
  );
}
