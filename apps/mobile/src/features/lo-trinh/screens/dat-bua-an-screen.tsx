import { useState } from 'react';
import { View } from 'react-native';
import { KeyboardAvoider } from '@/shared/components/keyboard-avoider';
import { ScrollView } from '@/components/ui/scroll';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Text } from '@/components/ui/text';
import { TextField } from '@/shared/components/ui';
import { useHoiBoThayDoi } from '@/shared/hooks/use-hoi-bo-thay-doi';
import { DauManCheckIn } from '../components/check-in-bua-an';
import { ChonMotAnh } from '../components/chon-mot-anh';
import { ChonGio } from '../components/form/chon-gio';
import { ThanhXong } from '../components/form/thanh-xong';
import { KhungThe } from '../components/khung-the';
import { datBuaAn, layBanNhap, useBanNhapLoTrinh, xoaBua } from '../data/ban-nhap-lo-trinh-store';
import { layMotAnh } from '../hooks/use-chon-mot-anh';
import type { BuaAnKeHoach } from '../types';
import { tenBua } from '../utils/bua-an';
import { chuSoSanh } from '../utils/so-sanh';

/** Độ dài tối đa của mô tả món (cùng giới hạn N6 với các ghi chú khác). */
const TOI_DA_KY_TU_MO_TA = 300;
const TOI_DA_CHU_SO_KCAL = 4;
const TOI_DA_KY_TU_TEN = 40;

/**
 * PT-02a Chi tiết bữa ăn (màn con của PT-02): PT đặt giờ ăn, món ăn kèm ghi chú món ưu tiên, năng lượng nhập tay (N30) và
 * ảnh minh họa món. Sửa tới đâu ghi vào bản nháp của form tới đó; quay lại mà không bấm "Xong" thì hỏi bỏ thay đổi.
 * Bữa lặp mỗi ngày: đây là kế hoạch bữa mà học viên thấy ở HV-04.
 */
