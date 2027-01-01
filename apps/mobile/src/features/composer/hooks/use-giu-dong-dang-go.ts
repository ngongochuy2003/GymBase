import { useRef, type ComponentRef } from 'react';
import type {
  LayoutChangeEvent,
  NativeScrollEvent,
  NativeSyntheticEvent,
  TextInputSelectionChangeEvent,
} from 'react-native';
import type { ScrollView } from '@/components/ui/scroll';

/**
 * Giữ dòng đang gõ ở cuối ô nhập nhiều dòng luôn nằm trong khung nhìn khi ô dài ra hoặc bàn phím mở: ô nhập tự giãn trong
 * `ScrollView` nên `ScrollView` không tự cuộn theo con trỏ. Sửa ở giữa bài thì để yên. Gắn `cuonProps` cho `ScrollView`,
 * `oNhapProps` cho ô nhập (con trực tiếp của vùng cuộn).
 */
export function useGiuDongDangGo(chu: string) {
  const cuonRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const viTri = useRef({ caoKhung: 0, daCuon: 0, dayONhap: 0, conTro: 0 });

  const cuonToiDongCuoi = () => {
    const { caoKhung, daCuon, dayONhap, conTro } = viTri.current;
    const canCuon = dayONhap - caoKhung;
    // Con trỏ có thể báo về trước hoặc sau chữ một ký tự.
    if (conTro >= chu.length - 1 && canCuon > daCuon) {
      cuonRef.current?.scrollTo({ y: canCuon, animated: false });
    }
  };

  return {
    cuonProps: {
      ref: cuonRef,
      scrollEventThrottle: 16,
      onScroll: ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) => {
        viTri.current.daCuon = nativeEvent.contentOffset.y;
      },
      onLayout: ({ nativeEvent }: LayoutChangeEvent) => {
        viTri.current.caoKhung = nativeEvent.layout.height;
        cuonToiDongCuoi();
      },
    },
    oNhapProps: {
      onSelectionChange: ({ nativeEvent }: TextInputSelectionChangeEvent) => {
        viTri.current.conTro = nativeEvent.selection.end;
        cuonToiDongCuoi();
      },
      onLayout: ({ nativeEvent }: LayoutChangeEvent) => {
        viTri.current.dayONhap = nativeEvent.layout.y + nativeEvent.layout.height;
        cuonToiDongCuoi();
      },
    },
  };
}
