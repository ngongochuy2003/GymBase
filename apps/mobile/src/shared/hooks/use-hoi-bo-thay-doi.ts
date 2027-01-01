import { useCallback, useRef } from 'react';
import { Alert, BackHandler } from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

/**
 * Hỏi trước khi thoát một form đang nhập dở. `thoat` dùng cho nút quay lại trên màn; nút Back của Android (và cử chỉ
 * quay lại của Android) đi qua cùng hộp hỏi. Chưa đổi gì thì thoát luôn. `thoatSauKhiLuu` bỏ qua hộp hỏi, gọi sau khi
 * đã gửi hoặc lưu thành công. `khiBo` chạy khi người dùng chọn bỏ, để trả dữ liệu dùng chung (kho) về bản lúc mở.
 * Chỉ nghe nút Back khi màn đang mở: màn con mở đè lên thì Back là việc của màn con. Cử chỉ vuốt quay lại của iOS
 * chưa được chặn.
 */
export function useHoiBoThayDoi(coThayDoi: boolean, khiBo?: () => void) {
  const router = useRouter();
  const daLuu = useRef(false);

  const thoat = useCallback(() => {
    if (!coThayDoi || daLuu.current) {
      router.back();
      return;
    }
    Alert.alert('Bỏ thay đổi?', 'Những gì bạn vừa nhập chưa được lưu và sẽ mất.', [
      { text: 'Tiếp tục nhập', style: 'cancel' },
      {
        text: 'Bỏ thay đổi',
        style: 'destructive',
        onPress: () => {
          khiBo?.();
          router.back();
        },
      },
    ]);
  }, [coThayDoi, khiBo, router]);

  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        if (!coThayDoi || daLuu.current) return false;
        thoat();
        return true;
      });
      return () => sub.remove();
    }, [coThayDoi, thoat]),
  );

  const thoatSauKhiLuu = useCallback(() => {
    daLuu.current = true;
    router.back();
  }, [router]);

  return { thoat, thoatSauKhiLuu };
}