// TODO(ROUTE): chưa có thực đơn khác nhau theo ngày; ảnh món chưa upload (shared/file), chỉ giữ đường dẫn cục bộ.
export function DatBuaAnScreen({ buaId }: { buaId?: string }) {
  const insets = useSafeAreaInsets();
  const { buaAn } = useBanNhapLoTrinh();
  const bua = buaAn.find((b) => b.id === buaId);
  const [loiAnh, setLoiAnh] = useState<string>();
  // Sửa tới đâu ghi vào kho tới đó nên bỏ thay đổi là trả kho về bản lúc mở màn.
  const [lucMo] = useState(buaAn);
  const { thoat, thoatSauKhiLuu } = useHoiBoThayDoi(chuSoSanh(buaAn) !== chuSoSanh(lucMo), () =>
    datBuaAn(lucMo),
  );

  // Đọc bản nháp ngay lúc sửa (không dùng `buaAn` của lần vẽ này) vì chọn ảnh xong mới ghi, lúc đó state có thể đã cũ.
  const sua = (phan: Partial<BuaAnKeHoach>) =>
    datBuaAn(layBanNhap().buaAn.map((b) => (b.id === buaId ? { ...b, ...phan } : b)));
  const layAnh = async (nguon: 'camera' | 'thu_vien') => {
    const ketQua = await layMotAnh(nguon, 'ảnh món ăn');
    setLoiAnh(ketQua.loi);
    if (ketQua.uri) sua({ anh: ketQua.uri });
  };

  return (
    <KeyboardAvoider className="flex-1 bg-background" style={{ paddingTop: insets.top }}>
      <DauManCheckIn
        tieuDe="Chi tiết bữa ăn"
        phuDe={bua ? tenBua(bua) : 'Không tìm thấy bữa ăn'}
        onQuayLai={thoat}
      />
      {bua ? (
        <>
          <ScrollView
            className="flex-1"
            keyboardShouldPersistTaps="handled"
            contentContainerClassName="w-full max-w-[680px] gap-4 self-center px-4"
            contentContainerStyle={{ paddingBottom: 24 }}
          >
            <KhungThe icon="meal" tieuDe="Thông tin bữa ăn">
              <View className="gap-3">
                <TextField
                  label="Tên bữa"
                  placeholder="Ví dụ: Bữa phụ chiều"
                  value={bua.ten}
                  onChangeText={(ten) => sua({ ten })}
                  maxLength={TOI_DA_KY_TU_TEN}
                  hienTuDau
                  error={bua.ten.trim() ? undefined : 'Vui lòng nhập tên bữa ăn.'}
                  containerClassName="h-11 px-3"
                />
                <View className="flex-row items-center gap-3">
                  <View className="flex-1">
                    <Text className="text-base">Giờ ăn</Text>
                    <Text variant="muted" className="text-sm">
                      Nhắc check-in vào giờ này mỗi ngày.
                    </Text>
                  </View>
                  <ChonGio
                    gio={bua.gio}
                    tieuDe={`Giờ ${tenBua(bua)}`}
                    onDoi={(gio) => sua({ gio })}
                  />
                </View>
                <View className="flex-row items-center gap-3">
                  <Text className="flex-1 text-base">Năng lượng</Text>
                  <View className="w-24">
                    <TextField
                      hideLabel
                      label="Năng lượng bữa ăn (kcal)"
                      placeholder="550"
                      keyboardType="number-pad"
                      value={bua.kcal === undefined ? '' : String(bua.kcal)}
                      onChangeText={(chu) => {
                        const so = chu.replace(/\D/g, '').slice(0, TOI_DA_CHU_SO_KCAL);
                        sua({ kcal: so ? Number(so) : undefined });
                      }}
                      containerClassName="h-11 px-3"
                    />
                  </View>
                  <Text variant="muted" className="text-base">
                    kcal
                  </Text>
                </View>
              </View>
            </KhungThe>

            <KhungThe icon="clipboard" tieuDe="Món ăn">
              <View>
                <TextField
                  multiline
                  label="Mô tả món ăn"
                  placeholder="Ví dụ: Yến mạch với sữa, 3 trứng luộc, 1 chuối. Ưu tiên trứng luộc, hạn chế dầu mỡ."
                  value={bua.moTa ?? ''}
                  onChangeText={(moTa) => sua({ moTa })}
                  maxLength={TOI_DA_KY_TU_MO_TA}
                  textAlignVertical="top"
                  containerClassName="min-h-[110px] pb-8"
                />
                <Text variant="muted" className="absolute bottom-2 right-3 text-xs">
                  {(bua.moTa ?? '').length}/{TOI_DA_KY_TU_MO_TA}
                </Text>
              </View>
              <Text variant="muted" className="text-sm leading-5">
                Ghi cả món ưu tiên hoặc điều cần tránh. Nội dung này hiện ra trước khi check-in.
              </Text>
              <Text className="text-base">
                Ảnh món ăn
                <Text variant="muted" className="text-sm">
                  {' (không bắt buộc)'}
                </Text>
              </Text>
              <ChonMotAnh
                anh={bua.anh}
                nhanAnh="Ảnh món ăn đã thêm"
                onChup={() => void layAnh('camera')}
                onThuVien={() => void layAnh('thu_vien')}
                onXoa={() => sua({ anh: undefined })}
              />
              {loiAnh ? (
                <Text accessibilityRole="alert" variant="destructive" className="text-sm">
                  {loiAnh}
                </Text>
              ) : null}
            </KhungThe>
          </ScrollView>

          <ThanhXong
            nhanXoa="Xóa bữa"
            cauHoi={`Xóa “${tenBua(bua)}”?`}
            hauQua="Món ăn, năng lượng và ảnh của bữa này sẽ bị xóa khỏi kế hoạch. Không hoàn tác được."
            onXoa={() => {
              thoatSauKhiLuu();
              xoaBua(bua.id);
            }}
            // Thiếu tên thì ở lại: lỗi đã hiện dưới ô tên.
            onXong={() => {
              if (bua.ten.trim()) thoatSauKhiLuu();
            }}
          />
        </>
      ) : (
        <View className="items-center p-8">
          <Text variant="muted">Không tìm thấy bữa ăn.</Text>
        </View>
      )}
    </KeyboardAvoider>
  );
}
