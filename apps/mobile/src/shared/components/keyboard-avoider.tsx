import type { ComponentProps } from 'react';
import { KeyboardAvoidingView } from 'react-native';

/**
 * Khung chừa chỗ cho bàn phím, dùng thay `KeyboardAvoidingView` của React Native. Android vẽ tràn viền nên cửa sổ (kể cả cửa sổ
 * của `Modal`) không tự co khi bàn phím mở: cả hai nền tảng đều phải dùng `behavior="padding"`.
 *
 * Khung này ghi đè `paddingBottom` của chính nó (về 0 khi bàn phím đóng), nên đừng đặt padding đáy trên khung; đặt ở View bên
 * trong.
 */
export function KeyboardAvoider(
  props: Omit<ComponentProps<typeof KeyboardAvoidingView>, 'behavior'>,
) {
  return <KeyboardAvoidingView {...props} behavior="padding" />;
}
