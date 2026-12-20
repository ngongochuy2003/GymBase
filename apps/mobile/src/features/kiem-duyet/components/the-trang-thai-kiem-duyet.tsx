import { useState } from 'react';
import { ActivityIndicator, Pressable, View } from 'react-native';
import { Text, TextInput } from '@/components/ui/font-text';
import type { TrangThaiKiemDuyetDto } from '../types';

export interface TheTrangThaiKiemDuyetProps {
  trangThai: TrangThaiKiemDuyetDto;
  dangGuiKhieuNai?: boolean;
  onGuiKhieuNai?: (lyDo: string) => void;
}

/**
 * Thẻ hiển thị trạng thái kiểm duyệt của ảnh/video cho chủ sở hữu:
 * - Đang kiểm duyệt / Đang xem xét thêm: người dùng có thể rời màn hình.
 * - Bị từ chối / Bị gỡ: hiển thị lý do theo nhóm chính sách và nút gửi yêu cầu xem xét lại.
 */
export function TheTrangThaiKiemDuyet({
  trangThai,
  dangGuiKhieuNai = false,
  onGuiKhieuNai,
}: TheTrangThaiKiemDuyetProps) {
  const [moFormKhieuNai, setMoFormKhieuNai] = useState(false);
  const [lyDo, setLyDo] = useState('');
  const [loiNhap, setLoiNhap] = useState<string | null>(null);

  if (
    trangThai.trang_thai_kiem_duyet === 'da_duyet' ||
    trangThai.trang_thai_kiem_duyet === 'khong_can'
  ) {
    return null;
  }

  const laTuChoi =
    trangThai.trang_thai_kiem_duyet === 'tu_choi' || trangThai.trang_thai_kiem_duyet === 'bi_go';
  const laDangQuet =
    trangThai.trang_thai_kiem_duyet === 'cho_kiem_duyet' ||
    trangThai.trang_thai_kiem_duyet === 'dang_kiem_duyet';

  const xuLyGui = () => {
    const daCat = lyDo.trim();
    if (daCat.length < 5) {
      setLoiNhap('Vui lòng nhập lý do tối thiểu 5 ký tự.');
      return;
    }
    setLoiNhap(null);
    onGuiKhieuNai?.(daCat);
    setMoFormKhieuNai(false);
    setLyDo('');
  };

  return (
    <View
      testID="the-trang-thai-kiem-duyet"
      className={
        laTuChoi
          ? 'rounded-xl border border-destructive/30 bg-destructive/10 p-3'
          : 'rounded-xl border border-warning/30 bg-warning/10 p-3'
      }
    >
      <View className="flex-row items-center gap-2">
        {laDangQuet ? <ActivityIndicator size="small" /> : null}
        <Text
          className={
            laTuChoi
              ? 'flex-1 text-sm font-semibold text-destructive-strong'
              : 'flex-1 text-sm font-semibold text-warning-strong'
          }
        >
          {trangThai.thong_diep}
        </Text>
      </View>

      {laDangQuet ? (
        <Text className="mt-1 text-xs text-muted-foreground">
          Bạn có thể rời màn hình, hệ thống sẽ tự động cập nhật khi hoàn tất.
        </Text>
      ) : null}

      {laTuChoi && trangThai.da_khieu_nai ? (
        <Text className="mt-1.5 text-xs text-muted-foreground">
          Đã gửi yêu cầu xem xét lại. Quản trị viên sẽ phản hồi sớm nhất.
        </Text>
      ) : null}

      {laTuChoi && trangThai.co_the_khieu_nai && onGuiKhieuNai ? (
        <View className="mt-2">
          {!moFormKhieuNai ? (
            <Pressable
              testID="btn-mo-khieu-nai"
              accessibilityRole="button"
              onPress={() => setMoFormKhieuNai(true)}
              className="self-start rounded-lg border border-border bg-card px-3 py-1.5"
            >
              <Text className="text-xs font-medium text-foreground">Gửi yêu cầu xem xét lại</Text>
            </Pressable>
          ) : (
            <View className="gap-2">
              <TextInput
                testID="input-ly-do-khieu-nai"
                value={lyDo}
                onChangeText={setLyDo}
                placeholder="Mô tả ngắn lý do bạn cho rằng nội dung hợp lệ..."
                multiline
                className="min-h-16 rounded-lg border border-border bg-card p-2 text-xs text-foreground"
              />
              {loiNhap ? <Text className="text-xs text-destructive-strong">{loiNhap}</Text> : null}
              <View className="flex-row gap-2">
                <Pressable
                  testID="btn-gui-khieu-nai"
                  accessibilityRole="button"
                  disabled={dangGuiKhieuNai}
                  onPress={xuLyGui}
                  className="rounded-lg bg-primary px-3 py-1.5"
                >
                  <Text className="text-xs font-medium text-primary-foreground">
                    {dangGuiKhieuNai ? 'Đang gửi...' : 'Gửi yêu cầu'}
                  </Text>
                </Pressable>
                <Pressable
                  testID="btn-huy-khieu-nai"
                  accessibilityRole="button"
                  onPress={() => {
                    setMoFormKhieuNai(false);
                    setLoiNhap(null);
                  }}
                  className="rounded-lg border border-border bg-card px-3 py-1.5"
                >
                  <Text className="text-xs font-medium text-foreground">Hủy</Text>
                </Pressable>
              </View>
            </View>
          )}
        </View>
      ) : null}
    </View>
  );
}
