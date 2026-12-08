import { Modal, View } from 'react-native';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/text';

// TODO(ROUTE): hộp hỏi dùng nháp chưa có thiết kế, nội dung tự dựng.
/** Hỏi lúc mở PT-02 khi đang có nháp: dùng tiếp hay xóa. */
export function HopThoaiNhap({
  tenNhap,
  dangXoa,
  loi,
  onDung,
  onXoa,
  onThoat,
}: {
  tenNhap: string;
  dangXoa: boolean;
  loi?: string;
  onDung(): void;
  onXoa(): void;
  /** Nút Back của Android: rời màn, nháp giữ nguyên. */
  onThoat(): void;
}) {
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onThoat}>
      <View className="flex-1 items-center justify-center bg-black/40 px-5">
        <View
          accessibilityViewIsModal
          className="w-full max-w-[420px] gap-4 rounded-3xl bg-background p-5"
        >
          <View className="gap-2">
            <Text accessibilityRole="header" className="text-xl font-bold">
              Soạn tiếp bản nháp?
            </Text>
            <Text variant="muted" className="text-sm leading-5">
              {tenNhap
                ? `Bạn đang soạn dở lộ trình “${tenNhap}”.`
                : 'Bạn đang soạn dở một lộ trình chưa đặt tên.'}{' '}
              Soạn tiếp từ chỗ đã lưu, hay xóa nháp để bắt đầu lộ trình mới? Nháp đã xóa không lấy
              lại được.
            </Text>
          </View>
          {loi ? (
            <Text accessibilityRole="alert" className="text-sm text-destructive">
              {loi}
            </Text>
          ) : null}
          <View className="flex-row gap-3">
            <Button
              variant="outline"
              shape="pill"
              accessibilityLabel="Xóa nháp"
              disabled={dangXoa}
              onPress={onXoa}
              className="flex-1"
            >
              <Text>{dangXoa ? 'Đang xóa…' : 'Xóa nháp'}</Text>
            </Button>
            <Button
              shape="pill"
              accessibilityLabel="Soạn tiếp"
              disabled={dangXoa}
              onPress={onDung}
              className="flex-1"
            >
              <Text>Soạn tiếp</Text>
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}
