import type { ComponentProps } from 'react';
import { FlatList as RNFlatList, ScrollView as RNScrollView } from 'react-native';

const AN_THANH_CUON = {
  showsVerticalScrollIndicator: false,
  showsHorizontalScrollIndicator: false,
};

function AppScrollView(props: ComponentProps<typeof RNScrollView>) {
  return <RNScrollView {...AN_THANH_CUON} {...props} />;
}

function AppFlatList(props: ComponentProps<typeof RNFlatList>) {
  return <RNFlatList {...AN_THANH_CUON} {...props} />;
}

/** `ScrollView` và `FlatList` ẩn thanh cuộn. Mọi chỗ trong `src` import từ đây thay vì từ `react-native`. */
export const ScrollView = AppScrollView as unknown as typeof RNScrollView;
// eslint-disable-next-line @typescript-eslint/no-redeclare -- cùng tên cho giá trị và kiểu, như bản của react-native.
export type ScrollView = RNScrollView;
export const FlatList = AppFlatList as unknown as typeof RNFlatList;
// eslint-disable-next-line @typescript-eslint/no-redeclare -- cùng tên cho giá trị và kiểu, như bản của react-native.
export type FlatList<T = unknown> = RNFlatList<T>;
