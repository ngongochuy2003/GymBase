import { useCallback, useState } from 'react';
import { AppState } from 'react-native';
import { useFocusEffect } from 'expo-router';
import { homNayVietNam } from '../utils/ngay';

/** Lúc này, chỉ đổi khi đã sang ngày mới (giờ Việt Nam): xét lại mỗi lần vào màn và mỗi lần mở lại app. */
export function useThoiDiemHomNay(): Date {
  const [luc, setLuc] = useState(() => new Date());
  useFocusEffect(
    useCallback(() => {
      const xet = () =>
        setLuc((cu) => {
          const moi = new Date();
          return homNayVietNam(moi) === homNayVietNam(cu) ? cu : moi;
        });
      xet();
      const nghe = AppState.addEventListener('change', (trangThai) => {
        if (trangThai === 'active') xet();
      });
      return () => nghe.remove();
    }, []),
  );
  return luc;
}
