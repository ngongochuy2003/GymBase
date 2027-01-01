import { useEffect, useState } from 'react';
import { Modal } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import { Button } from '@/components/ui/button';
import { Text } from '@/components/ui/font-text';
import { ScrollView } from '@/components/ui/scroll';
import { Text as ChuNut } from '@/components/ui/text';
import { useCuocGoi } from '@/features/cuoc-goi';
import { canHienQuyenCuocGoiAsync } from '@/shared/quyen/quyen-cuoc-goi';
import { DanhSachQuyen } from './danh-sach-quyen';

/**
 * Lần đầu vào app sau khi cài: liệt kê các quyền cần để nhận cuộc gọi. Chờ `sanSang` (đã hỏi xong quyền thông báo) để không
 * chồng lên hộp hỏi của hệ điều hành. Là Modal nên không bị các lần chuyển màn lúc vừa đăng nhập đóng mất; đang có cuộc gọi
 * thì nhường chỗ cho màn gọi.
 */
export function NhacQuyenCuocGoi({ sanSang }: { sanSang: boolean }) {
  const [mo, setMo] = useState(false);
  const dangGoi = useCuocGoi().pha !== 'khong';

  useEffect(() => {
    if (!sanSang) return undefined;
    let conMo = true;
    void canHienQuyenCuocGoiAsync()
      .then((can) => conMo && can && setMo(true))
      .catch(() => undefined);
    return () => {
      conMo = false;
    };
  }, [sanSang]);

  if (!mo || dangGoi) return null;
  const dong = () => setMo(false);
  return (
    <Modal visible statusBarTranslucent navigationBarTranslucent animationType="slide" onRequestClose={dong}>
      <SafeAreaProvider>
        <SafeAreaView className="flex-1 bg-background">
          <Text accessibilityRole="header" className="px-4 pb-2 pt-4 text-2xl font-bold text-foreground">
            Để không lỡ cuộc gọi
          </Text>
          <ScrollView className="flex-1" contentContainerClassName="gap-5 p-4">
            <DanhSachQuyen />
            <Text className="px-1 text-sm text-muted-foreground">
              Xem lại bất cứ lúc nào trong Menu, mục Cài đặt thông báo.
            </Text>
          </ScrollView>
          <Button className="mx-4 mb-4 mt-2" onPress={dong}>
            <ChuNut>Tiếp tục</ChuNut>
          </Button>
        </SafeAreaView>
      </SafeAreaProvider>
    </Modal>
  );
}
