import { ActivityIndicator, Alert, View } from 'react-native';
import { toApiError } from '@/core/api/api-error';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/font-text';
import { useCaiDatThongBao, useDoiCaiDatThongBao } from '@/shared/notifications';
import { useTheme } from '@/shared/theme/theme';
import { ManCon } from '../components/man-con';
import { DongCongTac, NhomMuc } from '../components/nhom-muc';

/** `ma` trùng enum `LoaiThongBao` của backend. */
const NHOM = [
  { tieuDe: 'Tin nhắn', loai: [{ ma: 'tin_nhan', nhan: 'Tin nhắn mới' }] },
  {
    tieuDe: 'Nhắc nhở',
    loai: [
      { ma: 'nhac_tap', nhan: 'Nhắc tập' },
      { ma: 'nhac_an', nhan: 'Nhắc ăn' },
      { ma: 'nhac_can_nang', nhan: 'Nhắc ghi cân nặng' },
      { ma: 'nhac_anh_co_the', nhan: 'Nhắc chụp ảnh cơ thể' },
    ],
  },
  {
    tieuDe: 'Lộ trình',
    loai: [
      { ma: 'loi_moi_lo_trinh', nhan: 'Lời mời vào lộ trình' },
      { ma: 'cap_nhat_lo_trinh', nhan: 'Lộ trình được cập nhật' },
      { ma: 'check_in', nhan: 'Check-in' },
      { ma: 'danh_gia', nhan: 'Đánh giá check-in' },
    ],
  },
  {
    tieuDe: 'Bạn bè',
    loai: [
      { ma: 'loi_moi_ket_ban', nhan: 'Lời mời kết bạn' },
      { ma: 'chap_nhan_ket_ban', nhan: 'Chấp nhận kết bạn' },
    ],
  },
  {
    tieuDe: 'Khác',
    loai: [
      { ma: 'xac_minh_pt', nhan: 'Xác minh PT' },
      { ma: 'he_thong', nhan: 'Thông báo từ GymBase' },
    ],
  },
];

export function CaiDatThongBaoScreen() {
  const { colors } = useTheme();
  const caiDat = useCaiDatThongBao();
  const doi = useDoiCaiDatThongBao();
  const daTat = new Set(caiDat.data?.filter((c) => !c.bat).map((c) => c.loai_thong_bao));

  return (
    <ManCon tieuDe="Cài đặt thông báo">
      <Text className="text-sm text-muted-foreground">
        Tắt một loại thì không còn chuông, thông báo vẫn nằm trong hộp thư.
      </Text>
      {caiDat.data ? (
        NHOM.map((nhom) => (
          <NhomMuc key={nhom.tieuDe} tieuDe={nhom.tieuDe}>
            {nhom.loai.map((l) => (
              <DongCongTac
                key={l.ma}
                nhan={l.nhan}
                bat={!daTat.has(l.ma)}
                onDoi={(bat) =>
                  doi.mutate(
                    { loai: l.ma, bat },
                    {
                      onError: (loi) =>
                        Alert.alert('Chưa lưu được cài đặt', toApiError(loi).message),
                    },
                  )
                }
              />
            ))}
          </NhomMuc>
        ))
      ) : caiDat.isError ? (
        <View className="items-center gap-3 py-8">
          <Text className="text-center text-sm text-muted-foreground">
            {toApiError(caiDat.error).message}
          </Text>
          <Button variant="outline" onPress={() => void caiDat.refetch()}>
            <Text>Thử lại</Text>
          </Button>
        </View>
      ) : (
        <ActivityIndicator accessibilityLabel="Đang tải cài đặt" color={colors.primary} />
      )}
    </ManCon>
  );
}
