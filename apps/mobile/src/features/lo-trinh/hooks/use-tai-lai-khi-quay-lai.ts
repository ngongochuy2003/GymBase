import { useCallback, useRef } from 'react';
import { useFocusEffect } from 'expo-router';

/** Gọi `taiLai` mỗi lần quay lại màn từ màn khác; lần mở đầu tiên bỏ qua vì dữ liệu vừa được tải. */
export function useTaiLaiKhiQuayLai(taiLai: () => unknown) {
  const lanDau = useRef(true);
  useFocusEffect(
    useCallback(() => {
      if (lanDau.current) {
        lanDau.current = false;
        return;
      }
      void taiLai();
    }, [taiLai]),
  );
}
